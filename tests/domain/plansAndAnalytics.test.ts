import { describe, expect, it } from 'vitest';
import { calculateSalesDashboard, isRevenueEligibleOrder } from '@/domain/analytics/calculator';
import { assertCan, can } from '@/domain/plans/service';
import { PlanLimitError } from '@/domain/shared/errors';
import { createPoloSurSeed } from '@/infrastructure/mock/seed/poloSur';

describe('Planes y Dashboard de ventas', () => {
  it('evalúa permisos por plan mediante can(tenant, feature)', () => {
    expect(can({ planId: 'basico' }, 'digital_menu')).toBe(true);
    expect(can({ planId: 'basico' }, 'loyalty_program')).toBe(false);
    expect(can({ planId: 'pro' }, 'loyalty_program')).toBe(true);
    expect(can({ planId: 'pro' }, 'ai_assistant')).toBe(false);
    expect(can({ planId: 'premium' }, 'ai_assistant')).toBe(true);

    expect(() => assertCan({ planId: 'basico' }, 'ai_assistant', 'Asistente IA')).toThrow(
      PlanLimitError,
    );
  });

  it('excluye pedidos cancelados y pagos rechazados del cálculo de ingresos', () => {
    const seed = createPoloSurSeed();
    const cancelled = seed.orders.find((o) => o.id === 'ord_cancelado')!;
    const rejected = seed.orders.find((o) => o.id === 'ord_pago_rechazado')!;
    const delivered = seed.orders.find((o) => o.id === 'ord_entregado_1')!;

    expect(isRevenueEligibleOrder(cancelled)).toBe(false);
    expect(isRevenueEligibleOrder(rejected)).toBe(false);
    expect(isRevenueEligibleOrder(delivered)).toBe(true);

    const dashboard = calculateSalesDashboard(seed.orders);
    expect(dashboard.week.revenueArs).toBeGreaterThan(0);
    expect(dashboard.week.hasCostData).toBe(true);
    expect(dashboard.week.netProfitArs).toBeDefined();
    expect(dashboard.topFlavors.length).toBeGreaterThan(0);
    expect(dashboard.topFormats.length).toBeGreaterThan(0);
  });

  it('no calcula ganancia neta cuando los pedidos no tienen costos cargados', () => {
    const seed = createPoloSurSeed();
    const ordersWithoutCost = seed.orders.map((o) => ({ ...o, totalCostArs: undefined }));
    const dashboard = calculateSalesDashboard(ordersWithoutCost);

    expect(dashboard.week.hasCostData).toBe(false);
    expect(dashboard.week.netProfitArs).toBeUndefined();
  });
});
