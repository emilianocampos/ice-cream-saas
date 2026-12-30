import { z } from 'zod';
import type { Coupon, Extra, ProductFormat } from '@/domain/catalog/entities';
import type { CouponRepository, ExtraRepository, ProductFormatRepository } from '@/domain/catalog/ports';
import { assertCan } from '@/domain/plans/service';
import { ForbiddenError, NotFoundError, ValidationError } from '@/domain/shared/errors';
import { generateId, type EntityId, type TenantId, type UserRole } from '@/domain/shared/types';
import type { TenantRepository } from '@/domain/tenants/ports';

export const upsertFormatSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).default(''),
  priceArs: z.number().min(0, 'El precio no puede ser negativo.'),
  costArs: z.number().min(0).optional(),
  maxFlavors: z.number().int().min(1).max(10),
  imageUrl: z.string().optional(),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).optional(),
});

export const upsertExtraSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(200).default(''),
  priceArs: z.number().min(0),
  costArs: z.number().min(0).optional(),
  inStock: z.boolean().default(true),
  imageUrl: z.string().optional(),
});

export const upsertCouponSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(3).max(24).transform((v) => v.toUpperCase()),
  type: z.enum(['percent', 'fixed']),
  value: z.number().positive(),
  minOrderArs: z.number().min(0).default(0),
  maxUses: z.number().int().positive().optional(),
  active: z.boolean().default(true),
  expiresAt: z.string().optional(),
});

export class ManageFormatsAndExtrasUseCase {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly formatRepo: ProductFormatRepository,
    private readonly extraRepo: ExtraRepository,
    private readonly couponRepo: CouponRepository,
  ) {}

  async upsertFormat(
    tenantId: TenantId,
    role: UserRole,
    rawInput: z.input<typeof upsertFormatSchema>,
  ): Promise<ProductFormat> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede modificar formatos y precios.');
    }
    const parsed = upsertFormatSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'Formato inválido.');
    }

    const existing = parsed.data.id ? await this.formatRepo.findById(tenantId, parsed.data.id) : null;
    const all = await this.formatRepo.listByTenant(tenantId);

    const format: ProductFormat = {
      id: existing?.id ?? generateId('fmt'),
      tenantId,
      name: parsed.data.name,
      description: parsed.data.description,
      priceArs: Math.round(parsed.data.priceArs),
      costArs: parsed.data.costArs !== undefined ? Math.round(parsed.data.costArs) : existing?.costArs,
      maxFlavors: parsed.data.maxFlavors,
      imageUrl: parsed.data.imageUrl ?? existing?.imageUrl,
      active: parsed.data.active,
      sortOrder: parsed.data.sortOrder ?? existing?.sortOrder ?? all.length + 1,
    };

    return this.formatRepo.save(tenantId, format);
  }

  async updateFormatPrice(
    tenantId: TenantId,
    role: UserRole,
    formatId: EntityId,
    newPriceArs: number,
  ): Promise<ProductFormat> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede cambiar precios.');
    }
    if (!Number.isFinite(newPriceArs) || newPriceArs < 0) {
      throw new ValidationError('El precio debe ser un número válido mayor o igual a 0.');
    }
    const existing = await this.formatRepo.findById(tenantId, formatId);
    if (!existing) throw new NotFoundError('Formato no encontrado.');
    return this.formatRepo.save(tenantId, { ...existing, priceArs: Math.round(newPriceArs) });
  }

  async upsertExtra(
    tenantId: TenantId,
    role: UserRole,
    rawInput: z.input<typeof upsertExtraSchema>,
  ): Promise<Extra> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede administrar extras.');
    }
    const parsed = upsertExtraSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'Extra inválido.');
    }
    const existing = parsed.data.id ? await this.extraRepo.findById(tenantId, parsed.data.id) : null;
    const extra: Extra = {
      id: existing?.id ?? generateId('ext'),
      tenantId,
      name: parsed.data.name,
      description: parsed.data.description,
      priceArs: Math.round(parsed.data.priceArs),
      costArs: parsed.data.costArs !== undefined ? Math.round(parsed.data.costArs) : existing?.costArs,
      inStock: parsed.data.inStock,
      imageUrl: parsed.data.imageUrl ?? existing?.imageUrl,
    };
    return this.extraRepo.save(tenantId, extra);
  }

  async upsertCoupon(
    tenantId: TenantId,
    role: UserRole,
    rawInput: z.input<typeof upsertCouponSchema>,
  ): Promise<Coupon> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede administrar cupones.');
    }
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    assertCan(tenant, 'coupons', 'Cupones de descuento');

    const parsed = upsertCouponSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'Cupón inválido.');
    }

    const existing = await this.couponRepo.findByCode(tenantId, parsed.data.code);
    const coupon: Coupon = {
      id: parsed.data.id ?? existing?.id ?? generateId('cpn'),
      tenantId,
      code: parsed.data.code,
      type: parsed.data.type,
      value: parsed.data.value,
      minOrderArs: Math.round(parsed.data.minOrderArs),
      maxUses: parsed.data.maxUses,
      usedCount: existing?.usedCount ?? 0,
      active: parsed.data.active,
      expiresAt: parsed.data.expiresAt,
    };
    return this.couponRepo.save(tenantId, coupon);
  }
}
