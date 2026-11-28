import type { AuthUser } from '../domain/types';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      tokenMeta?: { jti: string; exp: number };
    }
  }
}

export {};
