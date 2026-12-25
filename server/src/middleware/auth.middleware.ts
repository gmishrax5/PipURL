import type { Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import { AUTH_COOKIE_NAME, cookiesOptions } from '../config/env.js';
import { findUserById } from '../service/auth.service.js';
import { UnauthorizedError } from '../utils/errors.js';
import { verifyToken } from '../utils/helper.js';

const uuidSchema = z.uuid();

// Extract the accessToken cookie value from the raw Cookie header
function getAccessToken(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const prefix = `${AUTH_COOKIE_NAME}=`;
  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));

  if (!cookie) return null;

  try {
    return decodeURIComponent(cookie.slice(prefix.length));
  } catch {
    return null;
  }
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: cookiesOptions.httpOnly,
    secure: cookiesOptions.secure,
    sameSite: cookiesOptions.sameSite,
    path: cookiesOptions.path,
  });
}

// Verify the JWT cookie and attach req.user if valid; clear stale cookies otherwise
async function resolveUserFromCookie(req: Request, res: Response): Promise<boolean> {
  const token = getAccessToken(req);
  if (!token) return false;

  try {
    const decoded = verifyToken(token);
    if (!uuidSchema.safeParse(decoded.id).success) {
      clearAuthCookie(res);
      return false;
    }

    const user = await findUserById(decoded.id);
    if (!user) {
      clearAuthCookie(res);
      return false;
    }

    req.user = user;
    return true;
  } catch {
    clearAuthCookie(res);
    return false;
  }
}

// Attach req.user when a valid accessToken cookie is present, or continue anonymously
export const optionalAuthMiddleware: RequestHandler = async (req, res, next) => {
  await resolveUserFromCookie(req, res);
  next();
};

// Block unauthenticated requests (returns 401 when cookie is missing, invalid, or expired)
export const requireAuthMiddleware: RequestHandler = async (req, res, next) => {
  const isAuthenticated = await resolveUserFromCookie(req, res);
  if (!isAuthenticated) {
    throw new UnauthorizedError('Authentication required.');
  }

  next();
};
