import { z } from 'zod';
import type { Flavor } from '@/domain/catalog/entities';
import type { FlavorCategoryRepository, FlavorRepository } from '@/domain/catalog/ports';
import { assertWithinLimit } from '@/domain/plans/service';
import { ForbiddenError, NotFoundError, ValidationError } from '@/domain/shared/errors';
import { generateId, type EntityId, type TenantId, type UserRole } from '@/domain/shared/types';
import type { TenantRepository } from '@/domain/tenants/ports';

export const upsertFlavorSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1, 'Elegí una categoría.'),
  name: z.string().trim().min(2, 'El nombre del gusto es obligatorio.').max(80),
  description: z.string().trim().max(200).default(''),
  inStock: z.boolean().default(true),
  sortOrder: z.number().int().min(0).optional(),
  imageUrl: z.string().optional(),
});

export type UpsertFlavorInput = z.infer<typeof upsertFlavorSchema>;

export class ManageFlavorsUseCase {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly categoryRepo: FlavorCategoryRepository,
    private readonly flavorRepo: FlavorRepository,
  ) {}

  async upsert(tenantId: TenantId, role: UserRole, rawInput: UpsertFlavorInput): Promise<Flavor> {
    if (role !== 'dueno' && role !== 'superadmin' && role !== 'heladero') {
      throw new ForbiddenError('Sin permisos para editar gustos.');
    }
    const parsed = upsertFlavorSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'Datos de gusto inválidos.');
    }

    const category = await this.categoryRepo.findById(tenantId, parsed.data.categoryId);
    if (!category) throw new NotFoundError('La categoría elegida no existe.');

    const existing = parsed.data.id ? await this.flavorRepo.findById(tenantId, parsed.data.id) : null;
    const all = await this.flavorRepo.listByTenant(tenantId);

    if (!existing) {
      const tenant = await this.tenantRepo.findById(tenantId);
      if (tenant) {
        assertWithinLimit(tenant, 'maxFlavors', all.length, 'gustos');
      }
    }

    const flavor: Flavor = {
      id: existing?.id ?? generateId('flv'),
      tenantId,
      categoryId: parsed.data.categoryId,
      name: parsed.data.name,
      description: parsed.data.description,
      inStock: parsed.data.inStock,
      sortOrder: parsed.data.sortOrder ?? existing?.sortOrder ?? all.length + 1,
      imageUrl: parsed.data.imageUrl ?? existing?.imageUrl,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };

    return this.flavorRepo.save(tenantId, flavor);
  }

  async setStock(tenantId: TenantId, flavorId: EntityId, inStock: boolean): Promise<Flavor> {
    const existing = await this.flavorRepo.findById(tenantId, flavorId);
    if (!existing) throw new NotFoundError('Gusto no encontrado.');
    return this.flavorRepo.save(tenantId, { ...existing, inStock });
  }

  async delete(tenantId: TenantId, role: UserRole, flavorId: EntityId): Promise<void> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede eliminar gustos.');
    }
    const existing = await this.flavorRepo.findById(tenantId, flavorId);
    if (!existing) throw new NotFoundError('Gusto no encontrado.');
    await this.flavorRepo.delete(tenantId, flavorId);
  }
}
