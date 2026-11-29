import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, setAccessToken, setSessionExpiredHandler } from '../../api/client';

describe('authenticated API session handling', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    setAccessToken(null);
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    setAccessToken(null);
    setSessionExpiredHandler(null);
    vi.unstubAllGlobals();
  });

  it('keeps bearer access tokens in memory rather than persistent browser storage', () => {
    localStorage.setItem('securevault_access_token', 'legacy-persisted-token');
    setAccessToken('short-lived-access-token');

    expect(localStorage.getItem('securevault_access_token')).toBeNull();
  });

  it('restores a session through the HttpOnly refresh cookie', async () => {
    fetchMock.mockResolvedValue(new Response(
      JSON.stringify({
        user: { id: 'user-1', email: 'user@example.com', username: 'vaultuser', role: 'user' },
        accessToken: 'new-short-lived-access-token',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ));

    await api.refreshSession();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/refresh',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });

  it('refreshes an expired session before retrying a protected document download', async () => {
    setAccessToken('expired-access-token');
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'Expired token' } }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        user: { id: 'user-1', email: 'user@example.com', username: 'vaultuser', role: 'user' },
        accessToken: 'refreshed-access-token',
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'Download unavailable' } }), { status: 500 }));

    await expect(api.download('document-1', 'report.pdf')).rejects.toThrow('Download unavailable');

    expect(fetchMock.mock.calls[0][0]).toBe('/api/documents/document-1/download');
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('include');
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization'))
      .toBe('Bearer expired-access-token');
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/auth/refresh',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(fetchMock.mock.calls[2][0]).toBe('/api/documents/document-1/download');
    expect(fetchMock.mock.calls[2][1]?.credentials).toBe('include');
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Authorization'))
      .toBe('Bearer refreshed-access-token');
  });

  it('clears the frontend session when the refresh cookie is rejected', async () => {
    const onExpired = vi.fn();
    setAccessToken('expired-access-token');
    setSessionExpiredHandler(onExpired);
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'Expired token' } }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'Session expired' } }), { status: 401 }));

    await expect(api.documents()).rejects.toThrow('Session expired');

    expect(onExpired).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
