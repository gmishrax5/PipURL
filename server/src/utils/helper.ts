import jwt, { type SignOptions } from 'jsonwebtoken';
import { nanoid } from 'nanoid';
import { env } from '../config/env.js';
import { UnauthorizedError } from './errors.js';

export interface JwtPayloadData {
  readonly id: string;
}

// Generate a random short code (default 7 characters) for new short URLs
export function generateShortCode(length = 7): string {
  return nanoid(length);
}

// Create a signed JWT token containing the user's ID
export function signToken(payload: JwtPayloadData): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as NonNullable<SignOptions['expiresIn']>,
  };
  return jwt.sign(payload, env.jwtSecret, options);
}

// Verify a JWT token and return the user ID stored inside it
export function verifyToken(token: string): JwtPayloadData {
  const decoded = jwt.verify(token, env.jwtSecret);

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    !('id' in decoded) ||
    typeof decoded.id !== 'string' ||
    decoded.id.length === 0
  ) {
    throw new UnauthorizedError('Invalid token payload.');
  }

  return { id: decoded.id };
}
