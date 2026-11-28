import { EntitySchema } from 'typeorm';
import { Document } from '../../entities/Document';
import { DocumentPermission } from '../../entities/DocumentPermission';
import { User } from '../../entities/User';
import type { AuditRecord, IdempotencyRecord, RefreshTokenRecord } from '../../domain/repositories';

export const UserEntity = new EntitySchema<User>({
  name: 'User',
  target: User,
  tableName: 'users',
  columns: {
    id: { type: 'uuid', primary: true },
    email: { type: 'text' },
    username: { type: 'text' },
    passwordHash: { name: 'password_hash', type: 'text' },
    role: { type: 'text', default: 'user' },
    publicKey: { name: 'public_key', type: 'text' },
    encryptedPrivateKey: { name: 'encrypted_private_key', type: 'text' },
    privateKeyIv: { name: 'private_key_iv', type: 'text' },
    privateKeyTag: { name: 'private_key_tag', type: 'text' },
    isActive: { name: 'is_active', type: 'boolean', default: true },
    failedLoginAttempts: { name: 'failed_login_attempts', type: 'integer', default: 0 },
    lockedUntil: { name: 'locked_until', type: 'timestamptz', nullable: true },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
    updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true },
  },
});
export const DocumentEntity = new EntitySchema<Document>({
  name: 'Document',
  target: Document,
  tableName: 'documents',
  columns: {
    id: { type: 'uuid', primary: true },
    ownerId: { name: 'owner_id', type: 'uuid' },
    title: { type: 'text' },
    originalFilename: { name: 'original_filename', type: 'text' },
    mimeType: { name: 'mime_type', type: 'text' },
    sizeBytes: {
      name: 'size_bytes',
      type: 'bigint',
      transformer: { to: (value: number) => value, from: (value: string | number) => Number(value) },
    },
    sha256: { type: 'text' },
    storagePath: { name: 'storage_path', type: 'text' },
    wrappedDek: { name: 'wrapped_dek', type: 'text' },
    dekIv: { name: 'dek_iv', type: 'text' },
    dekTag: { name: 'dek_tag', type: 'text' },
    signature: { type: 'text' },
    version: { type: 'integer', default: 1 },
    integrityStatus: { name: 'integrity_status', type: 'text', default: 'unverified' },
    isDeleted: { name: 'is_deleted', type: 'boolean', default: false },
    deletedAt: { name: 'deleted_at', type: 'timestamptz', nullable: true },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
    updatedAt: { name: 'updated_at', type: 'timestamptz', updateDate: true },
  },
});

export const DocumentPermissionEntity = new EntitySchema<DocumentPermission>({
  name: 'DocumentPermission',
  target: DocumentPermission,
  tableName: 'document_permissions',
  columns: {
    id: { type: 'uuid', primary: true },
    documentId: { name: 'document_id', type: 'uuid' },
    granteeId: { name: 'grantee_id', type: 'uuid' },
    permission: { type: 'text' },
    grantedBy: { name: 'granted_by', type: 'uuid' },
    expiresAt: { name: 'expires_at', type: 'timestamptz', nullable: true },
    revokedAt: { name: 'revoked_at', type: 'timestamptz', nullable: true },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
  uniques: [{ columns: ['documentId', 'granteeId'] }],
});

export class RefreshTokenEntity implements RefreshTokenRecord {
  id!: string;
  userId!: string;
  tokenHash!: string;
  expiresAt!: Date;
  revokedAt!: Date | null;
  replacedBy!: string | null;
  userAgent!: string | null;
  ip!: string | null;
  createdAt!: Date;
}

export const RefreshTokenSchema = new EntitySchema<RefreshTokenEntity>({
  name: 'RefreshToken',
  target: RefreshTokenEntity,
  tableName: 'refresh_tokens',
  columns: {
    id: { type: 'uuid', primary: true },
    userId: { name: 'user_id', type: 'uuid' },
    tokenHash: { name: 'token_hash', type: 'text', unique: true },
    expiresAt: { name: 'expires_at', type: 'timestamptz' },
    revokedAt: { name: 'revoked_at', type: 'timestamptz', nullable: true },
    replacedBy: { name: 'replaced_by', type: 'uuid', nullable: true },
    userAgent: { name: 'user_agent', type: 'text', nullable: true },
    ip: { type: 'text', nullable: true },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});

export class AuditLogEntity implements AuditRecord {
  id!: string;
  eventType!: string;
  actorId!: string | null;
  actorEmail!: string | null;
  targetType!: string | null;
  targetId!: string | null;
  metadata!: Record<string, unknown>;
  ip!: string | null;
  userAgent!: string | null;
  prevHash!: string;
  recordHash!: string;
  createdAt!: Date;
}

export const AuditLogSchema = new EntitySchema<AuditLogEntity>({
  name: 'AuditLog',
  target: AuditLogEntity,
  tableName: 'audit_logs',
  columns: {
    id: { type: 'bigint', primary: true, generated: 'increment' },
    eventType: { name: 'event_type', type: 'text' },
    actorId: { name: 'actor_id', type: 'uuid', nullable: true },
    actorEmail: { name: 'actor_email', type: 'text', nullable: true },
    targetType: { name: 'target_type', type: 'text', nullable: true },
    targetId: { name: 'target_id', type: 'text', nullable: true },
    metadata: { type: 'jsonb', default: () => "'{}'::jsonb" },
    ip: { type: 'text', nullable: true },
    userAgent: { name: 'user_agent', type: 'text', nullable: true },
    prevHash: { name: 'prev_hash', type: 'text' },
    recordHash: { name: 'record_hash', type: 'text', unique: true },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});

export class IdempotencyEntity implements IdempotencyRecord {
  userId!: string;
  key!: string;
  requestHash!: string;
  statusCode!: number | null;
  responseBody!: unknown;
  expiresAt!: Date;
  createdAt!: Date;
}

export const IdempotencySchema = new EntitySchema<IdempotencyEntity>({
  name: 'IdempotencyKey',
  target: IdempotencyEntity,
  tableName: 'idempotency_keys',
  columns: {
    userId: { name: 'user_id', type: 'uuid', primary: true },
    key: { type: 'text', primary: true },
    requestHash: { name: 'request_hash', type: 'text' },
    statusCode: { name: 'status_code', type: 'integer', nullable: true },
    responseBody: { name: 'response_body', type: 'jsonb', nullable: true },
    expiresAt: { name: 'expires_at', type: 'timestamptz' },
    createdAt: { name: 'created_at', type: 'timestamptz', createDate: true },
  },
});
