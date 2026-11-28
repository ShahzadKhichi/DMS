export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Invalid request', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You are not allowed to perform this action') {
    super(403, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Request conflicts with the current state of the resource') {
    super(409, 'CONFLICT', message);
  }
}

export class IntegrityError extends AppError {
  constructor(message = 'Document integrity verification failed') {
    super(409, 'INTEGRITY_VIOLATION', message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'A required service is temporarily unavailable') {
    super(503, 'SERVICE_UNAVAILABLE', message);
  }
}
