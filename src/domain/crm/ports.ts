import type { EntityId, TenantId } from '../shared/types';
import type { WhatsappMode } from '../tenants/entities';
import type { CrmAutomationRule, Customer, MessageLog } from './entities';

export interface CustomerRepository {
  listByTenant(tenantId: TenantId): Promise<Customer[]>;
  findById(tenantId: TenantId, customerId: EntityId): Promise<Customer | null>;
  findByPhone(tenantId: TenantId, phone: string): Promise<Customer | null>;
  findByGoogleId(tenantId: TenantId, googleId: string): Promise<Customer | null>;
  save(tenantId: TenantId, customer: Customer): Promise<Customer>;
  listAutomationRules(tenantId: TenantId): Promise<CrmAutomationRule[]>;
  saveAutomationRule(tenantId: TenantId, rule: CrmAutomationRule): Promise<CrmAutomationRule>;
}

export interface MessageLogRepository {
  listByTenant(tenantId: TenantId): Promise<MessageLog[]>;
  save(tenantId: TenantId, log: MessageLog): Promise<MessageLog>;
}

export interface SendMessageInput {
  tenantId: TenantId;
  toPhone: string;
  body: string;
  direction: 'customer' | 'business';
  category: 'transactional' | 'promotional';
  customerId?: EntityId;
  orderId?: EntityId;
  templateName?: string;
  templateParams?: string[];
  simulateFailure?: boolean;
}

export interface SendMessageResult {
  success: boolean;
  channel: WhatsappMode;
  waLinkUrl?: string;
  log: MessageLog;
  error?: string;
}

export interface MessagingProvider {
  readonly mode: WhatsappMode;
  send(input: SendMessageInput): Promise<SendMessageResult>;
  buildWaLink(phone: string, body: string): string;
}
