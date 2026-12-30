import { z } from 'zod';
import type { AssistantActionLog, AssistantUndoSnapshot } from '@/domain/assistant/entities';
import type { AiAssistantProvider, AssistantLogRepository } from '@/domain/assistant/ports';
import type { Flavor } from '@/domain/catalog/entities';
import type { FlavorRepository, ProductFormatRepository } from '@/domain/catalog/ports';
import { assertCan } from '@/domain/plans/service';
import { ForbiddenError, NotFoundError, ValidationError } from '@/domain/shared/errors';
import { formatArs, generateId, type EntityId, type TenantId, type UserRole } from '@/domain/shared/types';
import type { TenantRepository } from '@/domain/tenants/ports';
import type { ManageFlavorsUseCase } from '../catalog/manageFlavors';
import type { ManageFormatsAndExtrasUseCase } from '../catalog/manageFormatsAndExtras';

const updatePriceArgsSchema = z.object({
  formatId: z.string().min(1),
  priceArs: z.number().min(0),
});

const setFlavorsStockArgsSchema = z.object({
  flavorIds: z.array(z.string().min(1)).min(1),
  inStock: z.boolean(),
});

const deleteFlavorsArgsSchema = z.object({
  flavorIds: z.array(z.string().min(1)).min(1),
});

export interface AssistantExecutionResult {
  log: AssistantActionLog;
  reply: string;
  needsConfirmation: boolean;
}

