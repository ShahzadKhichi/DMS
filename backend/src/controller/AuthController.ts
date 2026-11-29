import type { CookieOptions, Request, Response } from 'express';
import { inject, injectable } from 'tsyringe';
import { isProduction } from '../config';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyPasswordResetSchema,
  verifyRegistrationSchema,
} from '../validators/schemas';
import { AuthService } from '../services/AuthService';
import { asyncHandler } from '../shared/asyncHandler';
import { UnauthorizedError } from '../shared/errors';
import { getRequestContext } from '../types/requestContext';
import { parseWithSchema } from '../validators/validate';

const REFRESH_COOKIE = 'dms_refresh';
const PASSWORD_RESET_COOKIE = 'dms_password_reset';

function cookieOptions(expires: Date, path = '/api/auth'): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    path,
    expires,
  };
}

@injectable()
export class AuthController {
  constructor(@inject(AuthService) private readonly authService: AuthService) {}

  register = asyncHandler(async (req: Request, res: Response) => {
    const input = parseWithSchema(registerSchema, req.body);
    const result = await this.authService.register(input, getRequestContext(req));
    res.status(202).json({
      message: 'A verification code has been sent to your email address',
      email: result.email,
    });
  });

  verifyRegistration = asyncHandler(async (req: Request, res: Response) => {
    const input = parseWithSchema(verifyRegistrationSchema, req.body);
    const result = await this.authService.verifyRegistration(input, getRequestContext(req));
    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOptions(result.refreshExpiresAt));
    res.status(201).json({
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: result.accessTokenExpiresIn,
    });
  });

  requestPasswordReset = asyncHandler(async (req: Request, res: Response) => {
    const input = parseWithSchema(forgotPasswordSchema, req.body);
    await this.authService.requestPasswordReset(input.email, getRequestContext(req));
    res.status(202).json({
      message: 'If an account exists for that email, a password reset code has been sent.',
    });
  });

  verifyPasswordReset = asyncHandler(async (req: Request, res: Response) => {
    const input = parseWithSchema(verifyPasswordResetSchema, req.body);
    const result = await this.authService.verifyPasswordReset(input, getRequestContext(req));
    res.cookie(PASSWORD_RESET_COOKIE, result.resetToken, cookieOptions(result.expiresAt, '/api/auth/password'));
    res.json({ verified: true });
  });

  resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const input = parseWithSchema(resetPasswordSchema, req.body);
    const resetToken = req.cookies?.[PASSWORD_RESET_COOKIE] as string | undefined;
    if (!resetToken) {
      throw new UnauthorizedError('Invalid or expired password reset session');
    }
    await this.authService.resetPassword({ ...input, resetToken }, getRequestContext(req));
    res.clearCookie(PASSWORD_RESET_COOKIE, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      path: '/api/auth/password',
    });
    res.status(204).send();
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const input = parseWithSchema(loginSchema, req.body);
    const result = await this.authService.login(input, getRequestContext(req));
    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOptions(result.refreshExpiresAt));
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: result.accessTokenExpiresIn,
    });
  });

  refresh = asyncHandler(async (req: Request, res: Response) => {
    const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!raw) {
      throw new UnauthorizedError('Missing refresh token');
    }
    const result = await this.authService.refresh(raw, getRequestContext(req));
    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOptions(result.refreshExpiresAt));
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: result.accessTokenExpiresIn,
    });
  });

  logout = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const raw = (req.cookies?.[REFRESH_COOKIE] as string | undefined) ?? null;
    await this.authService.logout(
      req.user,
      raw,
      req.tokenMeta ?? null,
      getRequestContext(req),
    );
    res.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      path: '/api/auth',
    });
    res.status(204).send();
  });

  me = asyncHandler(async (req: Request, res: Response) => {
    res.json({ user: req.user });
  });
}
