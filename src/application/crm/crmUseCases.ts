import type { CrmAutomationRule, CrmAutomationTrigger, Customer } from '@/domain/crm/entities';
import type { CustomerRepository, MessagingProvider } from '@/domain/crm/ports';
import { computeCustomerSegment } from '@/domain/crm/segmentation';
import { assertCan, can } from '@/domain/plans/service';
import { ForbiddenError, NotFoundError } from '@/domain/shared/errors';
import { generateId, type EntityId, type TenantId, type UserRole } from '@/domain/shared/types';
import type { TenantRepository } from '@/domain/tenants/ports';

export interface UpsertCustomerFromOrderInput {
  customerId?: EntityId;
  googleId?: string;
  name: string;
  phone: string;
  email?: string;
  flavorIds: EntityId[];
  orderTotalArs: number;
  promoOptIn?: boolean;
  orderDate?: Date;
}

export class CrmUseCases {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly customerRepo: CustomerRepository,
    private readonly messagingProvider: MessagingProvider,
  ) {}

  async upsertCustomerFromOrder(
    tenantId: TenantId,
    input: UpsertCustomerFromOrderInput,
  ): Promise<Customer> {
    const now = input.orderDate ?? new Date();
    const nowIso = now.toISOString();

    let existing: Customer | null = null;
    if (input.customerId) {
      existing = await this.customerRepo.findById(tenantId, input.customerId);
    }
    if (!existing && input.googleId) {
      existing = await this.customerRepo.findByGoogleId(tenantId, input.googleId);
    }
    if (!existing) {
      existing = await this.customerRepo.findByPhone(tenantId, input.phone);
    }

    const isNew = !existing;
    const mergedFlavors = Array.from(
      new Set([...(existing?.favoriteFlavorIds ?? []), ...input.flavorIds]),
    ).slice(0, 6);

    const ordersCount = (existing?.ordersCount ?? 0) + 1;
    const totalSpentArs = (existing?.totalSpentArs ?? 0) + input.orderTotalArs;
    const segment = computeCustomerSegment(
      { ordersCount, totalSpentArs, lastOrderAt: nowIso },
      now,
    );

    const saved = await this.customerRepo.save(tenantId, {
      id: existing?.id ?? generateId('cus'),
      tenantId,
      googleId: input.googleId ?? existing?.googleId,
      name: input.name || existing?.name || 'Cliente',
      email: input.email ?? existing?.email,
      phone: input.phone,
      favoriteFlavorIds: mergedFlavors,
      totalSpentArs,
      ordersCount,
      lastOrderAt: nowIso,
      segment,
      promoOptIn: input.promoOptIn ?? existing?.promoOptIn ?? false,
      optedOutAt: input.promoOptIn ? undefined : existing?.optedOutAt,
      createdAt: existing?.createdAt ?? nowIso,
    });

    if (isNew) {
      await this.triggerRuleForCustomer(tenantId, saved.id, 'bienvenida');
    }

    return saved;
  }

  async triggerRuleForCustomer(
    tenantId: TenantId,
    customerId: EntityId,
    trigger: CrmAutomationTrigger,
  ): Promise<boolean> {
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant || !can(tenant, 'crm_automations')) return false;

    const customer = await this.customerRepo.findById(tenantId, customerId);
    if (!customer) return false;

    // Los mensajes promocionales requieren consentimiento explícito y respetar bajas
    const isPromotional = trigger !== 'encuesta_post_entrega';
    if (isPromotional && (!customer.promoOptIn || customer.optedOutAt)) {
      return false;
    }

    const rules = await this.customerRepo.listAutomationRules(tenantId);
    const rule = rules.find((r) => r.trigger === trigger && r.enabled);
    if (!rule) return false;

    const body = rule.messageTemplate
      .replaceAll('{{nombre}}', customer.name)
      .replaceAll('{{heladeria}}', tenant.name);

    const finalBody = isPromotional
      ? `${body}\n\n(Respondé BAJA si no querés recibir más promos)`
      : body;

    const res = await this.messagingProvider.send({
      tenantId,
      toPhone: customer.phone,
      body: finalBody,
      direction: 'customer',
      category: isPromotional ? 'promotional' : 'transactional',
      customerId: customer.id,
      templateName: `crm_${trigger}`,
    });

    return res.success;
  }

  async runDormantCustomerCheck(tenantId: TenantId, now: Date = new Date()): Promise<number> {
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant || !can(tenant, 'crm_automations')) return 0;

    const rules = await this.customerRepo.listAutomationRules(tenantId);
    const dormantRule = rules.find((r) => r.trigger === 'cliente_dormido' && r.enabled);
    if (!dormantRule) return 0;

    const customers = await this.customerRepo.listByTenant(tenantId);
    let sentCount = 0;

    for (const c of customers) {
      const seg = computeCustomerSegment(c, now, {
        dormantDays: dormantRule.dormantDays ?? 30,
        vipMinOrders: 6,
        vipMinSpentArs: 80000,
        frequentMinOrders: 3,
      });
      if (seg === 'dormido' && c.promoOptIn && !c.optedOutAt) {
        const sent = await this.triggerRuleForCustomer(tenantId, c.id, 'cliente_dormido');
        if (sent) sentCount += 1;
      }
    }
    return sentCount;
  }

  async optOutCustomer(tenantId: TenantId, customerId: EntityId): Promise<Customer> {
    const existing = await this.customerRepo.findById(tenantId, customerId);
    if (!existing) throw new NotFoundError('Cliente no encontrado.');
    return this.customerRepo.save(tenantId, {
      ...existing,
      promoOptIn: false,
      optedOutAt: new Date().toISOString(),
    });
  }

  async updateAutomationRule(
    tenantId: TenantId,
    role: UserRole,
    rule: CrmAutomationRule,
  ): Promise<CrmAutomationRule> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede configurar los mensajes automáticos.');
    }
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    assertCan(tenant, 'crm_automations', 'Mensajes automáticos a clientes');

    return this.customerRepo.saveAutomationRule(tenantId, { ...rule, tenantId });
  }
}
