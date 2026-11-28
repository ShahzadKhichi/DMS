import { User } from '../../src/domain/entities/User';
import { PasswordService } from '../../src/infrastructure/crypto/PasswordService';

function makeUser(overrides: Partial<{
  role: 'admin' | 'user';
  isActive: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
}> = {}): User {
  return new User(
    '11111111-1111-4111-8111-111111111111',
    'user@test.local',
    'testuser',
    '$2b$10$abcdefghijklmnopqrstuv',
    overrides.role ?? 'user',
    'public-key',
    'encrypted-private-key',
    'iv',
    'tag',
    overrides.isActive ?? true,
    overrides.failedLoginAttempts ?? 0,
    overrides.lockedUntil ?? null,
    new Date('2026-01-01T00:00:00.000Z'),
    new Date('2026-01-01T00:00:00.000Z'),
  );
}

describe('User entity', () => {
  it('exposes only non-sensitive fields in its public representation', () => {
    const user = makeUser();
    const publicUser = user.toPublic();

    expect(publicUser).toEqual({
      id: user.id,
      email: 'user@test.local',
      username: 'testuser',
      role: 'user',
      createdAt: user.createdAt,
    });
    expect(JSON.stringify(publicUser)).not.toContain('private-key');
    expect(JSON.stringify(publicUser)).not.toContain('$2b$');
  });

  it('identifies administrator accounts', () => {
    expect(makeUser({ role: 'admin' }).isAdmin).toBe(true);
    expect(makeUser({ role: 'user' }).isAdmin).toBe(false);
  });

  it('reports a locked account until the lock expires', () => {
    const lockedUntil = new Date('2026-06-01T12:00:00.000Z');

    expect(makeUser({ lockedUntil }).isLocked(new Date('2026-06-01T11:59:00.000Z'))).toBe(true);
    expect(makeUser({ lockedUntil }).isLocked(new Date('2026-06-01T12:01:00.000Z'))).toBe(false);
    expect(makeUser().isLocked()).toBe(false);
  });
});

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
