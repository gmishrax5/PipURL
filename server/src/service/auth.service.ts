import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import type { AuthenticatedUser } from '../types/express.d.js';
import { ConflictError, isUniqueViolation, UnauthorizedError } from '../utils/errors.js';
import { signToken } from '../utils/helper.js';

// Cost factor 12 is the modern OWASP-recommended balance for bcrypt security and speed
export const BCRYPT_SALT_ROUNDS = 12;

// Precomputed non-secret bcrypt hash (cost 12) of random bytes.
// Used when an email is not found so login always runs bcrypt.compare and avoids timing leaks.
const DUMMY_PASSWORD_HASH = '$2b$12$Cge2z7JH3xyBZV125Sr2h.kWvXooFQRVV/55v4Psrln/.FWy.cHLa';

export interface LoginResult {
  readonly token: string;
  readonly user: AuthenticatedUser;
}

// Look up safe user fields (never passwordHash) when authenticating a JWT token
export async function findUserById(id: string): Promise<AuthenticatedUser | null> {
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  return user ?? null;
}

// Create a new user account with a bcrypt-hashed password (no session cookie issued yet)
export async function registerUser(name: string, email: string, password: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    throw new ConflictError('User already exists.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  try {
    await db.insert(users).values({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      throw new ConflictError('User already exists.');
    }
    throw error;
  }
}

// Verify email and password with bcrypt, upgrade older lower-cost hashes, and return JWT + safe user
export async function loginUser(email: string, password: string): Promise<LoginResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new UnauthorizedError('Invalid credentials.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid credentials.');
  }

  // Seamlessly re-hash legacy passwords if stored with fewer bcrypt rounds
  if (bcrypt.getRounds(user.passwordHash) < BCRYPT_SALT_ROUNDS) {
    const upgradedHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    await db
      .update(users)
      .set({ passwordHash: upgradedHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));
  }

  return {
    token: signToken({ id: user.id }),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
  };
}
