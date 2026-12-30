import type { Flavor, ProductFormat } from '../catalog/entities';
import type { EntityId, TenantId } from '../shared/types';
import type { AssistantActionLog, AssistantPlannedAction } from './entities';

export interface AssistantContextData {
  formats: ProductFormat[];
  flavors: Flavor[];
}

export interface AiAssistantProvider {
  readonly mode: 'mock' | 'server_llm';
  planAction(prompt: string, context: AssistantContextData): Promise<AssistantPlannedAction>;
}

export interface AssistantLogRepository {
  listByTenant(tenantId: TenantId): Promise<AssistantActionLog[]>;
  findById(tenantId: TenantId, logId: EntityId): Promise<AssistantActionLog | null>;
  save(tenantId: TenantId, log: AssistantActionLog): Promise<AssistantActionLog>;
}
