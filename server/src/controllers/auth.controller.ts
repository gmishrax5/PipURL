import type { Request, Response } from 'express';
import { AUTH_COOKIE_NAME, cookiesOptions } from '../config/env.js';
import { clearAuthCookie } from '../middleware/auth.middleware.js';
import {
  loginUser as loginUserService,
  registerUser as registerUserService,
} from '../service/auth.service.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

// Handle POST /api/auth/register: create user account (user logs in next to get a session cookie)
export async function registerUser(
  req: Request<unknown, unknown, RegisterInput>,
  res: Response
): Promise<void> {
  const { name, email, password } = req.body;
  await registerUserService(name, email, password);

  res.status(201).json({ success: true, message: 'User registered successfully' });
}

// Handle POST /api/auth/login: verify credentials, set auth cookie, and return safe user info
export async function loginUser(
  req: Request<unknown, unknown, LoginInput>,
  res: Response
): Promise<void> {
  const { email, password } = req.body;
  const { token, user } = await loginUserService(email, password);

  res.cookie(AUTH_COOKIE_NAME, token, cookiesOptions);
  res.status(200).json({
    success: true,
    message: 'User logged in successfully',
    user,
  });
}

// Handle POST /api/auth/logout: clear the HttpOnly auth cookie
export function logoutUser(_req: Request, res: Response): void {
  clearAuthCookie(res);
  res.status(200).json({ success: true, message: 'User logged out successfully' });
}

// Handle GET /api/auth/me: return the currently authenticated user (req.user has no password)
export function getCurrentUser(req: Request, res: Response): void {
  res.status(200).json({ success: true, user: req.user });
}
