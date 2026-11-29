import type { RequestHandler } from 'express';
import { env } from '../config';
import { ForbiddenError } from '../shared/errors';

export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && origin !== env.CORS_ORIGIN) {
    next(new ForbiddenError('Cross-origin authenticated requests are not allowed'));
    return;
  }
  next();
};
