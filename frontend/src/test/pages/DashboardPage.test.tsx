import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '../../pages/DashboardPage';

const auth = vi.hoisted(() => ({
  user: {
    id: 'user-1',
    email: 'user@example.com',
    username: 'vaultuser',
    role: 'user' as const,
  },
  signOut: vi.fn(),
}));

const api = vi.hoisted(() => ({
  documents: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../api/client', () => ({ api }));

describe('DashboardPage mobile and empty states', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.documents.mockResolvedValue({ documents: [] });
  });

  afterEach(cleanup);

  it('lets mobile users switch document scopes', async () => {
    render(<DashboardPage />);
    const navigation = screen.getByRole('navigation', { name: 'Mobile workspace navigation' });

    fireEvent.click(within(navigation).getByRole('button', { name: 'Shared with me' }));

    await waitFor(() => expect(api.documents).toHaveBeenLastCalledWith('shared'));
    expect(await screen.findByRole('heading', { name: 'Shared with me' })).toBeInTheDocument();
  });

  it('shows a themed illustration and truthful at-rest encryption status for an empty vault', async () => {
    render(<DashboardPage />);

    expect(screen.getByRole('img', { name: 'Upload files into your secure workspace' })).toHaveAttribute(
      'src',
      '/illustrations/storyset-upload.svg',
    );
    expect(await screen.findByText('Your vault is ready')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /documents organized in your vault/i })).toHaveAttribute(
      'src',
      '/illustrations/storyset-documents.svg',
    );
    expect(screen.getByText('Encrypted at rest')).toBeInTheDocument();
    expect(screen.queryByText(/end-to-end/i)).not.toBeInTheDocument();
  });
});
