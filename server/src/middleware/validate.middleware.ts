import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

// Validate and sanitize req.body using a Zod schema before the controller runs.
// Fallback to {} when req.body is missing so users get clear field-level errors.
export function validateBody<TBody>(
  schema: ZodType<TBody>
): RequestHandler<Record<string, string>, unknown, TBody> {
  return (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}
