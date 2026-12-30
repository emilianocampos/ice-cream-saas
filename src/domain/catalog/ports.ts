import type { EntityId, TenantId } from '../shared/types';
import type { Coupon, Extra, Flavor, FlavorCategory, ProductFormat } from './entities';

export interface FlavorCategoryRepository {
  listByTenant(tenantId: TenantId): Promise<FlavorCategory[]>;
  findById(tenantId: TenantId, categoryId: EntityId): Promise<FlavorCategory | null>;
  save(tenantId: TenantId, category: FlavorCategory): Promise<FlavorCategory>;
  delete(tenantId: TenantId, categoryId: EntityId): Promise<void>;
}

export interface FlavorRepository {
  listByTenant(tenantId: TenantId): Promise<Flavor[]>;
  findById(tenantId: TenantId, flavorId: EntityId): Promise<Flavor | null>;
  save(tenantId: TenantId, flavor: Flavor): Promise<Flavor>;
  saveMany(tenantId: TenantId, flavors: Flavor[]): Promise<Flavor[]>;
  delete(tenantId: TenantId, flavorId: EntityId): Promise<void>;
}

export interface ProductFormatRepository {
  listByTenant(tenantId: TenantId): Promise<ProductFormat[]>;
  findById(tenantId: TenantId, formatId: EntityId): Promise<ProductFormat | null>;
  save(tenantId: TenantId, format: ProductFormat): Promise<ProductFormat>;
  delete(tenantId: TenantId, formatId: EntityId): Promise<void>;
}

export interface ExtraRepository {
  listByTenant(tenantId: TenantId): Promise<Extra[]>;
  findById(tenantId: TenantId, extraId: EntityId): Promise<Extra | null>;
  save(tenantId: TenantId, extra: Extra): Promise<Extra>;
  delete(tenantId: TenantId, extraId: EntityId): Promise<void>;
}

export interface CouponRepository {
  listByTenant(tenantId: TenantId): Promise<Coupon[]>;
  findByCode(tenantId: TenantId, code: string): Promise<Coupon | null>;
  save(tenantId: TenantId, coupon: Coupon): Promise<Coupon>;
  delete(tenantId: TenantId, couponId: EntityId): Promise<void>;
}
