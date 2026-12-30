import type { Order } from '@/domain/orders/entities';
import type {
  PaymentCheckoutSession,
  PaymentProvider,
  PaymentVerificationResult,
} from '@/domain/orders/ports';
import { generateId, type EntityId, type TenantId } from '@/domain/shared/types';

/**
 * Simula Mercado Pago Checkout Pro sin cobrar de verdad.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock' as const;

  async createCheckout(order: Order): Promise<PaymentCheckoutSession> {
    return {
      provider: 'mock',
      checkoutId: generateId('mp_demo'),
      orderId: order.id,
      amountArs: order.totalArs,
    };
  }

  async verifyWebhookPayment(
    _tenantId: TenantId,
    payload: { orderId: EntityId; outcome?: 'approved' | 'rejected'; externalReference?: string },
  ): Promise<PaymentVerificationResult> {
    const status = payload.outcome === 'rejected' ? 'rejected' : 'approved';
    return {
      orderId: payload.orderId,
      status,
      reference: payload.externalReference ?? `MP-DEMO-${Date.now().toString().slice(-6)}`,
    };
  }
}

/**
 * Preparado para Mercado Pago Checkout Pro (cada heladería conecta su propia cuenta OAuth).
 * El token nunca llega al navegador; la confirmación ocurre solo vía webhook en el servidor.
 */
export class MercadoPagoProvider implements PaymentProvider {
  readonly name = 'mercadopago' as const;

  async createCheckout(_order: Order): Promise<PaymentCheckoutSession> {
    throw new Error(
      'MercadoPagoProvider requiere ejecución en el servidor con MERCADOPAGO_ACCESS_TOKEN del tenant.',
    );
  }

  async verifyWebhookPayment(
    _tenantId: TenantId,
    _payload: { orderId: EntityId; outcome?: 'approved' | 'rejected'; externalReference?: string },
  ): Promise<PaymentVerificationResult> {
    throw new Error(
      'La verificación real de Mercado Pago se realiza en /api/webhooks/mercadopago consultando la API de MP.',
    );
  }
}
