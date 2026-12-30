import { z } from 'zod';
import type { FlavorCategory } from '@/domain/catalog/entities';
import type { FlavorCategoryRepository, FlavorRepository } from '@/domain/catalog/ports';
import { ForbiddenError, NotFoundError, ValidationError } from '@/domain/shared/errors';
import { generateId, type EntityId, type TenantId, type UserRole } from '@/domain/shared/types';

export const upsertCategorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, 'El nombre de la categoría debe tener al menos 2 caracteres.').max(60),
  sortOrder: z.number().int().min(0).optional(),
  visible: z.boolean().optional(),
  inStock: z.boolean().optional(),
});

export type UpsertCategoryInput = z.infer<typeof upsertCategorySchema>;

export interface DeleteCategoryInput {
  categoryId: EntityId;
  reassignToCategoryId?: EntityId;
  confirmDeleteFlavors?: boolean;
}

export class ManageCategoriesUseCase {
  constructor(
    private readonly categoryRepo: FlavorCategoryRepository,
    private readonly flavorRepo: FlavorRepository,
  ) {}

  async upsert(tenantId: TenantId, role: UserRole, rawInput: UpsertCategoryInput): Promise<FlavorCategory> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede administrar categorías.');
    }
    const parsed = upsertCategorySchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'Datos de categoría inválidos.');
    }

    const existing = parsed.data.id
      ? await this.categoryRepo.findById(tenantId, parsed.data.id)
      : null;
    const all = await this.categoryRepo.listByTenant(tenantId);

    const category: FlavorCategory = {
      id: existing?.id ?? generateId('cat'),
      tenantId,
      name: parsed.data.name,
      sortOrder: parsed.data.sortOrder ?? existing?.sortOrder ?? all.length + 1,
      visible: parsed.data.visible ?? existing?.visible ?? true,
      inStock: parsed.data.inStock ?? existing?.inStock ?? true,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };

    return this.categoryRepo.save(tenantId, category);
  }

  async toggleCategoryStock(tenantId: TenantId, categoryId: EntityId, inStock: boolean): Promise<FlavorCategory> {
    const existing = await this.categoryRepo.findById(tenantId, categoryId);
    if (!existing) throw new NotFoundError('Categoría no encontrada.');
    return this.categoryRepo.save(tenantId, { ...existing, inStock });
  }

  async delete(tenantId: TenantId, role: UserRole, input: DeleteCategoryInput): Promise<void> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede eliminar categorías.');
    }
    const existing = await this.categoryRepo.findById(tenantId, input.categoryId);
    if (!existing) throw new NotFoundError('Categoría no encontrada.');

    const flavors = (await this.flavorRepo.listByTenant(tenantId)).filter(
      (f) => f.categoryId === input.categoryId,
    );

    if (flavors.length > 0) {
      if (input.reassignToCategoryId) {
        const target = await this.categoryRepo.findById(tenantId, input.reassignToCategoryId);
        if (!target || target.id === input.categoryId) {
          throw new ValidationError('La categoría de destino no es válida.');
        }
        const moved = flavors.map((f) => ({ ...f, categoryId: target.id }));
        await this.flavorRepo.saveMany(tenantId, moved);
      } else if (input.confirmDeleteFlavors) {
        for (const f of flavors) {
          await this.flavorRepo.delete(tenantId, f.id);
        }
      } else {
        throw new ValidationError(
          `La categoría "${existing.name}" tiene ${flavors.length} gustos. Movelos a otra categoría o confirmá su eliminación.`,
        );
      }
    }

    await this.categoryRepo.delete(tenantId, input.categoryId);
  }
}
