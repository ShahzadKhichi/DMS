import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { inject, injectable } from 'tsyringe';
import { z } from 'zod';
import { env } from '../config';
import { User } from '../entities/User';
import type {
  IRefreshTokenRepository,
  IUserRepository,
} from '../domain/repositories';
import type { AuthUser, RequestContext } from '../types';
import { CryptoService } from '../infrastructure/crypto/CryptoService';
import { PasswordService } from '../infrastructure/crypto/PasswordService';
import { RedisService } from '../infrastructure/cache/RedisService';
import { QueueService } from '../infrastructure/queue/QueueService';
import { TokenService } from '../infrastructure/security/TokenService';
import { logger } from '../config/logger';
import {
  ConflictError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '../shared/errors';
import { AuditService } from './AuditService';

export interface RegisterInput {
  email: string;
  username: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface VerifyRegistrationInput {
  email: string;
  code: string;
}

export interface VerifyPasswordResetInput {
  email: string;
  code: string;
}

export interface ResetPasswordInput {
  resetToken: string;
  newPassword: string;
}

export interface AuthResult {
  user: ReturnType<User['toPublic']>;
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const OTP_TTL_SECONDS = 10 * 60;
const PASSWORD_RESET_TOKEN_TTL_SECONDS = 10 * 60;
const MAX_OTP_ATTEMPTS = 5;
const otpChallengeSchema = z.object({
  otpHash: z.string().regex(/^[a-f0-9]{64}$/),
  attempts: z.number().int().min(0),
});
const registrationChallengeSchema = otpChallengeSchema.extend({
  email: z.string().email(),
  username: z.string().min(3),
  passwordHash: z.string().min(1),
});
const passwordResetSessionSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
});

@injectable()
export class AuthService {
  constructor(
    @inject('IUserRepository') private readonly users: IUserRepository,
    @inject('IRefreshTokenRepository') private readonly refreshTokens: IRefreshTokenRepository,
    @inject(PasswordService) private readonly passwords: PasswordService,
    @inject(TokenService) private readonly tokens: TokenService,
    @inject(CryptoService) private readonly crypto: CryptoService,
    @inject(RedisService) private readonly redis: RedisService,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(QueueService) private readonly queue: QueueService,
  ) {}

  private async issueTokens(user: User, context: RequestContext): Promise<AuthResult> {
    const access = this.tokens.signAccessToken(user);
    const refresh = this.tokens.generateRefreshToken();
    const refreshExpiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.refreshTokens.create({
      id: randomUUID(),
      userId: user.id,
      tokenHash: refresh.hash,
      expiresAt: refreshExpiresAt,
      revokedAt: null,
      replacedBy: null,
      userAgent: context.userAgent ?? null,
      ip: context.ip ?? null,
      createdAt: new Date(),
    });

    return {
      user: user.toPublic(),
      accessToken: access.token,
      accessTokenExpiresIn: access.expiresIn,
      refreshToken: refresh.raw,
      refreshExpiresAt,
    };
  }

  private hashOtp(code: string): string {
    return createHmac('sha256', env.JWT_SECRET).update(code).digest('hex');
  }

  private createOtp(): string {
    return randomInt(100_000, 1_000_000).toString();
  }

  private isOtpValid(code: string, otpHash: string): boolean {
    const actual = Buffer.from(this.hashOtp(code), 'hex');
    const expected = Buffer.from(otpHash, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  private async readChallenge<T extends z.ZodType>(
    key: string,
    schema: T,
  ): Promise<z.infer<T>> {
    const value = await this.redis.get(key);
    if (!value) {
      throw new UnauthorizedError('Invalid or expired verification code');
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(value);
    } catch {
      await this.redis.del(key);
      throw new UnauthorizedError('Invalid or expired verification code');
    }

    const parsed = schema.safeParse(decoded);
    if (!parsed.success) {
      await this.redis.del(key);
      throw new UnauthorizedError('Invalid or expired verification code');
    }
    return parsed.data;
  }

  private async rejectOtp(
    key: string,
    challenge: { attempts: number; otpHash: string; [key: string]: unknown },
  ): Promise<never> {
    const attempts = challenge.attempts + 1;
    const remainingTtl = await this.redis.ttl(key);
    if (attempts >= MAX_OTP_ATTEMPTS || remainingTtl <= 0) {
      await this.redis.del(key);
    } else {
      await this.redis.set(key, JSON.stringify({ ...challenge, attempts }), remainingTtl);
    }
    throw new UnauthorizedError('Invalid or expired verification code');
  }

  async register(input: RegisterInput, context: RequestContext): Promise<{ email: string }> {
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();

    if (await this.users.findByEmail(email)) {
      throw new ConflictError('An account with this email already exists');
    }
    if (await this.users.findByUsername(username)) {
      throw new ConflictError('This username is already taken');
    }

    const passwordHash = await this.passwords.hash(input.password);
    const code = this.createOtp();
    const key = `auth:registration:${email}`;
    await this.redis.set(key, JSON.stringify({
      email,
      username,
      passwordHash,
      otpHash: this.hashOtp(code),
      attempts: 0,
    }), OTP_TTL_SECONDS);

    try {
      await this.queue.enqueueOtpEmail(email, code, 'registration');
    } catch (error) {
      await this.redis.del(key);
      throw error;
    }

    await this.audit.record('auth.registration_otp_queued', {
      actorEmail: email,
      metadata: { expiresInSeconds: OTP_TTL_SECONDS },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    return { email };
  }

  async verifyRegistration(
    input: VerifyRegistrationInput,
    context: RequestContext,
  ): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const key = `auth:registration:${email}`;
    const pending = await this.readChallenge(key, registrationChallengeSchema);
    if (!this.isOtpValid(input.code, pending.otpHash)) {
      return this.rejectOtp(key, pending);
    }

    await this.redis.del(key);
    if (await this.users.findByEmail(email)) {
      throw new ConflictError('An account with this email already exists');
    }
    if (await this.users.findByUsername(pending.username)) {
      throw new ConflictError('This username is already taken');
    }

    const signingKeys = this.crypto.generateSigningKeyPair();
    const wrappedPrivateKey = this.crypto.wrapKey(Buffer.from(signingKeys.privateKey, 'utf8'));
    const now = new Date();

    const user = new User(
      randomUUID(),
      email,
      pending.username,
      pending.passwordHash,
      'user',
      signingKeys.publicKey,
      wrappedPrivateKey.wrapped,
      wrappedPrivateKey.iv,
      wrappedPrivateKey.tag,
      true,
      0,
      null,
      now,
      now,
    );

    await this.users.create(user);
    await this.audit.record('auth.registered', {
      actorId: user.id,
      actorEmail: user.email,
      targetType: 'user',
      targetId: user.id,
      metadata: { username: user.username },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    return this.issueTokens(user, context);
  }

  async requestPasswordReset(emailAddress: string, context: RequestContext): Promise<void> {
    const email = emailAddress.trim().toLowerCase();
    const user = await this.users.findByEmail(email);
    if (!user || !user.isActive) {
      return;
    }

    const code = this.createOtp();
    const key = `auth:password-reset:${email}`;
    await this.redis.set(key, JSON.stringify({
      otpHash: this.hashOtp(code),
      attempts: 0,
    }), OTP_TTL_SECONDS);

    try {
      await this.queue.enqueueOtpEmail(email, code, 'password-reset');
    } catch (error) {
      await this.redis.del(key);
      if (error instanceof ServiceUnavailableError) {
        logger.error({ err: error }, 'Password reset email could not be queued');
        return;
      }
      throw error;
    }

    await this.audit.record('auth.password_reset_otp_queued', {
      actorId: user.id,
      actorEmail: user.email,
      targetType: 'user',
      targetId: user.id,
      metadata: { expiresInSeconds: OTP_TTL_SECONDS },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  }

  async verifyPasswordReset(
    input: VerifyPasswordResetInput,
    context: RequestContext,
  ): Promise<{ resetToken: string; expiresAt: Date }> {
    const email = input.email.trim().toLowerCase();
    const key = `auth:password-reset:${email}`;
    const challenge = await this.readChallenge(key, otpChallengeSchema);
    if (!this.isOtpValid(input.code, challenge.otpHash)) {
      return this.rejectOtp(key, challenge);
    }

    const user = await this.users.findByEmail(email);
    if (!user || !user.isActive) {
      await this.redis.del(key);
      throw new UnauthorizedError('Invalid or expired verification code');
    }

    const resetToken = randomBytes(32).toString('base64url');
    const resetTokenHash = createHash('sha256').update(resetToken).digest('hex');
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_SECONDS * 1000);
    await this.redis.del(key);
    await this.redis.set(
      `auth:password-reset-session:${resetTokenHash}`,
      JSON.stringify({ userId: user.id, email: user.email }),
      PASSWORD_RESET_TOKEN_TTL_SECONDS,
    );
    await this.audit.record('auth.password_reset_otp_verified', {
      actorId: user.id,
      actorEmail: user.email,
      targetType: 'user',
      targetId: user.id,
      metadata: { expiresInSeconds: PASSWORD_RESET_TOKEN_TTL_SECONDS },
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    return { resetToken, expiresAt };
  }

  async resetPassword(input: ResetPasswordInput, context: RequestContext): Promise<void> {
    const resetTokenHash = createHash('sha256').update(input.resetToken).digest('hex');
    const key = `auth:password-reset-session:${resetTokenHash}`;
    const serialized = await this.redis.getAndDelete(key);
    if (!serialized) {
      throw new UnauthorizedError('Invalid or expired password reset session');
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(serialized);
    } catch {
      throw new UnauthorizedError('Invalid or expired password reset session');
    }
    const parsed = passwordResetSessionSchema.safeParse(decoded);
    if (!parsed.success) {
      throw new UnauthorizedError('Invalid or expired password reset session');
    }

    const { userId } = parsed.data;
    const user = await this.users.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid or expired password reset session');
    }

    const passwordHash = await this.passwords.hash(input.newPassword);
    await this.users.updatePasswordHash(user.id, passwordHash);
    await this.users.updateLoginState(user.id, 0, null);
    await this.refreshTokens.revokeAllForUser(user.id);
    await this.audit.record('auth.password_reset', {
      actorId: user.id,
      actorEmail: user.email,
      targetType: 'user',
      targetId: user.id,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  }

  async login(input: LoginInput, context: RequestContext): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();
    const user = await this.users.findByEmail(email);

    if (!user || !user.isActive) {
      await this.audit.record('auth.login_failed', {
        actorEmail: email,
        metadata: { reason: 'unknown_or_inactive_account' },
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.isLocked()) {
      await this.audit.record('auth.login_failed', {
        actorId: user.id,
        actorEmail: user.email,
        metadata: { reason: 'account_locked' },
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
      });
      throw new UnauthorizedError('Account temporarily locked. Try again later.');
    }

    const passwordValid = await this.passwords.verify(user.passwordHash, input.password);
    if (!passwordValid) {
      const attempts = user.failedLoginAttempts + 1;
      const lockedUntil = attempts >= MAX_FAILED_ATTEMPTS
        ? new Date(Date.now() + LOCK_DURATION_MS)
        : null;
      await this.users.updateLoginState(user.id, attempts, lockedUntil);
      await this.audit.record('auth.login_failed', {
        actorId: user.id,
        actorEmail: user.email,
        metadata: { reason: 'invalid_password', attempts },
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil !== null) {
      await this.users.updateLoginState(user.id, 0, null);
    }

    await this.audit.record('auth.login_succeeded', {
      actorId: user.id,
      actorEmail: user.email,
      targetType: 'user',
      targetId: user.id,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    return this.issueTokens(user, context);
  }

  async refresh(rawRefreshToken: string, context: RequestContext): Promise<AuthResult> {
    const tokenHash = this.tokens.hashRefreshToken(rawRefreshToken);
    const stored = await this.refreshTokens.findByHash(tokenHash);

    if (!stored || stored.revokedAt !== null || stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const user = await this.users.findById(stored.userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account is not active');
    }

    const nextRefresh = this.tokens.generateRefreshToken();
    const nextId = randomUUID();
    const refreshExpiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    // Refresh-token rotation: the old token is revoked and linked to its successor.
    await this.refreshTokens.revoke(stored.id, nextId);
    await this.refreshTokens.create({
      id: nextId,
      userId: user.id,
      tokenHash: nextRefresh.hash,
      expiresAt: refreshExpiresAt,
      revokedAt: null,
      replacedBy: null,
      userAgent: context.userAgent ?? null,
      ip: context.ip ?? null,
      createdAt: new Date(),
    });

    const access = this.tokens.signAccessToken(user);
    await this.audit.record('auth.token_refreshed', {
      actorId: user.id,
      actorEmail: user.email,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });

    return {
      user: user.toPublic(),
      accessToken: access.token,
      accessTokenExpiresIn: access.expiresIn,
      refreshToken: nextRefresh.raw,
      refreshExpiresAt,
    };
  }

  async logout(
    actor: AuthUser,
    rawRefreshToken: string | null,
    tokenMeta: { jti: string; exp: number } | null,
    context: RequestContext,
  ): Promise<void> {
    if (rawRefreshToken) {
      const tokenHash = this.tokens.hashRefreshToken(rawRefreshToken);
      const stored = await this.refreshTokens.findByHash(tokenHash);
      if (stored && stored.revokedAt === null) {
        await this.refreshTokens.revoke(stored.id);
      }
    }

    if (tokenMeta) {
      const ttl = tokenMeta.exp - Math.floor(Date.now() / 1000);
      await this.redis.setDenylist(tokenMeta.jti, ttl);
    }

    await this.audit.record('auth.logout', {
      actorId: actor.id,
      actorEmail: actor.email,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  }

  /** Creates the bootstrap administrator on first start if it does not exist. */
  async ensureAdmin(): Promise<void> {
    const existing = await this.users.findByEmail(env.ADMIN_EMAIL);
    if (existing) {
      return;
    }

    const passwordHash = await this.passwords.hash(env.ADMIN_PASSWORD);
    const signingKeys = this.crypto.generateSigningKeyPair();
    const wrappedPrivateKey = this.crypto.wrapKey(Buffer.from(signingKeys.privateKey, 'utf8'));
    const now = new Date();
    const usernameTaken = await this.users.findByUsername(env.ADMIN_USERNAME);
    const username = usernameTaken ? `${env.ADMIN_USERNAME}_root` : env.ADMIN_USERNAME;

    const admin = new User(
      randomUUID(),
      env.ADMIN_EMAIL.toLowerCase(),
      username,
      passwordHash,
      'admin',
      signingKeys.publicKey,
      wrappedPrivateKey.wrapped,
      wrappedPrivateKey.iv,
      wrappedPrivateKey.tag,
      true,
      0,
      null,
      now,
      now,
    );

    await this.users.create(admin);
    await this.audit.record('auth.admin_seeded', {
      actorId: admin.id,
      actorEmail: admin.email,
      targetType: 'user',
      targetId: admin.id,
      metadata: { username: admin.username },
    });
  }
}
