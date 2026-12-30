import type { MessageLog } from '@/domain/crm/entities';
import type {
  MessageLogRepository,
  MessagingProvider,
  SendMessageInput,
  SendMessageResult,
} from '@/domain/crm/ports';
import { generateId } from '@/domain/shared/types';
import type { WhatsappMode } from '@/domain/tenants/entities';

export function buildWhatsappMeUrl(phone: string, body: string): string {
  const cleanPhone = phone.replace(/\D/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(body)}`;
}

/**
 * Implementación mock: registra todos los mensajes en el panel y nunca envía de verdad.
 */
export class MockMessagingProvider implements MessagingProvider {
  readonly mode: WhatsappMode = 'mock';

  constructor(private readonly logRepo: MessageLogRepository) {}

  buildWaLink(phone: string, body: string): string {
    return buildWhatsappMeUrl(phone, body);
  }

  async send(input: SendMessageInput): Promise<SendMessageResult> {
    const failed = Boolean(input.simulateFailure);
    const log: MessageLog = await this.logRepo.save(input.tenantId, {
      id: generateId('msg'),
      tenantId: input.tenantId,
      customerId: input.customerId,
      orderId: input.orderId,
      direction: input.direction,
      channel: 'mock',
      category: input.category,
      recipientPhone: input.toPhone,
      body: input.body,
      templateName: input.templateName,
      waLinkUrl: this.buildWaLink(input.toPhone, input.body),
      status: failed ? 'failed' : 'sent',
      retryCount: failed ? 1 : 0,
      createdAt: new Date().toISOString(),
    });

    return {
      success: !failed,
      channel: 'mock',
      waLinkUrl: log.waLinkUrl,
      log,
      error: failed ? 'Error simulado de envío a WhatsApp.' : undefined,
    };
  }
}

/**
 * Implementación waLink: sin costo de API; genera el enlace wa.me listo para abrir.
 */
export class WaLinkMessagingProvider implements MessagingProvider {
  readonly mode: WhatsappMode = 'waLink';

  constructor(private readonly logRepo: MessageLogRepository) {}

  buildWaLink(phone: string, body: string): string {
    return buildWhatsappMeUrl(phone, body);
  }

  async send(input: SendMessageInput): Promise<SendMessageResult> {
    const waLinkUrl = this.buildWaLink(input.toPhone, input.body);
    const log: MessageLog = await this.logRepo.save(input.tenantId, {
      id: generateId('msg'),
      tenantId: input.tenantId,
      customerId: input.customerId,
      orderId: input.orderId,
      direction: input.direction,
      channel: 'waLink',
      category: input.category,
      recipientPhone: input.toPhone,
      body: input.body,
      waLinkUrl,
      status: 'sent',
      retryCount: 0,
      createdAt: new Date().toISOString(),
    });

    return { success: true, channel: 'waLink', waLinkUrl, log };
  }
}

/**
 * Implementación preparada para la API oficial de WhatsApp Business (solo desde servidor).
 * Requiere WHATSAPP_CLOUD_API_TOKEN y WHATSAPP_PHONE_NUMBER_ID (número emisor distinto al del negocio).
 */
export class CloudApiMessagingProvider implements MessagingProvider {
  readonly mode: WhatsappMode = 'cloudApi';

  constructor(private readonly logRepo: MessageLogRepository) {}

  buildWaLink(phone: string, body: string): string {
    return buildWhatsappMeUrl(phone, body);
  }

  async send(input: SendMessageInput): Promise<SendMessageResult> {
    const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const nowIso = new Date().toISOString();

    if (!token || !phoneNumberId || typeof window !== 'undefined') {
      const log: MessageLog = await this.logRepo.save(input.tenantId, {
        id: generateId('msg'),
        tenantId: input.tenantId,
        customerId: input.customerId,
        orderId: input.orderId,
        direction: input.direction,
        channel: 'cloudApi',
        category: input.category,
        recipientPhone: input.toPhone,
        body: input.body,
        templateName: input.templateName,
        status: 'failed',
        retryCount: 1,
        createdAt: nowIso,
      });
      return {
        success: false,
        channel: 'cloudApi',
        log,
        error: 'WhatsApp Cloud API solo se ejecuta en el servidor con credenciales configuradas.',
      };
    }

    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: input.toPhone.replace(/\D/g, ''),
            type: input.templateName ? 'template' : 'text',
            ...(input.templateName
              ? {
                  template: {
                    name: input.templateName,
                    language: { code: 'es_AR' },
                  },
                }
              : { text: { body: input.body } }),
          }),
        },
      );

      const ok = response.ok;
      const log = await this.logRepo.save(input.tenantId, {
        id: generateId('msg'),
        tenantId: input.tenantId,
        customerId: input.customerId,
        orderId: input.orderId,
        direction: input.direction,
        channel: 'cloudApi',
        category: input.category,
        recipientPhone: input.toPhone,
        body: input.body,
        templateName: input.templateName,
        status: ok ? 'sent' : 'failed',
        retryCount: ok ? 0 : 1,
        createdAt: nowIso,
      });

      return {
        success: ok,
        channel: 'cloudApi',
        log,
        error: ok ? undefined : `WhatsApp Cloud API devolvió HTTP ${response.status}`,
      };
    } catch (err) {
      const log = await this.logRepo.save(input.tenantId, {
        id: generateId('msg'),
        tenantId: input.tenantId,
        customerId: input.customerId,
        orderId: input.orderId,
        direction: input.direction,
        channel: 'cloudApi',
        category: input.category,
        recipientPhone: input.toPhone,
        body: input.body,
        templateName: input.templateName,
        status: 'failed',
        retryCount: 1,
        createdAt: nowIso,
      });
      return {
        success: false,
        channel: 'cloudApi',
        log,
        error: err instanceof Error ? err.message : 'Error de red con WhatsApp Cloud API',
      };
    }
  }
}
