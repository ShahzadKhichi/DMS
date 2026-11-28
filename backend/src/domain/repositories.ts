import type { Document } from '../entities/Document';
import type { DocumentPermission } from '../entities/DocumentPermission';
import type { User } from '../entities/User';
import type { EffectivePermission, IntegrityStatus, Paginated } from '../types';

export interface DocumentAccess {
  document: Document;
  effectivePermission: EffectivePermission;
  shareExpiresAt: Date | null;
}

export interface IUserRepository {
  create(user: User): Promise<void>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  updateLoginState(id: string, failedLoginAttempts: number, lockedUntil: Date | null): Promise<void>;
  updatePasswordHash(id: string, passwordHash: string): Promise<void>;
  setActive(id: string, isActive: boolean): Promise<void>;
  list(page: number, pageSize: number): Promise<User[]>;
  count(): Promise<number>;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedBy: string | null;
  userAgent: string | null;
  ip: string | null;
  createdAt: Date;
}

export interface IRefreshTokenRepository {
  create(record: RefreshTokenRecord): Promise<void>;
  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revoke(id: string, replacedBy?: string | null): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}

export interface IDocumentRepository {
  create(document: Document): Promise<void>;
  findById(id: string): Promise<Document | null>;
  listForUser(userId: string, scope: 'owned' | 'shared' | 'all'): Promise<DocumentAccess[]>;
  updateTitle(id: string, title: string): Promise<void>;
  updateIntegrityStatus(id: string, status: IntegrityStatus): Promise<void>;
  softDelete(id: string): Promise<void>;
  countByOwner(ownerId: string): Promise<number>;
  countAll(): Promise<number>;
}

export interface PermissionWithGrantee {
  permission: DocumentPermission;
  grantee: { id: string; email: string; username: string };
}

export interface IPermissionRepository {
  upsert(permission: DocumentPermission): Promise<DocumentPermission>;
  findById(id: string): Promise<DocumentPermission | null>;
  findActive(documentId: string, granteeId: string): Promise<DocumentPermission | null>;
  listByDocument(documentId: string): Promise<PermissionWithGrantee[]>;
  revoke(id: string): Promise<void>;
  revokeAllForDocument(documentId: string): Promise<void>;
  countActive(): Promise<number>;
}

export interface AuditEntryInput {
  eventType: string;
  actorId?: string | null;
  actorEmail?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
}

export interface AuditRecord {
  id: string;
  eventType: string;
  actorId: string | null;
  actorEmail: string | null;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
  prevHash: string;
  recordHash: string;
  createdAt: Date;
}

export interface AuditFilters {
  eventType?: string;
  actorId?: string;
  targetId?: string;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export interface IAuditRepository {
  append(entry: AuditEntryInput): Promise<AuditRecord>;
  list(filters: AuditFilters): Promise<Paginated<AuditRecord>>;
  listForTarget(targetType: string, targetId: string, limit: number): Promise<AuditRecord[]>;
  listAll(): Promise<AuditRecord[]>;
  count(): Promise<number>;
}

export interface IdempotencyRecord {
  userId: string;
  key: string;
  requestHash: string;
  statusCode: number | null;
  responseBody: unknown;
  expiresAt: Date;
}

export interface IIdempotencyRepository {
  find(userId: string, key: string): Promise<IdempotencyRecord | null>;
  tryInsert(userId: string, key: string, requestHash: string, expiresAt: Date): Promise<boolean>;
  complete(userId: string, key: string, statusCode: number, responseBody: unknown): Promise<void>;
  remove(userId: string, key: string): Promise<void>;
  deleteExpired(): Promise<void>;
}
