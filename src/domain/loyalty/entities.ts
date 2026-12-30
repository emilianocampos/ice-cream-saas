import type { EntityId, ISODateString, MoneyArs, TenantId } from '../shared/types';

export type LoyaltyRewardType = 'free_format' | 'discount_fixed' | 'discount_percent';

export interface LoyaltyConfig {
  tenantId: TenantId;
  enabled: boolean;
  stampsRequired: number;
  rewardDescription: string;
  rewardType: LoyaltyRewardType;
  rewardValue: MoneyArs;
}

export interface LoyaltyCard {
  id: EntityId;
  tenantId: TenantId;
  customerId: EntityId;
  stampsCount: number;
  rewardsAvailable: number;
  totalRewardsRedeemed: number;
  updatedAt: ISODateString;
}

export interface StampTransaction {
  id: EntityId;
  tenantId: TenantId;
  customerId: EntityId;
  orderId?: EntityId;
  type: 'earned' | 'redeemed' | 'adjusted';
  delta: number;
  note?: string;
  createdAt: ISODateString;
}
