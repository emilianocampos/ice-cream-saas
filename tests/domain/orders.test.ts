import { describe, expect, it } from 'vitest';
import { calculateOrderTotals } from '@/domain/orders/pricing';
import { assertValidOrderTransition } from '@/domain/orders/stateMachine';
import { InvalidTransitionError } from '@/domain/shared/errors';
import { createPoloSurSeed } from '@/infrastructure/mock/seed/poloSur';

describe('Máquina de estados y precios de pedidos', () => {
  const seed = createPoloSurSeed();
  const baseOrder = seed.orders.find((o) => o.id === 'ord_recibido')!;

  it('permite aceptar pedido en efectivo manualmente desde recibido', () => {
    expect(() => assertValidOrderTransition(baseOrder, 'aceptado')).not.toThrow();
  });

  it('rechaza aceptar un pedido con Mercado Pago si el pago no fue confirmado', () => {
    const mpOrder = {
      ...baseOrder,
      paymentMethod: 'mercadopago' as const,
      paymentStatus: 'pending' as const,
    };
    expect(() => assertValidOrderTransition(mpOrder, 'aceptado')).toThrow(InvalidTransitionError);
    expect(() =>
      assertValidOrderTransition(mpOrder, 'aceptado', { paymentConfirmedByServer: true }),
    ).not.toThrow();
  });

  it('rechaza transiciones inválidas según tipo de entrega', () => {
    const pickupPreparing = {
      ...baseOrder,
      deliveryType: 'pickup' as const,
      status: 'preparando' as const,
    };
    expect(() => assertValidOrderTransition(pickupPreparing, 'enviando')).toThrow(
      InvalidTransitionError,
    );
    expect(() => assertValidOrderTransition(pickupPreparing, 'listo_para_retirar')).not.toThrow();

    const deliveryPreparing = {
      ...baseOrder,
      deliveryType: 'delivery' as const,
      status: 'preparando' as const,
    };
    expect(() => assertValidOrderTransition(deliveryPreparing, 'listo_para_retirar')).toThrow(
      InvalidTransitionError,
    );
    expect(() => assertValidOrderTransition(deliveryPreparing, 'enviando')).not.toThrow();
  });

  it('rechaza transiciones desde estados terminales (entregado / cancelado)', () => {
    const delivered = { ...baseOrder, status: 'entregado' as const };
    const cancelled = { ...baseOrder, status: 'cancelado' as const };
    expect(() => assertValidOrderTransition(delivered, 'cancelado')).toThrow(InvalidTransitionError);
    expect(() => assertValidOrderTransition(cancelled, 'aceptado')).toThrow(InvalidTransitionError);
  });

  it('calcula subtotal, descuento, envío, total y costo neto correctamente', () => {
    const totals = calculateOrderTotals(
      [
        {
          formatId: 'fmt_1kg',
          formatName: '1 kg',
          quantity: 1,
          unitPriceArs: 16500,
          unitCostArs: 7200,
          flavorIds: ['flv_ddl_clasico'],
          flavorNames: ['Dulce de leche clásico'],
        },
      ],
      [
        {
          extraId: 'ext_salsa_choc',
          extraName: 'Salsa',
          quantity: 2,
          unitPriceArs: 1200,
          unitCostArs: 450,
        },
      ],
      1500,
      2000,
    );

    expect(totals.subtotalArs).toBe(18900);
    expect(totals.totalArs).toBe(18400);
    expect(totals.totalCostArs).toBe(8100);
  });
});
