import type { RequestHandler } from 'express';
import { container } from 'tsyringe';
import type { IUserRepository } from '../../../domain/repositories';
import { RedisService } from '../../../infrastructure/cache/RedisService';
import { TokenService } from '../../../infrastructure/security/TokenService';
import { asyncHandler } from '../../../shared/asyncHandler';
import { ForbiddenError, UnauthorizedError } from '../../../shared/errors';

export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing bearer token');
  }

  const tokens = container.resolve(TokenService);
  const redis = container.resolve(RedisService);
  const users = container.resolve<IUserRepository>('IUserRepository');

  const token = header.slice('Bearer '.length).trim();
  const payload = tokens.verifyAccessToken(token);

  if (await redis.isDenylisted(payload.jti)) {
    throw new UnauthorizedError('Access token has been revoked');
  }

  const user = await users.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new UnauthorizedError('Account is not active');
  }

  req.user = { id: user.id, email: user.email, username: user.username, role: user.role };
  req.tokenMeta = { jti: payload.jti, exp: payload.exp };
  next();
});

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'admin') {
    return next(new ForbiddenError('Administrator privileges required'));
  }
  next();
};
