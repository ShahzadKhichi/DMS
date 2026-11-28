import type { AuthUser } from './index';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      tokenMeta?: { jti: string; exp: number };
    }
  }
}

export {};
