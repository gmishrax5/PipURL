import bcrypt from 'bcryptjs';
import { z } from 'zod';

// Shared email rule: trim spaces, validate format, and store in lowercase
const emailSchema = z
  .string({ error: 'Email is required.' })
  .trim()
  .pipe(z.email({ error: 'Enter a valid email address.' }))
  .transform((value) => value.toLowerCase());

// bcrypt silently truncates inputs longer than 72 UTF-8 bytes, so reject them explicitly
const passwordBytesSchema = z
  .string({ error: 'Password is required.' })
  .refine((value) => !bcrypt.truncates(value), {
    message: 'Password must be at most 72 bytes long.',
  });

// Validation rules for POST /api/auth/register
export const registerSchema = z.object({
  name: z
    .string({ error: 'Name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be at most 80 characters.'),
  email: emailSchema,
  password: passwordBytesSchema.min(8, 'Password must be at least 8 characters.'),
});

// Validation rules for POST /api/auth/login
export const loginSchema = z.object({
  email: emailSchema,
  password: passwordBytesSchema.min(1, 'Password is required.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
