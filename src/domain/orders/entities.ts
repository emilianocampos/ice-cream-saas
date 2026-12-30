import type { EntityId, ISODateString, MoneyArs, TenantId } from '../shared/types';

export type DeliveryType = 'delivery' | 'pickup';
export type PaymentMethod = 'mercadopago' | 'efectivo';
export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'refunded';

export type OrderStatus =
  | 'recibido'
  | 'aceptado'
  | 'preparando'
  | 'enviando'
  | 'listo_para_retirar'
  | 'entregado'
  | 'cancelado';

export type WhatsappDispatchStatus = 'pending' | 'sent' | 'failed';

export interface OrderItem {
  formatId: EntityId;
  formatName: string;
  quantity: number;
  unitPriceArs: MoneyArs;
  unitCostArs?: MoneyArs;
  flavorIds: EntityId[];
  flavorNames: string[];
}

export interface OrderExtraItem {
  extraId: EntityId;
  extraName: string;
  quantity: number;
  unitPriceArs: MoneyArs;
  unitCostArs?: MoneyArs;
}

export interface OrderStatusEntry {
  status: OrderStatus;
  at: ISODateString;
  note?: string;
}

export interface Order {
  id: EntityId;
  tenantId: TenantId;
  orderNumber: string;
  customerId?: EntityId;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  items: OrderItem[];
  extras: OrderExtraItem[];
  deliveryType: DeliveryType;
  deliveryAddress?: string;
  deliveryZoneId?: EntityId;
  deliveryZoneName?: string;
  deliveryFeeArs: MoneyArs;
  couponCode?: string;
  discountArs: MoneyArs;
  subtotalArs: MoneyArs;
  totalArs: MoneyArs;
  totalCostArs?: MoneyArs;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  status: OrderStatus;
  notes?: string;
  whatsappNotificationStatus: WhatsappDispatchStatus;
  whatsappRetryCount: number;
  stampAwarded: boolean;
  statusHistory: OrderStatusEntry[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  recibido: 'Recibido',
  aceptado: 'Aceptado',
  preparando: 'Preparando',
  enviando: 'Enviando',
  listo_para_retirar: 'Listo para retirar',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Pendiente',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  refunded: 'Reembolsado',
};
