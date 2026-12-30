import { PlanLimitError } from '../shared/errors';
import type { PlanId } from '../shared/types';
import { PLANS_CONFIG, PLAN_ORDER, type FeatureKey, type LimitKey, type PlanDefinition } from './config';

export interface PlanAwareTenant {
  planId: PlanId;
}

export function getPlanDefinition(planId: PlanId): PlanDefinition {
  return PLANS_CONFIG[planId];
}

export function can(tenant: PlanAwareTenant, feature: FeatureKey): boolean {
  const plan = PLANS_CONFIG[tenant.planId];
  return Boolean(plan?.features[feature]);
}

export function getLimit(tenant: PlanAwareTenant, limit: LimitKey): number {
  return PLANS_CONFIG[tenant.planId].limits[limit];
}

export function getMinimumPlanForFeature(feature: FeatureKey): PlanId {
  for (const planId of PLAN_ORDER) {
    if (PLANS_CONFIG[planId].features[feature]) {
      return planId;
    }
  }
  return 'premium';
}

export function assertCan(tenant: PlanAwareTenant, feature: FeatureKey, actionLabel?: string): void {
  if (!can(tenant, feature)) {
    const requiredPlan = getMinimumPlanForFeature(feature);
    const planName = PLANS_CONFIG[requiredPlan].name;
    throw new PlanLimitError(
      actionLabel
        ? `La función "${actionLabel}" está disponible a partir del plan ${planName}.`
        : `Esta función está disponible a partir del plan ${planName}.`,
      requiredPlan,
    );
  }
}

export function assertWithinLimit(
  tenant: PlanAwareTenant,
  limit: LimitKey,
  currentCount: number,
  resourceLabel: string,
): void {
  const max = getLimit(tenant, limit);
  if (max !== -1 && currentCount >= max) {
    throw new PlanLimitError(
      `Alcanzaste el límite de ${max} ${resourceLabel} para tu plan ${PLANS_CONFIG[tenant.planId].name}.`,
    );
  }
}
