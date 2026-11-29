import type {
  AdminStats,
  AdminUser,
  ApiError,
  AuditRecord,
  Document,
  Paginated,
  Share,
  User,
} from '../types';

const API_URL = '/api';
let accessToken: string | null = null;
let sessionRefresh: Promise<{ user: User; accessToken: string }> | null = null;
let sessionExpiredHandler: (() => void) | null = null;
localStorage.removeItem('securevault_access_token');
const authEndpointsWithoutRefresh = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/register/verify',
  '/auth/password/forgot',
  '/auth/password/verify',
  '/auth/password/reset',
  '/auth/refresh',
]);

export function setAccessToken(token: string | null): void {
  accessToken = token;
  localStorage.removeItem('securevault_access_token');
}

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

function refreshSession(): Promise<{ user: User; accessToken: string }> {
  if (!sessionRefresh) {
    sessionRefresh = request<{ user: User; accessToken: string }>(
      '/auth/refresh',
      { method: 'POST' },
      false,
    ).finally(() => {
      sessionRefresh = null;
    });
  }
  return sessionRefresh;
}

async function fetchWithSession(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && retry && !authEndpointsWithoutRefresh.has(path)) {
    let refreshed: { user: User; accessToken: string };
    try {
      refreshed = await refreshSession();
    } catch (reason) {
      if (reason instanceof Error && 'status' in reason && reason.status === 401) {
        setAccessToken(null);
        sessionExpiredHandler?.();
      }
      throw reason;
    }
    setAccessToken(refreshed.accessToken);
    return fetchWithSession(path, init, false);
  }

  return response;
}

async function responseError(response: Response, action: string): Promise<ApiError> {
  let message = `${action} (${response.status})`;
  try {
    const body = await response.json() as { error?: { message?: string } };
    message = body.error?.message ?? message;
  } catch {
    // Keep the HTTP status as the actionable fallback when the response isn't JSON.
  }
  const error = new Error(message) as ApiError;
  error.status = response.status;
  return error;
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const response = await fetchWithSession(path, init, retry);

  if (!response.ok) {
    throw await responseError(response, 'Request failed');
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  refreshSession,
  async login(email: string, password: string) {
    return request<{ user: User; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  async register(email: string, username: string, password: string) {
    return request<{ email: string; message: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, username, password }),
    });
  },
  verifyRegistration: (email: string, code: string) =>
    request<{ user: User; accessToken: string }>('/auth/register/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  requestPasswordReset: (email: string) =>
    request<{ message: string }>('/auth/password/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyPasswordReset: (email: string, code: string) =>
    request<{ verified: boolean }>('/auth/password/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  resetPassword: (newPassword: string) =>
    request<void>('/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),
  me: () => request<{ user: User }>('/auth/me'),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  documents: (scope: 'all' | 'owned' | 'shared' = 'all') =>
    request<{ documents: Document[] }>(`/documents?scope=${scope}`),
  upload: (file: File, title: string) => {
    const form = new FormData();
    form.set('title', title);
    form.set('file', file);
    return request<{ document: Document }>('/documents', {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: form,
    });
  },
  download: async (id: string, filename: string) => {
    const response = await fetchWithSession(`/documents/${id}/download`);
    if (!response.ok) {
      throw await responseError(response, 'Download failed');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = Object.assign(document.createElement('a'), { href: url, download: filename });
    anchor.click();
    URL.revokeObjectURL(url);
  },
  verify: (id: string) =>
    request<{ verification: { ok: boolean; reason: string | null } }>(`/documents/${id}/verify`, { method: 'POST' }),
  documentAudit: (id: string) =>
    request<{ items: AuditRecord[] }>(`/documents/${id}/audit`),
  rename: (id: string, title: string) =>
    request<{ document: Document }>(`/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),
  remove: (id: string) => request<void>(`/documents/${id}`, { method: 'DELETE' }),
  shares: (id: string) => request<{ shares: Share[] }>(`/documents/${id}/shares`),
  createShare: (id: string, granteeEmail: string, permission: 'viewer' | 'editor') =>
    request<{ share: Share }>(`/documents/${id}/shares`, {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ granteeEmail, permission }),
    }),
  revokeShare: (documentId: string, shareId: string) =>
    request<void>(`/documents/${documentId}/shares/${shareId}`, { method: 'DELETE' }),
  adminStats: () => request<{ stats: AdminStats }>('/admin/stats'),
  adminUsers: (page: number, pageSize = 10) =>
    request<Paginated<AdminUser>>(`/admin/users?page=${page}&pageSize=${pageSize}`),
  setUserActive: (id: string, isActive: boolean) =>
    request<void>(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  auditEvents: (page: number, pageSize = 10, eventType = '') => {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (eventType.trim()) query.set('eventType', eventType.trim());
    return request<Paginated<AuditRecord>>(`/admin/audit?${query.toString()}`);
  },
  verifyAuditChain: () =>
    request<{ verification: { valid: boolean; checked: number; brokenAtId: string | null } }>('/admin/audit/verify', {
      method: 'POST',
    }),
};
