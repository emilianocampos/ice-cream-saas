import { beforeEach, describe, expect, it } from 'vitest';
import { createContainer, type AppContainer } from '@/application/container';
import { ForbiddenError, StoreClosedError, ValidationError } from '@/domain/shared/errors';
import { POLO_SUR_TENANT_ID } from '@/infrastructure/mock/seed/poloSur';
import { MockStorage } from '@/infrastructure/mock/storage';

describe('Casos de uso principales e integración mock', () => {
  let container: AppContainer;

  beforeEach(() => {
    container = createContainer(new MockStorage());
  });

  it('crea un pedido con cupón, tolera fallo de WhatsApp y permite reintentar', async () => {
    const res = await container.useCases.createOrder.execute(POLO_SUR_TENANT_ID, {
      customerName: 'Juan Pérez',
      customerPhone: '+54 9 11 6000-1111',
      promoOptIn: true,
      items: [
        {
          formatId: 'fmt_1kg',
          quantity: 1,
          flavorIds: ['flv_ddl_clasico', 'flv_pistacho'],
        },
      ],
      extras: [{ extraId: 'ext_salsa_choc', quantity: 1 }],
      deliveryType: 'delivery',
      deliveryAddress: 'Cabello 3200',
      deliveryZoneId: 'zone_palermo',
      couponCode: 'POLOSUR10',
      paymentMethod: 'efectivo',
      simulateWhatsappFailure: true,
    });

    expect(res.order.status).toBe('recibido');
    expect(res.order.discountArs).toBe(1770); // 10% de (16500 + 1200)
    expect(res.order.totalArs).toBe(16500 + 1200 - 1770 + 1500);
    expect(res.order.whatsappNotificationStatus).toBe('failed');
    expect(res.businessWaLinkUrl).toContain('https://wa.me/');

    const retried = await container.useCases.retryWhatsapp.execute(
      POLO_SUR_TENANT_ID,
      res.order.id,
    );
    expect(retried.whatsappNotificationStatus).toBe('sent');
    expect(retried.whatsappRetryCount).toBe(2);
  });

  it('bloquea pedidos cuando el local está cerrado o cuando un gusto no tiene stock', async () => {
    await expect(
      container.useCases.createOrder.execute(POLO_SUR_TENANT_ID, {
        customerName: 'Ana',
        customerPhone: '+54 9 11 6000-2222',
        items: [{ formatId: 'fmt_cono1', quantity: 1, flavorIds: ['flv_choc_almendras'] }], // sin stock
        extras: [],
        deliveryType: 'pickup',
        paymentMethod: 'efectivo',
      }),
    ).rejects.toThrow(ValidationError);

    await container.useCases.tenants.toggleStoreOpen(POLO_SUR_TENANT_ID, false);
    await expect(
      container.useCases.createOrder.execute(POLO_SUR_TENANT_ID, {
        customerName: 'Ana',
        customerPhone: '+54 9 11 6000-2222',
        items: [{ formatId: 'fmt_cono1', quantity: 1, flavorIds: ['flv_ddl_clasico'] }],
        extras: [],
        deliveryType: 'pickup',
        paymentMethod: 'efectivo',
      }),
    ).rejects.toThrow(StoreClosedError);
  });

  it('confirma pago de Mercado Pago y pasa automáticamente de recibido a aceptado', async () => {
    const { order } = await container.useCases.createOrder.execute(POLO_SUR_TENANT_ID, {
      customerName: 'Martina',
      customerPhone: '+54 9 11 6000-3333',
      items: [{ formatId: 'fmt_500g', quantity: 1, flavorIds: ['flv_ddl_clasico', 'flv_limon'] }],
      extras: [],
      deliveryType: 'pickup',
      paymentMethod: 'mercadopago',
    });

    expect(order.status).toBe('recibido');
    expect(order.paymentStatus).toBe('pending');

    const accepted = await container.useCases.confirmPayment.execute(POLO_SUR_TENANT_ID, {
      orderId: order.id,
      outcome: 'approved',
    });
    expect(accepted.paymentStatus).toBe('approved');
    expect(accepted.status).toBe('aceptado');
  });

  it('suma sello al entregar pedido y permite canjear premio', async () => {
    // Lucas (cus_frecuente) arranca con 4/5 sellos; entregar su pedido ord_preparando lo lleva a 5 -> premio!
    await container.useCases.transitionOrderStatus.execute(
      POLO_SUR_TENANT_ID,
      'ord_preparando',
      'enviando',
    );
    const delivered = await container.useCases.transitionOrderStatus.execute(
      POLO_SUR_TENANT_ID,
      'ord_preparando',
      'entregado',
    );
    expect(delivered.stampAwarded).toBe(true);

    const card = await container.repos.loyalty.getCard(POLO_SUR_TENANT_ID, 'cus_frecuente');
    expect(card?.stampsCount).toBe(0);
    expect(card?.rewardsAvailable).toBe(1);

    const afterRedeem = await container.useCases.loyalty.redeemReward(
      POLO_SUR_TENANT_ID,
      'cus_frecuente',
    );
    expect(afterRedeem.rewardsAvailable).toBe(0);
    expect(afterRedeem.totalRewardsRedeemed).toBe(1);
  });

  it('protege la eliminación de categorías con gustos salvo reasignación o confirmación', async () => {
    await expect(
      container.useCases.manageCategories.delete(POLO_SUR_TENANT_ID, 'dueno', {
        categoryId: 'cat_frutales',
      }),
    ).rejects.toThrow(ValidationError);

    await container.useCases.manageCategories.delete(POLO_SUR_TENANT_ID, 'dueno', {
      categoryId: 'cat_frutales',
      reassignToCategoryId: 'cat_cremas',
    });

    const cat = await container.repos.categories.findById(POLO_SUR_TENANT_ID, 'cat_frutales');
    expect(cat).toBeNull();
    const frutilla = await container.repos.flavors.findById(POLO_SUR_TENANT_ID, 'flv_frutilla');
    expect(frutilla?.categoryId).toBe('cat_cremas');
  });

  it('asistente IA ejecuta cambios de precio, pide confirmación al eliminar y permite deshacer', async () => {
    // Un heladero no puede usar el asistente
    await expect(
      container.useCases.assistant.handlePrompt(
        POLO_SUR_TENANT_ID,
        'usr_heladero',
        'heladero',
        'quiero todos los precios',
      ),
    ).rejects.toThrow(ForbiddenError);

    // Dueño cambia precio de 1 kg y luego deshace
    const priceRes = await container.useCases.assistant.handlePrompt(
      POLO_SUR_TENANT_ID,
      'usr_dueno',
      'dueno',
      'cambiá el precio de 1 kg a 15000',
    );
    expect(priceRes.needsConfirmation).toBe(false);
    expect((await container.repos.formats.findById(POLO_SUR_TENANT_ID, 'fmt_1kg'))?.priceArs).toBe(
      15000,
    );

    await container.useCases.assistant.undoAction(POLO_SUR_TENANT_ID, 'dueno', priceRes.log.id);
    expect((await container.repos.formats.findById(POLO_SUR_TENANT_ID, 'fmt_1kg'))?.priceArs).toBe(
      16500,
    );

    // Eliminación pide confirmación antes de borrar
    const delRes = await container.useCases.assistant.handlePrompt(
      POLO_SUR_TENANT_ID,
      'usr_dueno',
      'dueno',
      'eliminá frutilla y pistacho',
    );
    expect(delRes.needsConfirmation).toBe(true);
    expect(await container.repos.flavors.findById(POLO_SUR_TENANT_ID, 'flv_frutilla')).not.toBeNull();

    await container.useCases.assistant.confirmPendingAction(
      POLO_SUR_TENANT_ID,
      'dueno',
      delRes.log.id,
    );
    expect(await container.repos.flavors.findById(POLO_SUR_TENANT_ID, 'flv_frutilla')).toBeNull();
  });

  it('aisla estrictamente los datos por tenantId', async () => {
    const otherOrders = await container.repos.orders.listByTenant('otro_tenant');
    const otherFlavors = await container.repos.flavors.listByTenant('otro_tenant');
    expect(otherOrders).toHaveLength(0);
    expect(otherFlavors).toHaveLength(0);
  });
});
