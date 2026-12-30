export class DomainError extends Error {
  readonly code: string;

  constructor(message: string, code = 'DOMAIN_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
  }
}

export class ValidationError extends DomainError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR');
  }
}

export class NotFoundError extends DomainError {
  constructor(message: string) {
    super(message, 'NOT_FOUND');
  }
}

export class ForbiddenError extends DomainError {
  constructor(message: string) {
    super(message, 'FORBIDDEN');
  }
}

export class InvalidTransitionError extends DomainError {
  constructor(message: string) {
    super(message, 'INVALID_TRANSITION');
  }
}

export class StoreClosedError extends DomainError {
  constructor(message = 'El local está cerrado en este momento y no acepta pedidos.') {
    super(message, 'STORE_CLOSED');
  }
}

export class PlanLimitError extends DomainError {
  readonly requiredPlan?: string;

  constructor(message: string, requiredPlan?: string) {
    super(message, 'PLAN_LIMIT');
    this.requiredPlan = requiredPlan;
  }
}
