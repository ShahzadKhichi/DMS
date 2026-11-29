import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CreditsPage } from '../../pages/CreditsPage';

describe('CreditsPage', () => {
  it('provides attribution and source links for the Storyset illustrations', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <CreditsPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Credits and licenses' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '404 error illustration' })).toHaveAttribute(
      'href',
      'https://storyset.com/illustration/404-error/rafiki',
    );
    expect(screen.getByRole('link', { name: 'secure login illustration' })).toHaveAttribute(
      'href',
      'https://storyset.com/illustration/secure-login/rafiki',
    );
    expect(screen.getByRole('link', { name: 'documents illustration' })).toHaveAttribute(
      'href',
      'https://storyset.com/illustration/documents/rafiki',
    );
    expect(screen.getByRole('link', { name: 'upload illustration' })).toHaveAttribute(
      'href',
      'https://storyset.com/illustration/upload/rafiki',
    );
    expect(screen.getByRole('link', { name: 'teamwork illustration' })).toHaveAttribute(
      'href',
      'https://storyset.com/illustration/team-work/rafiki',
    );
    expect(screen.getByRole('link', { name: 'server illustration' })).toHaveAttribute(
      'href',
      'https://storyset.com/illustration/server/bro',
    );
    expect(screen.getByRole('link', { name: 'data extraction illustration' })).toHaveAttribute(
      'href',
      'https://storyset.com/illustration/data-extraction/rafiki',
    );
    expect(screen.getByRole('link', { name: 'Storyset terms' })).toHaveAttribute(
      'href',
      'https://storyset.com/terms',
    );
  });
});
