import type { MessagingProvider } from '@/domain/crm/ports';
import type { Order } from '@/domain/orders/entities';
import type { OrderEvents, OrderRepository } from '@/domain/orders/ports';
import { NotFoundError } from '@/domain/shared/errors';
import type { EntityId, TenantId } from '@/domain/shared/types';
import type { TenantRepository } from '@/domain/tenants/ports';
import { formatBusinessOrderMessage } from './createOrder';

export class RetryWhatsappNotificationUseCase {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly orderRepo: OrderRepository,
    private readonly messagingProvider: MessagingProvider,
    private readonly orderEvents: OrderEvents,
  ) {}

  async execute(tenantId: TenantId, orderId: EntityId): Promise<Order> {
    const [tenant, order] = await Promise.all([
      this.tenantRepo.findById(tenantId),
      this.orderRepo.findById(tenantId, orderId),
    ]);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    if (!order) throw new NotFoundError('Pedido no encontrado.');

    const body = formatBusinessOrderMessage(tenant, order);
    const result = await this.messagingProvider.send({
      tenantId,
      toPhone: tenant.businessWhatsapp,
      body,
      direction: 'business',
      category: 'transactional',
      orderId: order.id,
      templateName: 'nuevo_pedido_heladeria',
    });

    const updated = await this.orderRepo.save(tenantId, {
      ...order,
      whatsappNotificationStatus: result.success ? 'sent' : 'failed',
      whatsappRetryCount: order.whatsappRetryCount + 1,
      updatedAt: new Date().toISOString(),
    });

    this.orderEvents.publish({
      type: 'order.updated',
      tenantId,
      order: updated,
      timestamp: updated.updatedAt,
    });

    return updated;
  }
}
