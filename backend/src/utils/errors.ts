export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 500,
    code = 'INTERNAL_ERROR',
    details?: unknown,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export const BadRequestError = (msg: string, code = 'BAD_REQUEST', details?: unknown) =>
  new AppError(msg, 400, code, details);

export const UnauthorizedError = (msg = 'Authentication required', code = 'UNAUTHORIZED') =>
  new AppError(msg, 401, code);

export const ForbiddenError = (msg = 'Insufficient permissions', code = 'FORBIDDEN') =>
  new AppError(msg, 403, code);

export const NotFoundError = (msg = 'Resource not found', code = 'NOT_FOUND') =>
  new AppError(msg, 404, code);

export const ConflictError = (msg: string, code = 'CONFLICT') =>
  new AppError(msg, 409, code);

export const ServiceUnavailableError = (msg: string, code = 'SERVICE_UNAVAILABLE', details?: unknown) =>
  new AppError(msg, 503, code, details);
