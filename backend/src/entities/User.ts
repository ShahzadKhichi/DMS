import type { UserRole } from '../types';

export class User {
  constructor(
    public readonly id: string,
    public readonly email: string,
    public readonly username: string,
    public readonly passwordHash: string,
    public readonly role: UserRole,
    public readonly publicKey: string,
    public readonly encryptedPrivateKey: string,
    public readonly privateKeyIv: string,
    public readonly privateKeyTag: string,
    public readonly isActive: boolean,
    public readonly failedLoginAttempts: number,
    public readonly lockedUntil: Date | null,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  get isAdmin(): boolean {
    return this.role === 'admin';
  }

  isLocked(now: Date = new Date()): boolean {
    return this.lockedUntil !== null && this.lockedUntil.getTime() > now.getTime();
  }

  toPublic() {
    return {
      id: this.id,
      email: this.email,
      username: this.username,
      role: this.role,
      createdAt: this.createdAt,
    };
  }
}
