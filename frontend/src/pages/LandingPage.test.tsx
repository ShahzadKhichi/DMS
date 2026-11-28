import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('explains the product and routes visitors to signup or sign in', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /your documents/i })).toHaveTextContent('under your control.');
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/signup');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('img', { name: 'Secure digital infrastructure' })).toHaveAttribute(
      'src',
      '/illustrations/storyset-server.svg',
    );
    expect(screen.queryByRole('link', { name: /credits/i })).not.toBeInTheDocument();
  });
});
