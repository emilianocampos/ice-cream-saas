import type { Flavor, FlavorCategory } from '@/domain/catalog/entities';
import type { FlavorCategoryRepository, FlavorRepository } from '@/domain/catalog/ports';
import type { CrmAutomationRule, Customer } from '@/domain/crm/entities';
import type { CustomerRepository } from '@/domain/crm/ports';
import type { LoyaltyCard, LoyaltyConfig, StampTransaction } from '@/domain/loyalty/entities';
import type { LoyaltyRepository } from '@/domain/loyalty/ports';
import type { Order } from '@/domain/orders/entities';
import type { OrderRepository } from '@/domain/orders/ports';
import type { EntityId, TenantId } from '@/domain/shared/types';
import type { Tenant, TenantUser } from '@/domain/tenants/entities';
import type { TenantRepository } from '@/domain/tenants/ports';

const PENDING_MSG =
  'Repositorio Supabase pendiente de activación. Ver README.md para instalar @supabase/supabase-js y habilitar DATA_SOURCE=supabase.';

/**
 * Repositorios Supabase tipados bajo el mismo contrato (principio L de SOLID).
 * Toda consulta filtra explícitamente por tenant_id además de contar con RLS en Postgres.
 */
export class SupabaseTenantRepository implements TenantRepository {
  async findById(_tenantId: TenantId): Promise<Tenant | null> {
    throw new Error(PENDING_MSG);
  }
  async findBySlug(_slug: string): Promise<Tenant | null> {
    throw new Error(PENDING_MSG);
  }
  async save(_tenant: Tenant): Promise<Tenant> {
    throw new Error(PENDING_MSG);
  }
  async listUsers(_tenantId: TenantId): Promise<TenantUser[]> {
    throw new Error(PENDING_MSG);
  }
}

export class SupabaseFlavorCategoryRepository implements FlavorCategoryRepository {
  async listByTenant(_tenantId: TenantId): Promise<FlavorCategory[]> {
    throw new Error(PENDING_MSG);
  }
  async findById(_tenantId: TenantId, _categoryId: EntityId): Promise<FlavorCategory | null> {
    throw new Error(PENDING_MSG);
  }
  async save(_tenantId: TenantId, _category: FlavorCategory): Promise<FlavorCategory> {
    throw new Error(PENDING_MSG);
  }
  async delete(_tenantId: TenantId, _categoryId: EntityId): Promise<void> {
    throw new Error(PENDING_MSG);
  }
}

export class SupabaseFlavorRepository implements FlavorRepository {
  async listByTenant(_tenantId: TenantId): Promise<Flavor[]> {
    throw new Error(PENDING_MSG);
  }
  async findById(_tenantId: TenantId, _flavorId: EntityId): Promise<Flavor | null> {
    throw new Error(PENDING_MSG);
  }
  async save(_tenantId: TenantId, _flavor: Flavor): Promise<Flavor> {
    throw new Error(PENDING_MSG);
  }
  async saveMany(_tenantId: TenantId, _flavors: Flavor[]): Promise<Flavor[]> {
    throw new Error(PENDING_MSG);
  }
  async delete(_tenantId: TenantId, _flavorId: EntityId): Promise<void> {
    throw new Error(PENDING_MSG);
  }
}

export class SupabaseOrderRepository implements OrderRepository {
  async listByTenant(_tenantId: TenantId): Promise<Order[]> {
    throw new Error(PENDING_MSG);
  }
  async findById(_tenantId: TenantId, _orderId: EntityId): Promise<Order | null> {
    throw new Error(PENDING_MSG);
  }
  async findByNumber(_tenantId: TenantId, _orderNumber: string): Promise<Order | null> {
    throw new Error(PENDING_MSG);
  }
  async listByCustomer(_tenantId: TenantId, _customerId: EntityId): Promise<Order[]> {
    throw new Error(PENDING_MSG);
  }
  async save(_tenantId: TenantId, _order: Order): Promise<Order> {
    throw new Error(PENDING_MSG);
  }
}

export class SupabaseCustomerRepository implements CustomerRepository {
  async listByTenant(_tenantId: TenantId): Promise<Customer[]> {
    throw new Error(PENDING_MSG);
  }
  async findById(_tenantId: TenantId, _customerId: EntityId): Promise<Customer | null> {
    throw new Error(PENDING_MSG);
  }
  async findByPhone(_tenantId: TenantId, _phone: string): Promise<Customer | null> {
    throw new Error(PENDING_MSG);
  }
  async findByGoogleId(_tenantId: TenantId, _googleId: string): Promise<Customer | null> {
    throw new Error(PENDING_MSG);
  }
  async save(_tenantId: TenantId, _customer: Customer): Promise<Customer> {
    throw new Error(PENDING_MSG);
  }
  async listAutomationRules(_tenantId: TenantId): Promise<CrmAutomationRule[]> {
    throw new Error(PENDING_MSG);
  }
  async saveAutomationRule(_tenantId: TenantId, _rule: CrmAutomationRule): Promise<CrmAutomationRule> {
    throw new Error(PENDING_MSG);
  }
}

export class SupabaseLoyaltyRepository implements LoyaltyRepository {
  async getConfig(_tenantId: TenantId): Promise<LoyaltyConfig> {
    throw new Error(PENDING_MSG);
  }
  async saveConfig(_tenantId: TenantId, _config: LoyaltyConfig): Promise<LoyaltyConfig> {
    throw new Error(PENDING_MSG);
  }
  async getCard(_tenantId: TenantId, _customerId: EntityId): Promise<LoyaltyCard | null> {
    throw new Error(PENDING_MSG);
  }
  async listCards(_tenantId: TenantId): Promise<LoyaltyCard[]> {
    throw new Error(PENDING_MSG);
  }
  async saveCard(_tenantId: TenantId, _card: LoyaltyCard): Promise<LoyaltyCard> {
    throw new Error(PENDING_MSG);
  }
  async addTransaction(_tenantId: TenantId, _tx: StampTransaction): Promise<StampTransaction> {
    throw new Error(PENDING_MSG);
  }
  async listTransactions(_tenantId: TenantId, _customerId: EntityId): Promise<StampTransaction[]> {
    throw new Error(PENDING_MSG);
  }
}
