import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import type { AuthenticatedUser } from '../types/express.d.js';
import { ConflictError, isUniqueViolation, UnauthorizedError } from '../utils/errors.js';
import { signToken } from '../utils/helper.js';
import { hashPasswordOffThread, verifyPasswordOffThread } from '../utils/passwordPool.js';

// Cost factor 12 is the modern OWASP-recommended balance for bcrypt security and speed
export const BCRYPT_SALT_ROUNDS = 12;

// Precomputed non-secret bcrypt hash (cost 12) of random bytes.
// Used when an email is not found so login always runs bcrypt compare and avoids timing leaks.
const DUMMY_PASSWORD_HASH = '$2b$12$Cge2z7JH3xyBZV125Sr2h.kWvXooFQRVV/55v4Psrln/.FWy.cHLa';

const USER_CACHE_MAX = 2_000;
const USER_CACHE_TTL_MS = 60_000;

interface CachedUserEntry {
  user: AuthenticatedUser;
  expiresAt: number;
}

const userCache = new Map<string, CachedUserEntry>();

function cacheUser(user: AuthenticatedUser): void {
  if (userCache.has(user.id)) {
    userCache.delete(user.id);
  } else if (userCache.size >= USER_CACHE_MAX) {
    const oldestKey = userCache.keys().next().value;
    if (oldestKey !== undefined) {
      userCache.delete(oldestKey);
    }
  }
  userCache.set(user.id, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
}

export interface LoginResult {
  readonly token: string;
  readonly user: AuthenticatedUser;
}

// Look up safe user fields (never passwordHash) using a short-lived LRU cache before hitting DB
export async function findUserById(id: string): Promise<AuthenticatedUser | null> {
  const cached = userCache.get(id);
  if (cached) {
    if (Date.now() < cached.expiresAt) {
      userCache.delete(id);
      userCache.set(id, cached);
      return cached.user;
    }
    userCache.delete(id);
  }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (user) {
    cacheUser(user);
    return user;
  }

  return null;
}

// Create a new user account with off-thread bcrypt hashing (no session cookie issued yet)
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

  const passwordHash = await hashPasswordOffThread(password, BCRYPT_SALT_ROUNDS);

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

// Verify email and password off the main event loop, upgrade legacy hashes, and return JWT + user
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
    await verifyPasswordOffThread(password, DUMMY_PASSWORD_HASH);
    throw new UnauthorizedError('Invalid credentials.');
  }

  const isPasswordValid = await verifyPasswordOffThread(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid credentials.');
  }

  // Seamlessly re-hash legacy passwords if stored with fewer bcrypt rounds
  if (bcrypt.getRounds(user.passwordHash) < BCRYPT_SALT_ROUNDS) {
    const upgradedHash = await hashPasswordOffThread(password, BCRYPT_SALT_ROUNDS);
    await db
      .update(users)
      .set({ passwordHash: upgradedHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));
  }

  const safeUser: AuthenticatedUser = {
    id: user.id,
    name: user.name,
    email: user.email,
  };
  cacheUser(safeUser);

  return {
    token: signToken({ id: user.id }),
    user: safeUser,
  };
}
