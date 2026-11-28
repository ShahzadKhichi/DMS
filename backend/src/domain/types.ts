export type UserRole = 'admin' | 'user';

export type PermissionLevel = 'viewer' | 'editor';

export type EffectivePermission = 'owner' | PermissionLevel;

export type IntegrityStatus = 'unverified' | 'verified' | 'tampered';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: UserRole;
}

export interface RequestContext {
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
