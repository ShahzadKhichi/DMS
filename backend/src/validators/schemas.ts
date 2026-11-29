import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  username: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[A-Za-z0-9_]+$/, 'Username may only contain letters, digits and underscores'),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
});

const otpCodeSchema = z.string().regex(/^\d{6}$/, 'Verification code must contain 6 digits');

export const verifyRegistrationSchema = z.object({
  email: z.string().trim().email().max(254),
  code: otpCodeSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254),
});

export const verifyPasswordResetSchema = z.object({
  email: z.string().trim().email().max(254),
  code: otpCodeSchema,
});

export const resetPasswordSchema = z.object({
  resetToken: z.string().min(32).max(128),
  newPassword: passwordSchema,
});

export const uploadDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

export const shareSchema = z.object({
  granteeEmail: z.string().trim().email(),
  permission: z.enum(['viewer', 'editor']),
  expiresAt: z.string().datetime().nullish(),
});

export const documentIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const shareParamsSchema = z.object({
  id: z.string().uuid(),
  shareId: z.string().uuid(),
});

export const listDocumentsQuerySchema = z.object({
  scope: z.enum(['owned', 'shared', 'all']).default('all'),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const auditQuerySchema = paginationSchema.extend({
  eventType: z.string().trim().min(1).max(100).optional(),
  actorId: z.string().uuid().optional(),
  targetId: z.string().trim().min(1).max(100).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const userLookupQuerySchema = z.object({
  email: z.string().trim().email(),
});

export const setUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const userIdParamsSchema = z.object({
  id: z.string().uuid(),
});
