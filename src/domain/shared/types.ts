export type TenantId = string;
export type EntityId = string;
export type ISODateString = string;
export type MoneyArs = number;

export type UserRole = 'superadmin' | 'dueno' | 'heladero';
export type PlanId = 'basico' | 'pro' | 'premium';
export type DataSourceMode = 'mock' | 'supabase';

export function formatArs(amount: MoneyArs): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}
