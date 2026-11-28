import { PasswordService } from '../../src/infrastructure/crypto/PasswordService';
import { TokenService } from '../../src/infrastructure/security/TokenService';
import { UnauthorizedError } from '../../src/shared/errors';

describe('PasswordService (bcrypt)', () => {
  const passwords = new PasswordService();

  it('hashes passwords with bcrypt and verifies them', async () => {
    const hash = await passwords.hash('Password12345');

    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(hash).not.toContain('Password12345');
    await expect(passwords.verify(hash, 'Password12345')).resolves.toBe(true);
    await expect(passwords.verify(hash, 'WrongPassword123')).resolves.toBe(false);
  });

  it('produces a different salt for the same password', async () => {
    const [first, second] = await Promise.all([
      passwords.hash('Password12345'),
      passwords.hash('Password12345'),
    ]);
    expect(first).not.toBe(second);
  });
});

describe('TokenService (JWT + refresh tokens)', () => {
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
});
