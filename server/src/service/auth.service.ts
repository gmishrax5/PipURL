import bcrypt from 'bcryptjs';
import type { Types } from 'mongoose';
import User, { BCRYPT_SALT_ROUNDS } from '../models/user.model.js';
import type { AuthenticatedUser } from '../types/express.d.js';
import { ConflictError, isDuplicateKeyError, UnauthorizedError } from '../utils/errors.js';
import { signToken } from '../utils/helper.js';

// Precomputed non-secret bcrypt hash (cost 12) of random bytes.
// Used when an email is not found so login always runs bcrypt.compare and avoids timing leaks.
const DUMMY_PASSWORD_HASH = '$2b$12$Cge2z7JH3xyBZV125Sr2h.kWvXooFQRVV/55v4Psrln/.FWy.cHLa';

// Look up safe user fields (without password) when authenticating a JWT token
export async function findUserById(id: string | Types.ObjectId): Promise<AuthenticatedUser | null> {
  return User.findById(id).select('_id name email').lean<AuthenticatedUser>();
}

// Create a new user account (password is hashed by the User pre-save hook)
export async function registerUser(name: string, email: string, password: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail }).select('_id').lean();
  if (existingUser) {
    throw new ConflictError('User already exists.');
  }

  try {
    const newUser = new User({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });
    await newUser.save();
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError('User already exists.');
    }
    throw error;
  }
}

export interface LoginResult {
  readonly token: string;
  readonly user: AuthenticatedUser;
}

// Verify email and password with bcrypt, upgrade older lower-cost hashes, and return JWT + user
export async function loginUser(email: string, password: string): Promise<LoginResult> {
  const normalizedEmail = email.trim().toLowerCase();
  // Explicitly include password because userSchema sets select: false by default
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new UnauthorizedError('Invalid credentials.');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid credentials.');
  }

  // Seamlessly re-hash legacy passwords if they were stored with fewer bcrypt rounds
  if (bcrypt.getRounds(user.password) < BCRYPT_SALT_ROUNDS) {
    user.password = password;
    await user.save();
  }

  return {
    token: signToken({ id: user._id.toString() }),
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
    },
  };
}
