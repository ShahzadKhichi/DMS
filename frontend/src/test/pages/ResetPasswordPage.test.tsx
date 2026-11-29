import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResetPasswordPage } from '../../pages/ResetPasswordPage';

const api = vi.hoisted(() => ({ resetPassword: vi.fn() }));

vi.mock('../../api/client', () => ({ api }));

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('shows a server error when the HttpOnly reset session has expired', async () => {
    api.resetPassword.mockRejectedValue(new Error('Invalid or expired password reset session'));
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('img', { name: 'Secure password recovery illustration' })).toHaveAttribute(
      'src',
      '/illustrations/storyset-server.svg',
    );
    expect(screen.getByRole('list', { name: 'Password reset progress' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassword123' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'NewPassword123' } });
    fireEvent.click(screen.getByRole('button', { name: /save new password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/session/i);
    expect(api.resetPassword).toHaveBeenCalledWith('NewPassword123');
  });

  it('blocks mismatched passwords before making a reset request', async () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassword123' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'DifferentPassword123' } });
    fireEvent.click(screen.getByRole('button', { name: /save new password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The passwords do not match.');
    expect(api.resetPassword).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText('Confirm new password')).toHaveValue('DifferentPassword123'));
  });
});
