import type { Request, RequestHandler, Response } from 'express';
import { AUTH_COOKIE_NAME, cookiesOptions } from '../config/env.js';
import { findUserById } from '../service/auth.service.js';
import { verifyToken } from '../utils/helper.js';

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

function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: cookiesOptions.httpOnly,
    secure: cookiesOptions.secure,
    sameSite: cookiesOptions.sameSite,
  });
}

// Attach req.user when a valid accessToken cookie is present.
// If the cookie is missing, expired, or invalid, clear any stale cookie and continue anonymously.
export const optionalAuthMiddleware: RequestHandler = async (req, res, next) => {
  const token = getAccessToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = verifyToken(token);
    const user = await findUserById(decoded.id);
    if (user) {
      req.user = user;
    } else {
      clearAuthCookie(res);
    }
  } catch {
    clearAuthCookie(res);
  }

  next();
};
