import type { EntityId, ISODateString, MoneyArs, TenantId } from '../shared/types';

export interface FlavorCategory {
  id: EntityId;
  tenantId: TenantId;
  name: string;
  sortOrder: number;
  visible: boolean;
  /** Permite pausar toda la categoría sin tocar gusto por gusto */
  inStock: boolean;
  createdAt: ISODateString;
}

export interface Flavor {
  id: EntityId;
  tenantId: TenantId;
  categoryId: EntityId;
  name: string;
  description: string;
  inStock: boolean;
  sortOrder: number;
  imageUrl?: string;
  createdAt: ISODateString;
}

export interface ProductFormat {
  id: EntityId;
  tenantId: TenantId;
  name: string;
  description: string;
  priceArs: MoneyArs;
  /** Costo opcional para calcular ganancia neta en el dashboard */
  costArs?: MoneyArs;
  maxFlavors: number;
  imageUrl?: string;
  active: boolean;
  sortOrder: number;
}

export interface Extra {
  id: EntityId;
  tenantId: TenantId;
  name: string;
  description: string;
  priceArs: MoneyArs;
  costArs?: MoneyArs;
  inStock: boolean;
  imageUrl?: string;
}

export type CouponType = 'percent' | 'fixed';

export interface Coupon {
  id: EntityId;
  tenantId: TenantId;
  code: string;
  type: CouponType;
  value: number;
  minOrderArs: MoneyArs;
  maxUses?: number;
  usedCount: number;
  active: boolean;
  expiresAt?: ISODateString;
}
