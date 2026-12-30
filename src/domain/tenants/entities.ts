import type { EntityId, ISODateString, MoneyArs, PlanId, TenantId, UserRole } from '../shared/types';

export type WhatsappMode = 'mock' | 'waLink' | 'cloudApi';

export interface OpeningHoursDay {
  /** 0 = Domingo ... 6 = Sábado */
  dayOfWeek: number;
  label: string;
  enabled: boolean;
  /** Formato HH:mm */
  openTime: string;
  /** Formato HH:mm (si es menor que openTime, cierra pasada la medianoche) */
  closeTime: string;
}

export interface DeliveryZone {
  id: EntityId;
  name: string;
  feeArs: MoneyArs;
  enabled: boolean;
}

export interface TenantBranding {
  primaryColor: string;
  logoUrl?: string;
  coverUrl?: string;
  tagline: string;
}

export interface Tenant {
  id: TenantId;
  slug: string;
  name: string;
  branding: TenantBranding;
  address: string;
  mapsUrl: string;
  phone: string;
  businessWhatsapp: string;
  whatsappMode: WhatsappMode;
  mercadoPagoConnected: boolean;
  mercadoPagoAccountLabel?: string;
  openingHours: OpeningHoursDay[];
  estimatedDelayMinutes: number;
  /** null = sigue horarios; true = forzar abierto; false = forzar cerrado */
  isOpenOverride: boolean | null;
  deliveryZones: DeliveryZone[];
  planId: PlanId;
  isDemo: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface TenantUser {
  id: EntityId;
  tenantId: TenantId;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
}

export interface AuthSession {
  user: TenantUser;
  mode: 'mock' | 'supabase';
}

export interface CustomerAuthSession {
  googleId: string;
  name: string;
  email: string;
  avatarInitials: string;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function isStoreOpen(tenant: Tenant, now: Date = new Date()): boolean {
  if (tenant.isOpenOverride !== null) {
    return tenant.isOpenOverride;
  }

  const day = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const todayConfig = tenant.openingHours.find((h) => h.dayOfWeek === day);
  if (todayConfig && todayConfig.enabled) {
    const openMin = parseMinutes(todayConfig.openTime);
    const closeMin = parseMinutes(todayConfig.closeTime);
    if (closeMin >= openMin) {
      if (currentMinutes >= openMin && currentMinutes <= closeMin) return true;
    } else {
      // Horario que cruza la medianoche (ej. 12:00 a 01:00)
      if (currentMinutes >= openMin) return true;
    }
  }

  // Verificar si el día anterior cruzó la medianoche hacia hoy
  const prevDay = (day + 6) % 7;
  const prevConfig = tenant.openingHours.find((h) => h.dayOfWeek === prevDay);
  if (prevConfig && prevConfig.enabled) {
    const openMin = parseMinutes(prevConfig.openTime);
    const closeMin = parseMinutes(prevConfig.closeTime);
    if (closeMin < openMin && currentMinutes <= closeMin) {
      return true;
    }
  }

  return false;
}
