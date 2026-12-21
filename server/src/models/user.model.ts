import bcrypt from 'bcryptjs';
import mongoose, { type HydratedDocument, type Model, Schema } from 'mongoose';

// Cost factor 12 is the modern OWASP-recommended balance for bcrypt security and speed
export const BCRYPT_SALT_ROUNDS = 12;

export interface IUser {
  name: string;
  email: string;
  password: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUserMethods {
  comparePassword(candidatePassword: string): Promise<boolean>;
}

export type UserDocument = HydratedDocument<IUser, IUserMethods>;
type UserModel = Model<IUser, Record<string, never>, IUserMethods>;

// Strip password hash and Mongoose version key whenever a user document is serialized
function stripSensitiveFields(
  _doc: unknown,
  ret: Record<string, unknown>
): Record<string, unknown> {
  delete ret.password;
  delete ret.__v;
  return ret;
}

// MongoDB schema for registered users
const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      // Exclude password hash from queries by default; login opts in with .select('+password')
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripSensitiveFields },
    toObject: { transform: stripSensitiveFields },
  }
);

// Automatically hash the password with bcrypt before saving when it is new or changed
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;

  // bcrypt.hash generates a cryptographically random salt internally
  this.password = await bcrypt.hash(this.password, BCRYPT_SALT_ROUNDS);
});

// Compare a plain-text login password against the stored bcrypt hash
userSchema.methods.comparePassword = function (candidatePassword: string): Promise<boolean> {
  if (!this.password) return Promise.resolve(false);
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model<IUser, UserModel>('User', userSchema);

export default User;
