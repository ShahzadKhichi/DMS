import type { PermissionLevel } from '../types';

export class DocumentPermission {
  constructor(
    public readonly id: string,
    public readonly documentId: string,
    public readonly granteeId: string,
    public readonly permission: PermissionLevel,
    public readonly grantedBy: string,
    public readonly expiresAt: Date | null,
    public readonly revokedAt: Date | null,
    public readonly createdAt: Date,
  ) {}

  isActive(now: Date = new Date()): boolean {
    if (this.revokedAt !== null) {
      return false;
    }
    return this.expiresAt === null || this.expiresAt.getTime() > now.getTime();
  }
}
