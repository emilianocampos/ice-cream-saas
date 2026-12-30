import type { MessagingProvider } from '@/domain/crm/ports';
import type { Order, OrderStatus } from '@/domain/orders/entities';
import { ORDER_STATUS_LABELS } from '@/domain/orders/entities';
import type { OrderEvents, OrderRepository } from '@/domain/orders/ports';
import { assertValidOrderTransition, type TransitionContext } from '@/domain/orders/stateMachine';
import { NotFoundError } from '@/domain/shared/errors';
import type { EntityId, TenantId } from '@/domain/shared/types';
import type { Tenant } from '@/domain/tenants/entities';
import type { TenantRepository } from '@/domain/tenants/ports';
import type { CrmUseCases } from '../crm/crmUseCases';
import type { LoyaltyUseCases } from '../loyalty/loyaltyUseCases';

function buildCustomerStatusMessage(tenant: Tenant, order: Order, nextStatus: OrderStatus): string {
  const base = `🍦 *${tenant.name}* — Tu pedido *#${order.orderNumber}* ahora está: *${ORDER_STATUS_LABELS[nextStatus]}*.`;
  if (nextStatus === 'listo_para_retirar') {
    return `${base}\n📍 Podés retirarlo por ${tenant.address}\n🗺️ Cómo llegar: ${tenant.mapsUrl}`;
  }
  if (nextStatus === 'enviando' && order.deliveryAddress) {
    return `${base}\n🛵 Va en camino a ${order.deliveryAddress}.`;
  }
  if (nextStatus === 'entregado') {
    return `${base}\n¡Gracias por elegirnos! Que disfrutes tu helado.`;
  }
  return base;
}

export class TransitionOrderStatusUseCase {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly orderRepo: OrderRepository,
    private readonly messagingProvider: MessagingProvider,
    private readonly orderEvents: OrderEvents,
    private readonly loyaltyUseCases: LoyaltyUseCases,
    private readonly crmUseCases: CrmUseCases,
  ) {}

  async execute(
    tenantId: TenantId,
    orderId: EntityId,
    nextStatus: OrderStatus,
    note?: string,
    ctx: TransitionContext = {},
    now: Date = new Date(),
  ): Promise<Order> {
    const [tenant, existing] = await Promise.all([
      this.tenantRepo.findById(tenantId),
      this.orderRepo.findById(tenantId, orderId),
    ]);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    if (!existing) throw new NotFoundError('Pedido no encontrado.');

    assertValidOrderTransition(existing, nextStatus, ctx);

    const nowIso = now.toISOString();
    const updatedPaymentStatus =
      nextStatus === 'entregado' && existing.paymentMethod === 'efectivo'
        ? 'approved'
        : existing.paymentStatus;

    let updated: Order = {
      ...existing,
      status: nextStatus,
      paymentStatus: updatedPaymentStatus,
      updatedAt: nowIso,
      statusHistory: [...existing.statusHistory, { status: nextStatus, at: nowIso, note }],
    };

    updated = await this.orderRepo.save(tenantId, updated);

    // Avisar al cliente del cambio de estado
    await this.messagingProvider.send({
      tenantId,
      toPhone: updated.customerPhone,
      body: buildCustomerStatusMessage(tenant, updated, nextStatus),
      direction: 'customer',
      category: 'transactional',
      customerId: updated.customerId,
      orderId: updated.id,
      templateName: `estado_pedido_${nextStatus}`,
    });

    // Al entregar: sumar sello de fidelidad y disparar reglas CRM
    if (nextStatus === 'entregado' && !updated.stampAwarded && updated.customerId) {
      const customerId = updated.customerId;
      const stampResult = await this.loyaltyUseCases.awardStampOnDelivery(
        tenantId,
        customerId,
        updated.id,
      );
      if (stampResult) {
        updated = await this.orderRepo.save(tenantId, { ...updated, stampAwarded: true });
        if (stampResult.isOneStampAway) {
          await this.crmUseCases.triggerRuleForCustomer(tenantId, customerId, 'falta_un_sello');
        }
      }
      await this.crmUseCases.triggerRuleForCustomer(tenantId, customerId, 'encuesta_post_entrega');
    }

    this.orderEvents.publish({
      type: 'order.updated',
      tenantId,
      order: updated,
      timestamp: nowIso,
    });

    return updated;
  }
}
