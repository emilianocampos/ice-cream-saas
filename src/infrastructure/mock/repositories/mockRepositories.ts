import type { AssistantActionLog } from '@/domain/assistant/entities';
import type { AssistantLogRepository } from '@/domain/assistant/ports';
import type { Coupon, Extra, Flavor, FlavorCategory, ProductFormat } from '@/domain/catalog/entities';
import type {
  CouponRepository,
  ExtraRepository,
  FlavorCategoryRepository,
  FlavorRepository,
  ProductFormatRepository,
} from '@/domain/catalog/ports';
import type { CrmAutomationRule, Customer, MessageLog } from '@/domain/crm/entities';
import type { CustomerRepository, MessageLogRepository } from '@/domain/crm/ports';
import type { LoyaltyCard, LoyaltyConfig, StampTransaction } from '@/domain/loyalty/entities';
import type { LoyaltyRepository } from '@/domain/loyalty/ports';
import type { Order } from '@/domain/orders/entities';
import type { OrderRepository } from '@/domain/orders/ports';
import type { EntityId, TenantId } from '@/domain/shared/types';
import type { Tenant, TenantUser } from '@/domain/tenants/entities';
import type { TenantRepository } from '@/domain/tenants/ports';
import type { MockStorage } from '../storage';

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [...list, item];
  const next = [...list];
  next[idx] = item;
  return next;
}

export class MockTenantRepository implements TenantRepository {
  constructor(private readonly storage: MockStorage) {}

  async findById(tenantId: TenantId): Promise<Tenant | null> {
    return this.storage.load().tenants.find((t) => t.id === tenantId) ?? null;
  }

  async findBySlug(slug: string): Promise<Tenant | null> {
    return this.storage.load().tenants.find((t) => t.slug === slug) ?? null;
  }

  async save(tenant: Tenant): Promise<Tenant> {
    const db = this.storage.load();
    db.tenants = upsertById(db.tenants, tenant);
    this.storage.save(db);
    return tenant;
  }

  async listUsers(tenantId: TenantId): Promise<TenantUser[]> {
    return this.storage.load().users.filter((u) => u.tenantId === tenantId);
  }
}

export class MockFlavorCategoryRepository implements FlavorCategoryRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<FlavorCategory[]> {
    return this.storage
      .load()
      .categories.filter((c) => c.tenantId === tenantId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async findById(tenantId: TenantId, categoryId: EntityId): Promise<FlavorCategory | null> {
    return (
      this.storage.load().categories.find((c) => c.tenantId === tenantId && c.id === categoryId) ??
      null
    );
  }

  async save(tenantId: TenantId, category: FlavorCategory): Promise<FlavorCategory> {
    const db = this.storage.load();
    const scoped = { ...category, tenantId };
    db.categories = upsertById(db.categories, scoped);
    this.storage.save(db);
    return scoped;
  }

  async delete(tenantId: TenantId, categoryId: EntityId): Promise<void> {
    const db = this.storage.load();
    db.categories = db.categories.filter((c) => !(c.tenantId === tenantId && c.id === categoryId));
    this.storage.save(db);
  }
}

export class MockFlavorRepository implements FlavorRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<Flavor[]> {
    return this.storage
      .load()
      .flavors.filter((f) => f.tenantId === tenantId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async findById(tenantId: TenantId, flavorId: EntityId): Promise<Flavor | null> {
    return (
      this.storage.load().flavors.find((f) => f.tenantId === tenantId && f.id === flavorId) ?? null
    );
  }

  async save(tenantId: TenantId, flavor: Flavor): Promise<Flavor> {
    const db = this.storage.load();
    const scoped = { ...flavor, tenantId };
    db.flavors = upsertById(db.flavors, scoped);
    this.storage.save(db);
    return scoped;
  }

  async saveMany(tenantId: TenantId, flavors: Flavor[]): Promise<Flavor[]> {
    const db = this.storage.load();
    const scoped = flavors.map((f) => ({ ...f, tenantId }));
    for (const item of scoped) {
      db.flavors = upsertById(db.flavors, item);
    }
    this.storage.save(db);
    return scoped;
  }

  async delete(tenantId: TenantId, flavorId: EntityId): Promise<void> {
    const db = this.storage.load();
    db.flavors = db.flavors.filter((f) => !(f.tenantId === tenantId && f.id === flavorId));
    this.storage.save(db);
  }
}

export class MockProductFormatRepository implements ProductFormatRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<ProductFormat[]> {
    return this.storage
      .load()
      .formats.filter((f) => f.tenantId === tenantId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async findById(tenantId: TenantId, formatId: EntityId): Promise<ProductFormat | null> {
    return (
      this.storage.load().formats.find((f) => f.tenantId === tenantId && f.id === formatId) ?? null
    );
  }

  async save(tenantId: TenantId, format: ProductFormat): Promise<ProductFormat> {
    const db = this.storage.load();
    const scoped = { ...format, tenantId };
    db.formats = upsertById(db.formats, scoped);
    this.storage.save(db);
    return scoped;
  }

  async delete(tenantId: TenantId, formatId: EntityId): Promise<void> {
    const db = this.storage.load();
    db.formats = db.formats.filter((f) => !(f.tenantId === tenantId && f.id === formatId));
    this.storage.save(db);
  }
}

export class MockExtraRepository implements ExtraRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<Extra[]> {
    return this.storage.load().extras.filter((e) => e.tenantId === tenantId);
  }

