import { z } from 'zod';
import type {
  CouponRepository,
  ExtraRepository,
  FlavorCategoryRepository,
  FlavorRepository,
  ProductFormatRepository,
} from '@/domain/catalog/ports';
import { calculateCouponDiscount, validateFlavorSelection } from '@/domain/catalog/rules';
import type { MessagingProvider } from '@/domain/crm/ports';
import type { Order, OrderExtraItem, OrderItem } from '@/domain/orders/entities';
import { PAYMENT_STATUS_LABELS } from '@/domain/orders/entities';
import type { OrderEvents, OrderRepository, PaymentCheckoutSession, PaymentProvider } from '@/domain/orders/ports';
import { calculateOrderTotals } from '@/domain/orders/pricing';
import { assertWithinLimit } from '@/domain/plans/service';
import { NotFoundError, StoreClosedError, ValidationError } from '@/domain/shared/errors';
import { formatArs, generateId, type TenantId } from '@/domain/shared/types';
import { isStoreOpen, type Tenant } from '@/domain/tenants/entities';
import type { TenantRepository } from '@/domain/tenants/ports';
import type { CrmUseCases } from '../crm/crmUseCases';

export const createOrderSchema = z.object({
  customerId: z.string().optional(),
  customerGoogleId: z.string().optional(),
  customerName: z.string().trim().min(2, 'Ingresá tu nombre.').max(80),
  customerPhone: z.string().trim().min(8, 'Ingresá un WhatsApp válido.').max(30),
  customerEmail: z.string().email().optional().or(z.literal('')),
  promoOptIn: z.boolean().optional(),
  items: z
    .array(
      z.object({
        formatId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
        flavorIds: z.array(z.string().min(1)).min(1),
      }),
    )
    .min(1, 'Agregá al menos un producto al carrito.'),
  extras: z
    .array(
      z.object({
        extraId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .default([]),
  deliveryType: z.enum(['delivery', 'pickup']),
  deliveryAddress: z.string().trim().max(180).optional(),
  deliveryZoneId: z.string().optional(),
  couponCode: z.string().trim().optional(),
  paymentMethod: z.enum(['mercadopago', 'efectivo']),
  notes: z.string().trim().max(300).optional(),
  simulateWhatsappFailure: z.boolean().optional(),
});

export type CreateOrderInput = z.input<typeof createOrderSchema>;

export interface CreateOrderResult {
  order: Order;
  paymentSession?: PaymentCheckoutSession;
  businessWaLinkUrl?: string;
}

export function formatBusinessOrderMessage(tenant: Tenant, order: Order): string {
  const lines: string[] = [
    `🍦 *Nuevo pedido #${order.orderNumber}* — ${tenant.name}`,
    `👤 *Cliente:* ${order.customerName} (${order.customerPhone})`,
    '',
    '*Productos:*',
  ];

  for (const item of order.items) {
    lines.push(
      `• ${item.quantity}x ${item.formatName} (${formatArs(item.unitPriceArs * item.quantity)})`,
    );
    lines.push(`   Gustos: ${item.flavorNames.join(', ')}`);
  }

  if (order.extras.length > 0) {
    lines.push('', '*Extras:*');
    for (const extra of order.extras) {
      lines.push(
        `• ${extra.quantity}x ${extra.extraName} (${formatArs(extra.unitPriceArs * extra.quantity)})`,
      );
    }
  }

  lines.push('');
  if (order.deliveryType === 'delivery') {
    lines.push(`🛵 *Entrega:* Delivery (${order.deliveryZoneName ?? 'Zona estándar'})`);
    lines.push(`📍 *Dirección:* ${order.deliveryAddress ?? '-'}`);
  } else {
    lines.push(`🏪 *Entrega:* Retiro en el local (${tenant.address})`);
  }

  if (order.notes) {
    lines.push(`📝 *Notas:* ${order.notes}`);
  }

  lines.push('');
  lines.push(`💰 *Total:* ${formatArs(order.totalArs)}`);
  lines.push(
    `💳 *Pago:* ${order.paymentMethod === 'mercadopago' ? 'Mercado Pago' : 'Efectivo'} (${PAYMENT_STATUS_LABELS[order.paymentStatus]})`,
  );

  return lines.join('\n');
}

export class CreateOrderUseCase {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly categoryRepo: FlavorCategoryRepository,
    private readonly flavorRepo: FlavorRepository,
    private readonly formatRepo: ProductFormatRepository,
    private readonly extraRepo: ExtraRepository,
    private readonly couponRepo: CouponRepository,
    private readonly orderRepo: OrderRepository,
    private readonly paymentProvider: PaymentProvider,
    private readonly messagingProvider: MessagingProvider,
    private readonly orderEvents: OrderEvents,
    private readonly crmUseCases: CrmUseCases,
  ) {}

  async execute(tenantId: TenantId, rawInput: CreateOrderInput, now: Date = new Date()): Promise<CreateOrderResult> {
    const parsed = createOrderSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'Datos del pedido inválidos.');
    }
    const input = parsed.data;

    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');

    if (!isStoreOpen(tenant, now)) {
      throw new StoreClosedError();
    }

    const existingOrders = await this.orderRepo.listByTenant(tenantId);
    const monthPrefix = now.toISOString().slice(0, 7);
    const monthlyCount = existingOrders.filter((o) => o.createdAt.startsWith(monthPrefix)).length;
    assertWithinLimit(tenant, 'maxMonthlyOrders', monthlyCount, 'pedidos mensuales');

    const [categories, flavors, formats, extras] = await Promise.all([
      this.categoryRepo.listByTenant(tenantId),
      this.flavorRepo.listByTenant(tenantId),
      this.formatRepo.listByTenant(tenantId),
      this.extraRepo.listByTenant(tenantId),
    ]);

    const categoriesById = new Map(categories.map((c) => [c.id, c]));
    const flavorsById = new Map(flavors.map((f) => [f.id, f]));
    const formatsById = new Map(formats.map((f) => [f.id, f]));
    const extrasById = new Map(extras.map((e) => [e.id, e]));

    const orderItems: OrderItem[] = input.items.map((item) => {
      const format = formatsById.get(item.formatId);
      if (!format) throw new ValidationError('Uno de los formatos seleccionados no existe.');
      const selectedFlavors = item.flavorIds.map((fid) => {
        const flv = flavorsById.get(fid);
        if (!flv) throw new ValidationError('Uno de los gustos seleccionados no existe.');
        return flv;
      });
      validateFlavorSelection(format, selectedFlavors, categoriesById);

      return {
        formatId: format.id,
        formatName: format.name,
        quantity: item.quantity,
        unitPriceArs: format.priceArs,
        unitCostArs: format.costArs,
        flavorIds: selectedFlavors.map((f) => f.id),
        flavorNames: selectedFlavors.map((f) => f.name),
      };
    });

    const orderExtras: OrderExtraItem[] = input.extras.map((e) => {
      const extra = extrasById.get(e.extraId);
      if (!extra || !extra.inStock) {
        throw new ValidationError('Uno de los extras seleccionados no está disponible.');
      }
      return {
        extraId: extra.id,
        extraName: extra.name,
        quantity: e.quantity,
        unitPriceArs: extra.priceArs,
        unitCostArs: extra.costArs,
      };
    });

    let deliveryFeeArs = 0;
    let deliveryZoneName: string | undefined;
    if (input.deliveryType === 'delivery') {
      if (!input.deliveryAddress || input.deliveryAddress.length < 4) {
        throw new ValidationError('Ingresá la dirección de entrega para delivery.');
      }
      const zone = tenant.deliveryZones.find((z) => z.id === input.deliveryZoneId && z.enabled);
      if (!zone) {
        throw new ValidationError('Elegí una zona de delivery válida.');
      }
      deliveryFeeArs = zone.feeArs;
      deliveryZoneName = zone.name;
    }

    const preliminarySubtotal =
      orderItems.reduce((s, i) => s + i.unitPriceArs * i.quantity, 0) +
      orderExtras.reduce((s, e) => s + e.unitPriceArs * e.quantity, 0);

    let discountArs = 0;
    let appliedCouponCode: string | undefined;
    if (input.couponCode) {
      const coupon = await this.couponRepo.findByCode(tenantId, input.couponCode.toUpperCase());
      if (!coupon) throw new ValidationError('El cupón ingresado no existe.');
      discountArs = calculateCouponDiscount(coupon, preliminarySubtotal, now);
      appliedCouponCode = coupon.code;
      await this.couponRepo.save(tenantId, { ...coupon, usedCount: coupon.usedCount + 1 });
    }

    const totals = calculateOrderTotals(orderItems, orderExtras, deliveryFeeArs, discountArs);
    const nowIso = now.toISOString();
    const orderNumber = `${tenant.slug.slice(0, 2).toUpperCase()}-${String(1001 + existingOrders.length)}`;

    // Upsert cliente en CRM
    const allFlavorIds = Array.from(new Set(orderItems.flatMap((i) => i.flavorIds)));
    const customer = await this.crmUseCases.upsertCustomerFromOrder(tenantId, {
      customerId: input.customerId,
      googleId: input.customerGoogleId,
      name: input.customerName,
      phone: input.customerPhone,
      email: input.customerEmail || undefined,
      flavorIds: allFlavorIds,
      orderTotalArs: totals.totalArs,
      promoOptIn: input.promoOptIn,
      orderDate: now,
    });

    let order: Order = {
      id: generateId('ord'),
      tenantId,
      orderNumber,
      customerId: customer.id,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail || undefined,
      items: orderItems,
      extras: orderExtras,
      deliveryType: input.deliveryType,
      deliveryAddress: input.deliveryType === 'delivery' ? input.deliveryAddress : undefined,
      deliveryZoneId: input.deliveryType === 'delivery' ? input.deliveryZoneId : undefined,
      deliveryZoneName,
      deliveryFeeArs: totals.deliveryFeeArs,
      couponCode: appliedCouponCode,
      discountArs: totals.discountArs,
      subtotalArs: totals.subtotalArs,
      totalArs: totals.totalArs,
      totalCostArs: totals.totalCostArs,
      paymentMethod: input.paymentMethod,
      paymentStatus: 'pending',
      status: 'recibido',
      notes: input.notes,
      whatsappNotificationStatus: 'pending',
      whatsappRetryCount: 0,
      stampAwarded: false,
      statusHistory: [{ status: 'recibido', at: nowIso }],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    order = await this.orderRepo.save(tenantId, order);

    // Enviar resumen del pedido al WhatsApp del negocio (si falla, el pedido queda igual y se reintenta)
    const msgBody = formatBusinessOrderMessage(tenant, order);
    const dispatch = await this.messagingProvider.send({
      tenantId,
      toPhone: tenant.businessWhatsapp,
      body: msgBody,
      direction: 'business',
      category: 'transactional',
      orderId: order.id,
      templateName: 'nuevo_pedido_heladeria',
      simulateFailure: input.simulateWhatsappFailure,
    });

    order = await this.orderRepo.save(tenantId, {
      ...order,
      whatsappNotificationStatus: dispatch.success ? 'sent' : 'failed',
      whatsappRetryCount: dispatch.success ? 0 : 1,
    });

    let paymentSession: PaymentCheckoutSession | undefined;
    if (order.paymentMethod === 'mercadopago') {
      paymentSession = await this.paymentProvider.createCheckout(order);
    }

    this.orderEvents.publish({
      type: 'order.created',
      tenantId,
      order,
      timestamp: nowIso,
    });

    const businessWaLinkUrl = this.messagingProvider.buildWaLink(tenant.businessWhatsapp, msgBody);

    return { order, paymentSession, businessWaLinkUrl };
  }
}
