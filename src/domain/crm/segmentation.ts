import type { Customer, CustomerSegment } from './entities';

export interface SegmentationConfig {
  dormantDays: number;
  vipMinOrders: number;
  vipMinSpentArs: number;
  frequentMinOrders: number;
}

export const DEFAULT_SEGMENTATION_CONFIG: SegmentationConfig = {
  dormantDays: 30,
  vipMinOrders: 6,
  vipMinSpentArs: 80000,
  frequentMinOrders: 3,
};

export function computeCustomerSegment(
  customer: Pick<Customer, 'ordersCount' | 'totalSpentArs' | 'lastOrderAt'>,
  now: Date = new Date(),
  config: SegmentationConfig = DEFAULT_SEGMENTATION_CONFIG,
): CustomerSegment {
  if (customer.ordersCount <= 1) {
    if (customer.lastOrderAt) {
      const daysSince = (now.getTime() - new Date(customer.lastOrderAt).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSince >= config.dormantDays) return 'dormido';
    }
    return 'nuevo';
  }

  if (customer.lastOrderAt) {
    const daysSince = (now.getTime() - new Date(customer.lastOrderAt).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSince >= config.dormantDays) {
      return 'dormido';
    }
  }

  if (customer.ordersCount >= config.vipMinOrders || customer.totalSpentArs >= config.vipMinSpentArs) {
    return 'vip';
  }

  if (customer.ordersCount >= config.frequentMinOrders) {
    return 'frecuente';
  }

  return 'nuevo';
}