  async findById(tenantId: TenantId, extraId: EntityId): Promise<Extra | null> {
    return (
      this.storage.load().extras.find((e) => e.tenantId === tenantId && e.id === extraId) ?? null
    );
  }

  async save(tenantId: TenantId, extra: Extra): Promise<Extra> {
    const db = this.storage.load();
    const scoped = { ...extra, tenantId };
    db.extras = upsertById(db.extras, scoped);
    this.storage.save(db);
    return scoped;
  }

  async delete(tenantId: TenantId, extraId: EntityId): Promise<void> {
    const db = this.storage.load();
    db.extras = db.extras.filter((e) => !(e.tenantId === tenantId && e.id === extraId));
    this.storage.save(db);
  }
}

export class MockCouponRepository implements CouponRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<Coupon[]> {
    return this.storage.load().coupons.filter((c) => c.tenantId === tenantId);
  }

  async findByCode(tenantId: TenantId, code: string): Promise<Coupon | null> {
    const normalized = code.trim().toUpperCase();
    return (
      this.storage
        .load()
        .coupons.find((c) => c.tenantId === tenantId && c.code.toUpperCase() === normalized) ?? null
    );
  }

  async save(tenantId: TenantId, coupon: Coupon): Promise<Coupon> {
    const db = this.storage.load();
    const scoped = { ...coupon, tenantId, code: coupon.code.toUpperCase() };
    db.coupons = upsertById(db.coupons, scoped);
    this.storage.save(db);
    return scoped;
  }

  async delete(tenantId: TenantId, couponId: EntityId): Promise<void> {
    const db = this.storage.load();
    db.coupons = db.coupons.filter((c) => !(c.tenantId === tenantId && c.id === couponId));
    this.storage.save(db);
  }
}

export class MockOrderRepository implements OrderRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<Order[]> {
    return this.storage
      .load()
      .orders.filter((o) => o.tenantId === tenantId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async findById(tenantId: TenantId, orderId: EntityId): Promise<Order | null> {
    return (
      this.storage.load().orders.find((o) => o.tenantId === tenantId && o.id === orderId) ?? null
    );
  }

  async findByNumber(tenantId: TenantId, orderNumber: string): Promise<Order | null> {
    const normalized = orderNumber.trim().toUpperCase();
    return (
      this.storage
        .load()
        .orders.find((o) => o.tenantId === tenantId && o.orderNumber.toUpperCase() === normalized) ??
      null
    );
  }

  async listByCustomer(tenantId: TenantId, customerId: EntityId): Promise<Order[]> {
    return (await this.listByTenant(tenantId)).filter((o) => o.customerId === customerId);
  }

  async save(tenantId: TenantId, order: Order): Promise<Order> {
    const db = this.storage.load();
    const scoped = { ...order, tenantId };
    db.orders = upsertById(db.orders, scoped);
    this.storage.save(db);
    return scoped;
  }
}

export class MockLoyaltyRepository implements LoyaltyRepository {
  constructor(private readonly storage: MockStorage) {}

  async getConfig(tenantId: TenantId): Promise<LoyaltyConfig> {
    const found = this.storage.load().loyaltyConfigs.find((c) => c.tenantId === tenantId);
    return (
      found ?? {
        tenantId,
        enabled: true,
        stampsRequired: 5,
        rewardDescription: '¼ kg gratis',
        rewardType: 'free_format',
        rewardValue: 5200,
      }
    );
  }

  async saveConfig(tenantId: TenantId, config: LoyaltyConfig): Promise<LoyaltyConfig> {
    const db = this.storage.load();
    const scoped = { ...config, tenantId };
    const idx = db.loyaltyConfigs.findIndex((c) => c.tenantId === tenantId);
    if (idx === -1) db.loyaltyConfigs.push(scoped);
    else db.loyaltyConfigs[idx] = scoped;
    this.storage.save(db);
    return scoped;
  }

