export type UserRole = 'admin' | 'user';
export type Permission = 'owner' | 'viewer' | 'editor';
export type IntegrityStatus = 'unverified' | 'verified' | 'tampered';

export interface User {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  createdAt?: string;
}

export interface Document {
  id: string;
  ownerId: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  version: number;
  integrityStatus: IntegrityStatus;
  effectivePermission: Permission | null;
  shareExpiresAt: string | null;
  canEdit: boolean;
  canShare: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Share {
  id: string;
  documentId: string;
  grantee: { id: string; email: string; username: string };
  permission: Exclude<Permission, 'owner'>;
  status: 'active' | 'revoked' | 'expired';
  expiresAt: string | null;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AdminStats {
  users: number;
  documents: number;
  activeShares: number;
  auditEvents: number;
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
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiError extends Error {
  status: number;
}
