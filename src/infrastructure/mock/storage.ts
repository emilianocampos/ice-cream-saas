import type { AssistantActionLog } from '@/domain/assistant/entities';
import type { Coupon, Extra, Flavor, FlavorCategory, ProductFormat } from '@/domain/catalog/entities';
import type { CrmAutomationRule, Customer, MessageLog } from '@/domain/crm/entities';
import type { LoyaltyCard, LoyaltyConfig, StampTransaction } from '@/domain/loyalty/entities';
import type { Order } from '@/domain/orders/entities';
import type { Tenant, TenantUser } from '@/domain/tenants/entities';
import { createPoloSurSeed } from './seed/poloSur';

export interface MockDatabase {
  version: number;
  tenants: Tenant[];
  users: TenantUser[];
  categories: FlavorCategory[];
  flavors: Flavor[];
  formats: ProductFormat[];
  extras: Extra[];
  coupons: Coupon[];
  orders: Order[];
  loyaltyConfigs: LoyaltyConfig[];
  loyaltyCards: LoyaltyCard[];
  stampTransactions: StampTransaction[];
  customers: Customer[];
  automationRules: CrmAutomationRule[];
  messageLogs: MessageLog[];
  assistantLogs: AssistantActionLog[];
}

const STORAGE_KEY = 'heladeria_saas_mock_db_v1';

export class MockStorage {
  private memoryDb: MockDatabase | null = null;

  private hasLocalStorage(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  load(): MockDatabase {
    if (this.hasLocalStorage()) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as MockDatabase;
          if (parsed && parsed.version === 1) {
            return parsed;
          }
        } catch {
          // Si está corrupto, reiniciamos desde semilla
        }
      }
      const seeded = createPoloSurSeed();
      this.save(seeded);
      return seeded;
    }

    if (!this.memoryDb) {
      this.memoryDb = createPoloSurSeed();
    }
    return this.memoryDb;
  }

  save(db: MockDatabase): void {
    if (this.hasLocalStorage()) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } else {
      this.memoryDb = db;
    }
  }

  reset(): MockDatabase {
    const seeded = createPoloSurSeed();
    this.save(seeded);
    return seeded;
  }
}
