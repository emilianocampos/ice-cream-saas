import type { MoneyArs, PlanId } from '../shared/types';

export type FeatureKey =
  | 'digital_menu'
  | 'whatsapp_wa_link'
  | 'whatsapp_cloud_api'
  | 'mercado_pago'
  | 'coupons'
  | 'loyalty_program'
  | 'crm_segments'
  | 'crm_automations'
  | 'advanced_analytics'
  | 'custom_branding'
  | 'ai_assistant'
  | 'qr_flyer';

export type LimitKey = 'maxFlavors' | 'maxMonthlyOrders' | 'maxUsers' | 'maxAutomationRules';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  /** Precio mensual marcador en ARS — editable antes del lanzamiento */
  monthlyPriceArs: MoneyArs;
  highlighted?: boolean;
  features: Record<FeatureKey, boolean>;
  limits: Record<LimitKey, number>; // -1 = ilimitado
  summaryBullets: string[];
}

export const PLANS_CONFIG: Record<PlanId, PlanDefinition> = {
  basico: {
    id: 'basico',
    name: 'Básico',
    tagline: 'Para empezar a recibir pedidos desde tu carta QR.',
    monthlyPriceArs: 29000,
    features: {
      digital_menu: true,
      whatsapp_wa_link: true,
      whatsapp_cloud_api: false,
      mercado_pago: true,
      coupons: false,
      loyalty_program: false,
      crm_segments: false,
      crm_automations: false,
      advanced_analytics: false,
      custom_branding: false,
      ai_assistant: false,
      qr_flyer: true,
    },
    limits: {
      maxFlavors: 24,
      maxMonthlyOrders: 200,
      maxUsers: 2,
      maxAutomationRules: 0,
    },
    summaryBullets: [
      'Carta digital con QR y hasta 24 gustos',
      'Pedidos para retirar o con envío (hasta 200 por mes)',
      'Cobro online con Mercado Pago o en efectivo',
      'El cliente te manda el pedido listo por WhatsApp',
      'Cartel con QR listo para imprimir',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tagline: 'Para heladerías que quieren fidelizar y vender más.',
    monthlyPriceArs: 59000,
    highlighted: true,
    features: {
      digital_menu: true,
      whatsapp_wa_link: true,
      whatsapp_cloud_api: true,
      mercado_pago: true,
      coupons: true,
      loyalty_program: true,
      crm_segments: true,
      crm_automations: true,
      advanced_analytics: true,
      custom_branding: true,
      ai_assistant: false,
      qr_flyer: true,
    },
    limits: {
      maxFlavors: 60,
      maxMonthlyOrders: 1500,
      maxUsers: 6,
      maxAutomationRules: 4,
    },
    summaryBullets: [
      'Todo lo del plan Básico, hasta 60 gustos y 1.500 pedidos por mes',
      'Tu marca en la carta: colores, logo y foto de portada',
      'Tarjeta de sellos y cupones de descuento',
      'Agenda de clientes y mensajes automáticos',
      'Envío automático por WhatsApp y reportes completos de ventas',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Premium',
    tagline: 'Operación sin límites con asistente IA integrado.',
    monthlyPriceArs: 99000,
    features: {
      digital_menu: true,
      whatsapp_wa_link: true,
      whatsapp_cloud_api: true,
      mercado_pago: true,
      coupons: true,
      loyalty_program: true,
      crm_segments: true,
      crm_automations: true,
      advanced_analytics: true,
      custom_branding: true,
      ai_assistant: true,
      qr_flyer: true,
    },
    limits: {
      maxFlavors: -1,
      maxMonthlyOrders: -1,
      maxUsers: -1,
      maxAutomationRules: -1,
    },
    summaryBullets: [
      'Todo lo del plan Pro, sin límite de gustos ni pedidos',
      'Asistente por chat para cambiar precios y stock en segundos',
      'Accesos ilimitados para todo tu equipo',
      'Acompañamiento prioritario para ponerlo en marcha',
    ],
  },
};

export const PLAN_ORDER: PlanId[] = ['basico', 'pro', 'premium'];
