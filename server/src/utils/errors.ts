// Base custom error with an HTTP status code so error middleware knows what status to send
export class AppError extends Error {
  public readonly statusCode: number;

  constructor(message = 'An error occurred', statusCode = 500) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    Error.captureStackTrace(this, new.target);
  }
}

// 400 - Client sent invalid input
export class BadRequestError extends AppError {
  constructor(message = 'Bad request') {
    super(message, 400);
  }
}

// 401 - Missing or invalid login credentials / token
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401);
  }
}

// 403 - Logged in, but not permitted to access or modify this resource
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403);
  }
}

// 404 - Requested link or route does not exist
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
  }
}

// 409 - Duplicate email or custom short slug already taken
export class ConflictError extends AppError {
  constructor(message = 'Resource already exists') {
    super(message, 409);
  }
}

// Read PostgreSQL SQLSTATE code from either a raw pg error or DrizzleQueryError.cause
export function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;

  if ('code' in error && typeof error.code === 'string') {
    return error.code;
  }

  if (
    'cause' in error &&
    typeof error.cause === 'object' &&
    error.cause !== null &&
    'code' in error.cause &&
    typeof error.cause.code === 'string'
  ) {
    return error.cause.code;
  }

  return undefined;
}

// 23505 = unique_violation
export function isUniqueViolation(error: unknown): boolean {
  return getPgErrorCode(error) === '23505';
}

// 22P02 = invalid_text_representation (for example, malformed UUID)
export function isInvalidUuidError(error: unknown): boolean {
  return getPgErrorCode(error) === '22P02';
}
