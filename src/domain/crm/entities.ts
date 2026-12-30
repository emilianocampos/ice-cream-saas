import type { EntityId, ISODateString, MoneyArs, TenantId } from '../shared/types';
import type { WhatsappMode } from '../tenants/entities';

export type CustomerSegment = 'nuevo' | 'frecuente' | 'vip' | 'dormido';

export interface Customer {
  id: EntityId;
  tenantId: TenantId;
  googleId?: string;
  name: string;
  email?: string;
  phone: string;
  favoriteFlavorIds: EntityId[];
  totalSpentArs: MoneyArs;
  ordersCount: number;
  lastOrderAt?: ISODateString;
  segment: CustomerSegment;
  /** Consentimiento explícito para mensajes promocionales */
  promoOptIn: boolean;
  optedOutAt?: ISODateString;
  createdAt: ISODateString;
}

export type CrmAutomationTrigger =
  | 'bienvenida'
  | 'falta_un_sello'
  | 'cliente_dormido'
  | 'encuesta_post_entrega';

export interface CrmAutomationRule {
  id: EntityId;
  tenantId: TenantId;
  trigger: CrmAutomationTrigger;
  name: string;
  enabled: boolean;
  messageTemplate: string;
  dormantDays?: number;
}

export interface MessageLog {
  id: EntityId;
  tenantId: TenantId;
  customerId?: EntityId;
  orderId?: EntityId;
  direction: 'customer' | 'business';
  channel: WhatsappMode;
  category: 'transactional' | 'promotional';
  recipientPhone: string;
  body: string;
  templateName?: string;
  waLinkUrl?: string;
  status: 'queued' | 'sent' | 'failed';
  retryCount: number;
  createdAt: ISODateString;
}

export const CUSTOMER_SEGMENT_LABELS: Record<CustomerSegment, string> = {
  nuevo: 'Nuevo',
  frecuente: 'Frecuente',
  vip: 'VIP',
  dormido: 'Dormido',
};
