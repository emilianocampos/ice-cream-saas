import type { Order } from '../orders/entities';
import type { MoneyArs } from '../shared/types';

export interface PeriodSalesSummary {
  revenueArs: MoneyArs;
  ordersCount: number;
  averageTicketArs: MoneyArs;
  previousRevenueArs: MoneyArs;
  revenueDeltaPercent: number | null;
  hasCostData: boolean;
  netProfitArs?: MoneyArs;
}

export interface DailySalesPoint {
  date: string; // YYYY-MM-DD
  label: string;
  revenueArs: MoneyArs;
  ordersCount: number;
  netProfitArs?: MoneyArs;
}

export interface RankedItem {
  id: string;
  name: string;
  count: number;
  revenueArs?: MoneyArs;
}

export interface PeakHourPoint {
  hour: number;
  label: string;
  ordersCount: number;
}

export interface SalesDashboardData {
  week: PeriodSalesSummary;
  month: PeriodSalesSummary;
  dailySales: DailySalesPoint[];
  topFlavors: RankedItem[];
  topFormats: RankedItem[];
  peakHours: PeakHourPoint[];
  recurringCustomersRate: number; // 0..100
}

/**
 * Solo cuentan pedidos pagados o entregados; los cancelados y reembolsados no.
 */
export function isRevenueEligibleOrder(order: Order): boolean {
  if (order.status === 'cancelado') return false;
  if (order.paymentStatus === 'refunded' || order.paymentStatus === 'rejected') return false;
  return order.status === 'entregado' || order.paymentStatus === 'approved';
}

function summarizePeriod(currentOrders: Order[], prevOrders: Order[]): PeriodSalesSummary {
  const revenueArs = currentOrders.reduce((sum, o) => sum + o.totalArs, 0);
  const previousRevenueArs = prevOrders.reduce((sum, o) => sum + o.totalArs, 0);
  const ordersCount = currentOrders.length;
  const averageTicketArs = ordersCount > 0 ? Math.round(revenueArs / ordersCount) : 0;

  const revenueDeltaPercent =
    previousRevenueArs > 0
      ? Math.round(((revenueArs - previousRevenueArs) / previousRevenueArs) * 100)
      : revenueArs > 0
        ? 100
        : 0;

  const ordersWithCost = currentOrders.filter((o) => o.totalCostArs !== undefined);
  const hasCostData = ordersWithCost.length > 0 && ordersWithCost.length === currentOrders.length;
  const netProfitArs = hasCostData
    ? currentOrders.reduce((sum, o) => sum + (o.totalArs - (o.totalCostArs ?? 0)), 0)
    : undefined;

  return {
    revenueArs,
    ordersCount,
    averageTicketArs,
    previousRevenueArs,
    revenueDeltaPercent,
    hasCostData,
    netProfitArs,
  };
}

export function calculateSalesDashboard(orders: Order[], now: Date = new Date()): SalesDashboardData {
  const eligible = orders.filter(isRevenueEligibleOrder);
  const msDay = 1000 * 60 * 60 * 24;
  const endTs = now.getTime();

  const weekStart = endTs - 7 * msDay;
  const prevWeekStart = endTs - 14 * msDay;
  const monthStart = endTs - 30 * msDay;
  const prevMonthStart = endTs - 60 * msDay;

  const weekOrders = eligible.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= weekStart && t <= endTs;
  });
  const prevWeekOrders = eligible.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= prevWeekStart && t < weekStart;
  });
  const monthOrders = eligible.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= monthStart && t <= endTs;
  });
  const prevMonthOrders = eligible.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= prevMonthStart && t < monthStart;
  });

  // Últimos 7 días para el gráfico
  const dailySales: DailySalesPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(endTs - i * msDay);
    const isoDay = d.toISOString().slice(0, 10);
    const dayOrders = eligible.filter((o) => o.createdAt.slice(0, 10) === isoDay);
    const rev = dayOrders.reduce((s, o) => s + o.totalArs, 0);
    const allHaveCost = dayOrders.length > 0 && dayOrders.every((o) => o.totalCostArs !== undefined);
    dailySales.push({
      date: isoDay,
      label: d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' }),
      revenueArs: rev,
      ordersCount: dayOrders.length,
      netProfitArs: allHaveCost
        ? dayOrders.reduce((s, o) => s + (o.totalArs - (o.totalCostArs ?? 0)), 0)
        : undefined,
    });
  }

  // Ranking de gustos y formatos
  const flavorCounts = new Map<string, { name: string; count: number }>();
  const formatCounts = new Map<string, { name: string; count: number; revenueArs: number }>();
  const hourCounts = new Map<number, number>();
  const customerOrderCounts = new Map<string, number>();

  for (const order of eligible) {
    const h = new Date(order.createdAt).getHours();
    hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1);

    const custKey = order.customerId ?? order.customerPhone;
    customerOrderCounts.set(custKey, (customerOrderCounts.get(custKey) ?? 0) + 1);

    for (const item of order.items) {
      const fEntry = formatCounts.get(item.formatId) ?? {
        name: item.formatName,
        count: 0,
        revenueArs: 0,
      };
      fEntry.count += item.quantity;
      fEntry.revenueArs += item.unitPriceArs * item.quantity;
      formatCounts.set(item.formatId, fEntry);

      item.flavorIds.forEach((fid, idx) => {
        const fname = item.flavorNames[idx] ?? fid;
        const entry = flavorCounts.get(fid) ?? { name: fname, count: 0 };
        entry.count += item.quantity;
        flavorCounts.set(fid, entry);
      });
    }
  }

  const topFlavors: RankedItem[] = Array.from(flavorCounts.entries())
    .map(([id, v]) => ({ id, name: v.name, count: v.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const topFormats: RankedItem[] = Array.from(formatCounts.entries())
    .map(([id, v]) => ({ id, name: v.name, count: v.count, revenueArs: v.revenueArs }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const peakHours: PeakHourPoint[] = Array.from(hourCounts.entries())
    .map(([hour, ordersCount]) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      ordersCount,
    }))
    .sort((a, b) => b.ordersCount - a.ordersCount)
    .slice(0, 6);

  const totalCustomers = customerOrderCounts.size;
  const recurringCustomers = Array.from(customerOrderCounts.values()).filter((c) => c >= 2).length;
  const recurringCustomersRate =
    totalCustomers > 0 ? Math.round((recurringCustomers / totalCustomers) * 100) : 0;

  return {
    week: summarizePeriod(weekOrders, prevWeekOrders),
    month: summarizePeriod(monthOrders, prevMonthOrders),
    dailySales,
    topFlavors,
    topFormats,
    peakHours,
    recurringCustomersRate,
  };
}
