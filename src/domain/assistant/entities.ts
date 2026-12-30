import type { EntityId, ISODateString, TenantId, UserRole } from '../shared/types';

export type AssistantToolName =
  | 'list_prices'
  | 'update_format_price'
  | 'set_flavors_stock'
  | 'delete_flavors'
  | 'clarify';

export interface AssistantPlannedAction {
  tool: AssistantToolName;
  args: Record<string, unknown>;
  requiresConfirmation: boolean;
  message: string;
}

export interface AssistantUndoSnapshot {
  type: 'format_price' | 'flavors_stock' | 'flavors_deleted';
  payload: unknown;
}

export interface AssistantActionLog {
  id: EntityId;
  tenantId: TenantId;
  userId: EntityId;
  userRole: UserRole;
  prompt: string;
  toolName: AssistantToolName;
  toolArgs: Record<string, unknown>;
  summary: string;
  requiresConfirmation: boolean;
  confirmed: boolean;
  executed: boolean;
  undoSnapshot?: AssistantUndoSnapshot;
  undone: boolean;
  createdAt: ISODateString;
}
