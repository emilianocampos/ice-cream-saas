import type { MoneyArs } from '../shared/types';
import type { OrderExtraItem, OrderItem } from './entities';

export interface OrderPricingSummary {
  subtotalArs: MoneyArs;
  deliveryFeeArs: MoneyArs;
  discountArs: MoneyArs;
  totalArs: MoneyArs;
  totalCostArs?: MoneyArs;
}

export function calculateOrderTotals(
  items: OrderItem[],
  extras: OrderExtraItem[],
  deliveryFeeArs: MoneyArs,
  discountArs: MoneyArs,
): OrderPricingSummary {
  const itemsSubtotal = items.reduce((acc, item) => acc + item.unitPriceArs * item.quantity, 0);
  const extrasSubtotal = extras.reduce((acc, extra) => acc + extra.unitPriceArs * extra.quantity, 0);
  const subtotalArs = itemsSubtotal + extrasSubtotal;
  const clampedDiscount = Math.min(subtotalArs, Math.max(0, discountArs));
  const totalArs = Math.max(0, subtotalArs - clampedDiscount + Math.max(0, deliveryFeeArs));

  let hasAnyCost = false;
  let costAcc = 0;
  for (const item of items) {
    if (item.unitCostArs !== undefined) {
      hasAnyCost = true;
      costAcc += item.unitCostArs * item.quantity;
    }
  }
  for (const extra of extras) {
    if (extra.unitCostArs !== undefined) {
      hasAnyCost = true;
      costAcc += extra.unitCostArs * extra.quantity;
    }
  }

  return {
    subtotalArs,
    deliveryFeeArs: Math.max(0, deliveryFeeArs),
    discountArs: clampedDiscount,
    totalArs,
    totalCostArs: hasAnyCost ? costAcc : undefined,
  };
}
