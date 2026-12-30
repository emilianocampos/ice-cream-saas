import type { Order } from '@/domain/orders/entities';
import type { OrderEvents, OrderRepository, PaymentProvider } from '@/domain/orders/ports';
import { NotFoundError } from '@/domain/shared/errors';
import type { EntityId, TenantId } from '@/domain/shared/types';
import type { TransitionOrderStatusUseCase } from './transitionOrderStatus';

export class ConfirmPaymentUseCase {
  constructor(
    private readonly orderRepo: OrderRepository,
    private readonly paymentProvider: PaymentProvider,
    private readonly orderEvents: OrderEvents,
    private readonly transitionOrder: TransitionOrderStatusUseCase,
  ) {}

  async execute(
    tenantId: TenantId,
    payload: { orderId: EntityId; outcome?: 'approved' | 'rejected'; externalReference?: string },
  ): Promise<Order> {
    const existing = await this.orderRepo.findById(tenantId, payload.orderId);
    if (!existing) throw new NotFoundError('Pedido no encontrado.');

    const verification = await this.paymentProvider.verifyWebhookPayment(tenantId, payload);
    const nowIso = new Date().toISOString();

    const withPayment: Order = await this.orderRepo.save(tenantId, {
      ...existing,
      paymentStatus: verification.status,
      paymentReference: verification.reference,
      updatedAt: nowIso,
    });

    this.orderEvents.publish({
      type: 'order.payment_updated',
      tenantId,
      order: withPayment,
      timestamp: nowIso,
    });

    // Solo si el pago se aprueba desde el servidor/webhook pasa a Aceptado
    if (verification.status === 'approved' && withPayment.status === 'recibido') {
      return this.transitionOrder.execute(
        tenantId,
        withPayment.id,
        'aceptado',
        `Pago confirmado (${verification.reference})`,
        { paymentConfirmedByServer: true },
      );
    }

    return withPayment;
  }
}