  async getCard(tenantId: TenantId, customerId: EntityId): Promise<LoyaltyCard | null> {
    return (
      this.storage
        .load()
        .loyaltyCards.find((c) => c.tenantId === tenantId && c.customerId === customerId) ?? null
    );
  }

  async listCards(tenantId: TenantId): Promise<LoyaltyCard[]> {
    return this.storage.load().loyaltyCards.filter((c) => c.tenantId === tenantId);
  }

  async saveCard(tenantId: TenantId, card: LoyaltyCard): Promise<LoyaltyCard> {
    const db = this.storage.load();
    const scoped = { ...card, tenantId };
    db.loyaltyCards = upsertById(db.loyaltyCards, scoped);
    this.storage.save(db);
    return scoped;
  }

  async addTransaction(tenantId: TenantId, tx: StampTransaction): Promise<StampTransaction> {
    const db = this.storage.load();
    const scoped = { ...tx, tenantId };
    db.stampTransactions = [scoped, ...db.stampTransactions];
    this.storage.save(db);
    return scoped;
  }

  async listTransactions(tenantId: TenantId, customerId: EntityId): Promise<StampTransaction[]> {
    return this.storage
      .load()
      .stampTransactions.filter((t) => t.tenantId === tenantId && t.customerId === customerId);
  }
}

export class MockCustomerRepository implements CustomerRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<Customer[]> {
    return this.storage.load().customers.filter((c) => c.tenantId === tenantId);
  }

  async findById(tenantId: TenantId, customerId: EntityId): Promise<Customer | null> {
    return (
      this.storage.load().customers.find((c) => c.tenantId === tenantId && c.id === customerId) ??
      null
    );
  }

  async findByPhone(tenantId: TenantId, phone: string): Promise<Customer | null> {
    const digits = phone.replace(/\D/g, '');
    return (
      this.storage
        .load()
        .customers.find(
          (c) => c.tenantId === tenantId && c.phone.replace(/\D/g, '') === digits,
        ) ?? null
    );
  }

  async findByGoogleId(tenantId: TenantId, googleId: string): Promise<Customer | null> {
    return (
      this.storage
        .load()
        .customers.find((c) => c.tenantId === tenantId && c.googleId === googleId) ?? null
    );
  }

  async save(tenantId: TenantId, customer: Customer): Promise<Customer> {
    const db = this.storage.load();
    const scoped = { ...customer, tenantId };
    db.customers = upsertById(db.customers, scoped);
    this.storage.save(db);
    return scoped;
  }

  async listAutomationRules(tenantId: TenantId): Promise<CrmAutomationRule[]> {
    return this.storage.load().automationRules.filter((r) => r.tenantId === tenantId);
  }

  async saveAutomationRule(
    tenantId: TenantId,
    rule: CrmAutomationRule,
  ): Promise<CrmAutomationRule> {
    const db = this.storage.load();
    const scoped = { ...rule, tenantId };
    db.automationRules = upsertById(db.automationRules, scoped);
    this.storage.save(db);
    return scoped;
  }
}

export class MockMessageLogRepository implements MessageLogRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<MessageLog[]> {
    return this.storage
      .load()
      .messageLogs.filter((m) => m.tenantId === tenantId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async save(tenantId: TenantId, log: MessageLog): Promise<MessageLog> {
    const db = this.storage.load();
    const scoped = { ...log, tenantId };
    db.messageLogs = upsertById(db.messageLogs, scoped);
    this.storage.save(db);
    return scoped;
  }
}

export class MockAssistantLogRepository implements AssistantLogRepository {
  constructor(private readonly storage: MockStorage) {}

  async listByTenant(tenantId: TenantId): Promise<AssistantActionLog[]> {
    return this.storage
      .load()
      .assistantLogs.filter((l) => l.tenantId === tenantId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async findById(tenantId: TenantId, logId: EntityId): Promise<AssistantActionLog | null> {
    return (
      this.storage
        .load()
        .assistantLogs.find((l) => l.tenantId === tenantId && l.id === logId) ?? null
    );
  }

  async save(tenantId: TenantId, log: AssistantActionLog): Promise<AssistantActionLog> {
    const db = this.storage.load();
    const scoped = { ...log, tenantId };
    db.assistantLogs = upsertById(db.assistantLogs, scoped);
    this.storage.save(db);
    return scoped;
  }
}
