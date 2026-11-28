import { TokenService } from '../../src/infrastructure/security/TokenService';
import { UnauthorizedError } from '../../src/shared/errors';

describe('Auth entity - TokenService (JWT + refresh tokens)', () => {
  const tokens = new TokenService();
  const user = {
    id: '33333333-3333-4333-8333-333333333333',
    email: 'user@test.local',
    username: 'user',
    role: 'user' as const,
  };

  it('signs and verifies access tokens with a unique jti', () => {
    const first = tokens.signAccessToken(user);
    const second = tokens.signAccessToken(user);

    expect(first.jti).not.toBe(second.jti);
    const payload = tokens.verifyAccessToken(first.token);
    expect(payload.sub).toBe(user.id);
    expect(payload.role).toBe('user');
    expect(payload.jti).toBe(first.jti);
    expect(payload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it('rejects forged or malformed access tokens', () => {
    const forged = tokens.signAccessToken(user).token.replace(/\.[^.]+$/, '.forged');
    expect(() => tokens.verifyAccessToken(forged)).toThrow(UnauthorizedError);
    expect(() => tokens.verifyAccessToken('not-a-jwt')).toThrow(UnauthorizedError);
  });

  it('generates high-entropy refresh tokens stored only as hashes', () => {
    const refresh = tokens.generateRefreshToken();

    expect(refresh.raw.length).toBeGreaterThan(50);
    expect(refresh.hash).not.toBe(refresh.raw);
    expect(refresh.hash).toHaveLength(64);
    expect(tokens.hashRefreshToken(refresh.raw)).toBe(refresh.hash);
  });

  it('generates unique refresh tokens for every session', () => {
    const first = tokens.generateRefreshToken();
    const second = tokens.generateRefreshToken();

    expect(first.raw).not.toBe(second.raw);
    expect(first.hash).not.toBe(second.hash);
  });
});
