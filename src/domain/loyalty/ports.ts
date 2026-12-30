import type { EntityId, TenantId } from '../shared/types';
import type { LoyaltyCard, LoyaltyConfig, StampTransaction } from './entities';

export interface LoyaltyRepository {
  getConfig(tenantId: TenantId): Promise<LoyaltyConfig>;
  saveConfig(tenantId: TenantId, config: LoyaltyConfig): Promise<LoyaltyConfig>;
  getCard(tenantId: TenantId, customerId: EntityId): Promise<LoyaltyCard | null>;
  listCards(tenantId: TenantId): Promise<LoyaltyCard[]>;
  saveCard(tenantId: TenantId, card: LoyaltyCard): Promise<LoyaltyCard>;
  addTransaction(tenantId: TenantId, tx: StampTransaction): Promise<StampTransaction>;
  listTransactions(tenantId: TenantId, customerId: EntityId): Promise<StampTransaction[]>;
}
