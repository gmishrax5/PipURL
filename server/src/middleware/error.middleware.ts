import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError, isDuplicateKeyError, NotFoundError } from '../utils/errors.js';

// Send a consistent JSON error response
function sendError(res: Response, statusCode: number, message: string): void {
  res.status(statusCode).json({
    success: false,
    error: message,
  });
}

// Catch requests to unknown endpoints and forward a 404 error
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
};

// Central error middleware: maps known errors to clean HTTP status codes
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message);
    return;
  }

  if (err instanceof ZodError) {
    const firstMessage = err.issues[0]?.message ?? 'Validation failed.';
    sendError(res, 400, firstMessage);
    return;
  }

  if (err instanceof SyntaxError && 'type' in err && err.type === 'entity.parse.failed') {
    sendError(res, 400, 'Invalid JSON payload.');
    return;
  }

  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    sendError(res, 400, err.message);
    return;
  }

  if (isDuplicateKeyError(err)) {
    sendError(res, 409, 'Resource already exists.');
    return;
  }

  if (
    err instanceof Error &&
    (err.name === 'JsonWebTokenError' ||
      err.name === 'TokenExpiredError' ||
      err.name === 'NotBeforeError')
  ) {
    sendError(res, 401, 'Invalid or expired accessToken.');
    return;
  }

  console.error('Unhandled error:', err);
  sendError(res, 500, 'An unexpected error occurred.');
};
