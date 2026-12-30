import { z } from 'zod';
import type { LoyaltyCard, LoyaltyConfig } from '@/domain/loyalty/entities';
import type { LoyaltyRepository } from '@/domain/loyalty/ports';
import { assertCan, can } from '@/domain/plans/service';
import { ForbiddenError, NotFoundError, ValidationError } from '@/domain/shared/errors';
import { generateId, type EntityId, type TenantId, type UserRole } from '@/domain/shared/types';
import type { TenantRepository } from '@/domain/tenants/ports';

export const loyaltyConfigSchema = z.object({
  enabled: z.boolean(),
  stampsRequired: z.number().int().min(2).max(20),
  rewardDescription: z.string().trim().min(3).max(120),
  rewardType: z.enum(['free_format', 'discount_fixed', 'discount_percent']),
  rewardValue: z.number().min(0),
});

export interface AwardStampResult {
  card: LoyaltyCard;
  unlockedReward: boolean;
  isOneStampAway: boolean;
}

export class LoyaltyUseCases {
  constructor(
    private readonly tenantRepo: TenantRepository,
    private readonly loyaltyRepo: LoyaltyRepository,
  ) {}

  async updateConfig(
    tenantId: TenantId,
    role: UserRole,
    rawInput: z.input<typeof loyaltyConfigSchema>,
  ): Promise<LoyaltyConfig> {
    if (role !== 'dueno' && role !== 'superadmin') {
      throw new ForbiddenError('Solo el dueño puede configurar la fidelidad.');
    }
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    assertCan(tenant, 'loyalty_program', 'Programa de fidelidad y sellos');

    const parsed = loyaltyConfigSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? 'Configuración de fidelidad inválida.');
    }

    return this.loyaltyRepo.saveConfig(tenantId, {
      tenantId,
      ...parsed.data,
    });
  }

  async awardStampOnDelivery(
    tenantId: TenantId,
    customerId: EntityId,
    orderId: EntityId,
  ): Promise<AwardStampResult | null> {
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant || !can(tenant, 'loyalty_program')) return null;

    const config = await this.loyaltyRepo.getConfig(tenantId);
    if (!config.enabled) return null;

    const nowIso = new Date().toISOString();
    const existing = await this.loyaltyRepo.getCard(tenantId, customerId);
    let stampsCount = (existing?.stampsCount ?? 0) + 1;
    let rewardsAvailable = existing?.rewardsAvailable ?? 0;
    let unlockedReward = false;

    if (stampsCount >= config.stampsRequired) {
      stampsCount -= config.stampsRequired;
      rewardsAvailable += 1;
      unlockedReward = true;
    }

    const card: LoyaltyCard = await this.loyaltyRepo.saveCard(tenantId, {
      id: existing?.id ?? generateId('loy'),
      tenantId,
      customerId,
      stampsCount,
      rewardsAvailable,
      totalRewardsRedeemed: existing?.totalRewardsRedeemed ?? 0,
      updatedAt: nowIso,
    });

    await this.loyaltyRepo.addTransaction(tenantId, {
      id: generateId('stx'),
      tenantId,
      customerId,
      orderId,
      type: 'earned',
      delta: 1,
      note: 'Sello sumado por pedido entregado',
      createdAt: nowIso,
    });

    const isOneStampAway = !unlockedReward && stampsCount === config.stampsRequired - 1;
    return { card, unlockedReward, isOneStampAway };
  }

  async redeemReward(tenantId: TenantId, customerId: EntityId): Promise<LoyaltyCard> {
    const tenant = await this.tenantRepo.findById(tenantId);
    if (!tenant) throw new NotFoundError('Heladería no encontrada.');
    assertCan(tenant, 'loyalty_program', 'Canje de premios');

    const card = await this.loyaltyRepo.getCard(tenantId, customerId);
    if (!card || card.rewardsAvailable < 1) {
      throw new ValidationError('El cliente no tiene premios disponibles para canjear.');
    }

    const nowIso = new Date().toISOString();
    const updated: LoyaltyCard = await this.loyaltyRepo.saveCard(tenantId, {
      ...card,
      rewardsAvailable: card.rewardsAvailable - 1,
      totalRewardsRedeemed: card.totalRewardsRedeemed + 1,
      updatedAt: nowIso,
    });

    await this.loyaltyRepo.addTransaction(tenantId, {
      id: generateId('stx'),
      tenantId,
      customerId,
      type: 'redeemed',
      delta: -1,
      note: 'Premio canjeado',
      createdAt: nowIso,
    });

    return updated;
  }
}
