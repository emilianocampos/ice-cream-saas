import { calculateSalesDashboard, type SalesDashboardData } from '@/domain/analytics/calculator';
import type { OrderRepository } from '@/domain/orders/ports';
import type { TenantId } from '@/domain/shared/types';

export class GetSalesDashboardUseCase {
  constructor(private readonly orderRepo: OrderRepository) {}

  async execute(tenantId: TenantId, now: Date = new Date()): Promise<SalesDashboardData> {
    const orders = await this.orderRepo.listByTenant(tenantId);
    return calculateSalesDashboard(orders, now);
  }
}
