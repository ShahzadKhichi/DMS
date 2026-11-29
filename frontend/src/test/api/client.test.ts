import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, setAccessToken } from '../../api/client';

describe('authenticated API session handling', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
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
});
