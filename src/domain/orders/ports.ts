import type { EntityId, TenantId } from '../shared/types';
import type { Order, PaymentStatus } from './entities';

export interface OrderRepository {
  listByTenant(tenantId: TenantId): Promise<Order[]>;
  findById(tenantId: TenantId, orderId: EntityId): Promise<Order | null>;
  findByNumber(tenantId: TenantId, orderNumber: string): Promise<Order | null>;
  listByCustomer(tenantId: TenantId, customerId: EntityId): Promise<Order[]>;
  save(tenantId: TenantId, order: Order): Promise<Order>;
}

export interface PaymentCheckoutSession {
  provider: 'mock' | 'mercadopago';
  checkoutId: string;
  initPointUrl?: string;
  orderId: EntityId;
  amountArs: number;
}

export interface PaymentVerificationResult {
  orderId: EntityId;
  status: PaymentStatus;
  reference: string;
}

export interface PaymentProvider {
  readonly name: 'mock' | 'mercadopago';
  createCheckout(order: Order): Promise<PaymentCheckoutSession>;
  verifyWebhookPayment(
    tenantId: TenantId,
    payload: { orderId: EntityId; outcome?: 'approved' | 'rejected'; externalReference?: string },
  ): Promise<PaymentVerificationResult>;
}

export type OrderEventType = 'order.created' | 'order.updated' | 'order.payment_updated';

export interface OrderEventPayload {
  type: OrderEventType;
  tenantId: TenantId;
  order: Order;
  timestamp: string;
}

export type OrderEventListener = (event: OrderEventPayload) => void;

export interface OrderEvents {
  publish(event: OrderEventPayload): void;
  subscribe(tenantId: TenantId, listener: OrderEventListener): () => void;
}
