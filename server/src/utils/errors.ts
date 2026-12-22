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

// Check if an error thrown by MongoDB is a duplicate unique key error (code 11000)
export function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
