import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LandingPage } from '../../pages/LandingPage';

describe('LandingPage', () => {
  it('explains the product and routes visitors to signup or sign in', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { level: 1, name: /your documents/i })).toHaveTextContent('under your control.');
    expect(within(screen.getByRole('navigation', { name: 'Account navigation' }))
      .getByRole('link', { name: /get started/i })).toHaveAttribute('href', '/signup');
    expect(within(screen.getByRole('navigation', { name: 'Account navigation' }))
      .getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Footer navigation' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /security that feels simple/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /ready when you are/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /questions, answered/i })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Main navigation' }))
      .getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '#faq');
    expect(screen.getByText(/recovery sessions expire automatically/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Secure digital infrastructure' })).toHaveAttribute(
      'src',
      '/illustrations/storyset-server.svg',
    );
    expect(screen.getByRole('img', { name: 'Documents organized in a workspace' })).toHaveAttribute(
      'src',
      '/illustrations/storyset-documents.svg',
    );
    expect(screen.queryByRole('link', { name: /credits/i })).not.toBeInTheDocument();
  });
});
