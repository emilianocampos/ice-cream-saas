import { assertCan } from '@/domain/plans/service';
import { ForbiddenError, NotFoundError } from '@/domain/shared/errors';
import type { PlanId, TenantId, UserRole } from '@/domain/shared/types';
import type { DeliveryZone, OpeningHoursDay, Tenant, TenantBranding, WhatsappMode } from '@/domain/tenants/entities';
import type { TenantRepository } from '@/domain/tenants/ports';

export class TenantUseCases {
  constructor(private readonly tenantRepo: TenantRepository) {}

  async updateBranding(
    tenantId: TenantId,
    role: UserRole,
    patch: { name?: string; branding: Partial<TenantBranding> },
  ): Promise<Tenant> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede personalizar la marca.');
    }
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    assertCan(tenant, 'custom_branding', 'Personalización de marca');

    return this.tenantRepo.save({
      ...tenant,
      name: patch.name?.trim() || tenant.name,
      branding: {
        ...tenant.branding,
        ...patch.branding,
      },
      updatedAt: new Date().toISOString(),
    });
  }

  async updateSettings(
    tenantId: TenantId,
    role: UserRole,
    patch: Partial<{
      address: string;
      mapsUrl: string;
      phone: string;
      businessWhatsapp: string;
      whatsappMode: WhatsappMode;
      mercadoPagoConnected: boolean;
      mercadoPagoAccountLabel: string;
      estimatedDelayMinutes: number;
      openingHours: OpeningHoursDay[];
      deliveryZones: DeliveryZone[];
    }>,
  ): Promise<Tenant> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede editar la configuración del local.');
    }
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');

    if (patch.whatsappMode === 'cloudApi') {
      assertCan(tenant, 'whatsapp_cloud_api', 'Envío automático por WhatsApp');
    }

    return this.tenantRepo.save({
      ...tenant,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  }

  async toggleStoreOpen(tenantId: TenantId, isOpenOverride: boolean | null): Promise<Tenant> {
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    return this.tenantRepo.save({
      ...tenant,
      isOpenOverride,
      updatedAt: new Date().toISOString(),
    });
  }

  async changePlan(tenantId: TenantId, planId: PlanId): Promise<Tenant> {
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    return this.tenantRepo.save({
      ...tenant,
      planId,
      updatedAt: new Date().toISOString(),
    });
  }
}
