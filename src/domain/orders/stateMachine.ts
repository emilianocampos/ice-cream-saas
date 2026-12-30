import { InvalidTransitionError } from '../shared/errors';
import type { Order, OrderStatus } from './entities';

export interface TransitionContext {
  /** Solo true cuando la confirmación viene del servidor/webhook de Mercado Pago (o simulación explícita) */
  paymentConfirmedByServer?: boolean;
}

const ALLOWED_NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  recibido: ['aceptado', 'cancelado'],
  aceptado: ['preparando', 'cancelado'],
  preparando: ['enviando', 'listo_para_retirar', 'cancelado'],
  enviando: ['entregado', 'cancelado'],
  listo_para_retirar: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
};

export function getAllowedNextStatuses(order: Order): OrderStatus[] {
  const base = ALLOWED_NEXT_STATUSES[order.status];
  return base.filter((next) => {
    if (next === 'enviando' && order.deliveryType !== 'delivery') return false;
    if (next === 'listo_para_retirar' && order.deliveryType !== 'pickup') return false;
    if (
      order.status === 'recibido' &&
      next === 'aceptado' &&
      order.paymentMethod === 'mercadopago' &&
      order.paymentStatus !== 'approved'
    ) {
      return false;
    }
    return true;
  });
}

export function assertValidOrderTransition(
  order: Order,
  nextStatus: OrderStatus,
  ctx: TransitionContext = {},
): void {
  if (order.status === nextStatus) {
    throw new InvalidTransitionError(`El pedido ya se encuentra en estado "${nextStatus}".`);
  }

  const allowed = ALLOWED_NEXT_STATUSES[order.status];
  if (!allowed.includes(nextStatus)) {
    throw new InvalidTransitionError(
      `Transición inválida: no se puede pasar de "${order.status}" a "${nextStatus}".`,
    );
  }

  if (nextStatus === 'enviando' && order.deliveryType !== 'delivery') {
    throw new InvalidTransitionError(
      'Un pedido con retiro en el local no puede pasar al estado "Enviando".',
    );
  }

  if (nextStatus === 'listo_para_retirar' && order.deliveryType !== 'pickup') {
    throw new InvalidTransitionError(
      'Un pedido con delivery no puede pasar al estado "Listo para retirar".',
    );
  }

  if (
    order.status === 'recibido' &&
    nextStatus === 'aceptado' &&
    order.paymentMethod === 'mercadopago' &&
    order.paymentStatus !== 'approved' &&
    !ctx.paymentConfirmedByServer
  ) {
    throw new InvalidTransitionError(
      'Un pedido con Mercado Pago pasa a "Aceptado" únicamente cuando Mercado Pago confirma el cobro.',
    );
  }
}
