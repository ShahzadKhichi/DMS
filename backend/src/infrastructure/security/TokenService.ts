import { randomBytes, randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { injectable } from 'tsyringe';
import { env } from '../../config/env';
import type { UserRole } from '../../domain/types';
import { UnauthorizedError } from '../../shared/errors';
import { sha256Hex } from '../../shared/hash';

const ISSUER = 'secure-dms';
const AUDIENCE = 'secure-dms-web';

export interface AccessTokenPayload {
  sub: string;
  jti: string;
  role: UserRole;
  email: string;
  username: string;
  exp: number;
}

@injectable()
export class TokenService {
  signAccessToken(user: { id: string; email: string; username: string; role: UserRole }): {
    token: string;
    jti: string;
    expiresIn: number;
  } {
    const jti = randomUUID();
    const token = jwt.sign(
      { email: user.email, username: user.username, role: user.role },
      env.JWT_SECRET,
      {
        subject: user.id,
        jwtid: jti,
        expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
        issuer: ISSUER,
        audience: AUDIENCE,
      },
    );
    return { token, jti, expiresIn: env.ACCESS_TOKEN_TTL_SECONDS };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    let decoded: string | jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET, { issuer: ISSUER, audience: AUDIENCE });
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }
    if (typeof decoded === 'string' || !decoded.sub || !decoded.jti) {
      throw new UnauthorizedError('Invalid access token');
    }
    return {
      sub: decoded.sub,
      jti: decoded.jti,
      role: decoded.role as UserRole,
      email: String(decoded.email ?? ''),
      username: String(decoded.username ?? ''),
      exp: Number(decoded.exp ?? 0),
    };
  }

  generateRefreshToken(): { raw: string; hash: string } {
    const raw = randomBytes(48).toString('base64url');
    return { raw, hash: this.hashRefreshToken(raw) };
  }

  hashRefreshToken(raw: string): string {
    return sha256Hex(raw);
  }
}