export class AssistantUseCases {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly formatRepo: ProductFormatRepository,
    private readonly flavorRepo: FlavorRepository,
    private readonly aiProvider: AiAssistantProvider,
    private readonly logRepo: AssistantLogRepository,
    private readonly manageFlavors: ManageFlavorsUseCase,
    private readonly manageFormats: ManageFormatsAndExtrasUseCase,
  ) {}

  async handlePrompt(
    tenantId: TenantId,
    userId: EntityId,
    role: UserRole,
    prompt: string,
  ): Promise<AssistantExecutionResult> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede usar el asistente por chat.');
    }
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    assertCan(tenant, 'ai_assistant', 'Asistente por chat');

    const [formats, flavors] = await Promise.all([
      this.formatRepo.listByTenant(tenantId),
      this.flavorRepo.listByTenant(tenantId),
    ]);

    const plan = await this.aiProvider.planAction(prompt, { formats, flavors });
    const nowIso = new Date().toISOString();

    if (plan.tool === 'clarify') {
      const log = await this.logRepo.save(tenantId, {
        id: generateId('ailog'),
        tenantId,
        userId,
        userRole: role,
        prompt,
        toolName: 'clarify',
        toolArgs: plan.args,
        summary: plan.message,
        requiresConfirmation: false,
        confirmed: false,
        executed: false,
        undone: false,
        createdAt: nowIso,
      });
      return { log, reply: plan.message, needsConfirmation: false };
    }

    if (plan.requiresConfirmation) {
      const pendingLog = await this.logRepo.save(tenantId, {
        id: generateId('ailog'),
        tenantId,
        userId,
        userRole: role,
        prompt,
        toolName: plan.tool,
        toolArgs: plan.args,
        summary: plan.message,
        requiresConfirmation: true,
        confirmed: false,
        executed: false,
        undone: false,
        createdAt: nowIso,
      });
      return { log: pendingLog, reply: plan.message, needsConfirmation: true };
    }

    const executed = await this.executeTool(tenantId, role, plan.tool, plan.args);
    const log = await this.logRepo.save(tenantId, {
      id: generateId('ailog'),
      tenantId,
      userId,
      userRole: role,
      prompt,
      toolName: plan.tool,
      toolArgs: plan.args,
      summary: executed.reply,
      requiresConfirmation: false,
      confirmed: true,
      executed: true,
      undoSnapshot: executed.undoSnapshot,
      undone: false,
      createdAt: nowIso,
    });

    return { log, reply: executed.reply, needsConfirmation: false };
  }

  async confirmPendingAction(
    tenantId: TenantId,
    role: UserRole,
    logId: EntityId,
  ): Promise<AssistantExecutionResult> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Sin permisos para confirmar acciones del asistente.');
    }
    const existing = await this.logRepo.findById(tenantId, logId);
    if (!existing) throw new NotFoundError('Acción del asistente no encontrada.');
    if (existing.executed) {
      throw new ValidationError('Esta acción ya fue ejecutada.');
    }

    const executed = await this.executeTool(tenantId, role, existing.toolName, existing.toolArgs);
    const updated = await this.logRepo.save(tenantId, {
      ...existing,
      confirmed: true,
      executed: true,
      summary: executed.reply,
      undoSnapshot: executed.undoSnapshot,
    });

    return { log: updated, reply: executed.reply, needsConfirmation: false };
  }

  async undoAction(tenantId: TenantId, role: UserRole, logId: EntityId): Promise<AssistantActionLog> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Sin permisos para deshacer acciones del asistente.');
    }
    const existing = await this.logRepo.findById(tenantId, logId);
    if (!existing) throw new NotFoundError('Acción no encontrada.');
    if (!existing.executed || !existing.undoSnapshot) {
      throw new ValidationError('Esta acción no se puede deshacer.');
    }
    if (existing.undone) {
      throw new ValidationError('Esta acción ya fue deshecha.');
    }

    const snap = existing.undoSnapshot;
    if (snap.type === 'format_price') {
      const data = snap.payload as { formatId: string; previousPriceArs: number };
      await this.manageFormats.updateFormatPrice(tenantId, role, data.formatId, data.previousPriceArs);
    } else if (snap.type === 'flavors_stock') {
      const items = snap.payload as Array<{ flavorId: string; previousInStock: boolean }>;
      for (const item of items) {
        await this.manageFlavors.setStock(tenantId, item.flavorId, item.previousInStock);
      }
    } else if (snap.type === 'flavors_deleted') {
      const deletedFlavors = snap.payload as Flavor[];
      await this.flavorRepo.saveMany(tenantId, deletedFlavors);
    }

    return this.logRepo.save(tenantId, { ...existing, undone: true });
  }

  private async executeTool(
    tenantId: TenantId,
    role: UserRole,
    toolName: AssistantActionLog['toolName'],
    rawArgs: Record<string, unknown>,
  ): Promise<{ reply: string; undoSnapshot?: AssistantUndoSnapshot }> {
    if (toolName === 'list_prices') {
      const formats = await this.formatRepo.listByTenant(tenantId);
      const list = formats
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((f) => `• ${f.name}: ${formatArs(f.priceArs)} (hasta ${f.maxFlavors} gustos)`)
        .join('\n');
      return { reply: `Precios vigentes:\n${list}` };
    }

    if (toolName === 'update_format_price') {
      const parsed = updatePriceArgsSchema.safeParse(rawArgs);
      if (!parsed.success) throw new ValidationError('Parámetros inválidos para cambiar precio.');
      const before = await this.formatRepo.findById(tenantId, parsed.data.formatId);
      if (!before) throw new NotFoundError('Formato no encontrado.');

      const updated = await this.manageFormats.updateFormatPrice(
        tenantId,
        role,
        parsed.data.formatId,
        parsed.data.priceArs,
      );

      return {
        reply: `Precio de "${updated.name}" actualizado de ${formatArs(before.priceArs)} a ${formatArs(updated.priceArs)}.`,
        undoSnapshot: {
          type: 'format_price',
          payload: { formatId: before.id, previousPriceArs: before.priceArs },
        },
      };
    }

    if (toolName === 'set_flavors_stock') {
      const parsed = setFlavorsStockArgsSchema.safeParse(rawArgs);
      if (!parsed.success) throw new ValidationError('Parámetros inválidos para actualizar stock.');

      const prevStates: Array<{ flavorId: string; previousInStock: boolean; name: string }> = [];
      for (const fid of parsed.data.flavorIds) {
        const flv = await this.flavorRepo.findById(tenantId, fid);
        if (flv) {
          prevStates.push({ flavorId: flv.id, previousInStock: flv.inStock, name: flv.name });
          await this.manageFlavors.setStock(tenantId, flv.id, parsed.data.inStock);
        }
      }

      const verb = parsed.data.inStock ? 'Activados' : 'Pausados (sin stock)';
      return {
        reply: `${verb}: ${prevStates.map((p) => p.name).join(', ')}.`,
        undoSnapshot: {
          type: 'flavors_stock',
          payload: prevStates.map(({ flavorId, previousInStock }) => ({ flavorId, previousInStock })),
        },
      };
    }

    if (toolName === 'delete_flavors') {
      const parsed = deleteFlavorsArgsSchema.safeParse(rawArgs);
      if (!parsed.success) throw new ValidationError('Parámetros inválidos para eliminar gustos.');

      const deleted: Flavor[] = [];
      for (const fid of parsed.data.flavorIds) {
        const flv = await this.flavorRepo.findById(tenantId, fid);
        if (flv) {
          deleted.push(flv);
          await this.manageFlavors.delete(tenantId, role, flv.id);
        }
      }

      return {
        reply: `Eliminados de la carta: ${deleted.map((d) => d.name).join(', ')}.`,
        undoSnapshot: {
          type: 'flavors_deleted',
          payload: deleted,
        },
      };
    }

    throw new ValidationError(`Herramienta no soportada: ${toolName}`);
  }
}
