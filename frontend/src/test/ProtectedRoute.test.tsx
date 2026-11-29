import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { GuestRoute, ProtectedRoute } from '../components/ProtectedRoute';
import type { User } from '../types';

const member: User = {
  id: 'member-1',
  email: 'member@example.com',
  username: 'member',
  role: 'user',
};

const administrator: User = {
  ...member,
  id: 'admin-1',
  email: 'admin@example.com',
  username: 'admin',
  role: 'admin',
};

function CurrentPath() {
  const location = useLocation();
  return <output>{location.pathname}</output>;
}

function renderProtectedPath(path: string, user: User | null, requiredRole?: User['role']) {
  render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <CurrentPath />
      <Routes>
        <Route
          path="/dashboard"
          element={(
            <ProtectedRoute user={user}>
              <h1>Private workspace</h1>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin"
          element={(
            <ProtectedRoute user={user} requiredRole={requiredRole}>
              <h1>Admin console</h1>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/login"
          element={(
            <GuestRoute user={user}>
              <h1>Sign in</h1>
            </GuestRoute>
          )}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  afterEach(cleanup);

  it.each(['/dashboard', '/admin'])('redirects signed-out visitors from %s to sign-in', (path) => {
    renderProtectedPath(path, null, path === '/admin' ? 'admin' : undefined);

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('/login')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /private workspace|admin console/i })).not.toBeInTheDocument();
  });

  it('sends a signed-in non-admin away from the admin console', () => {
    renderProtectedPath('/admin', member, 'admin');

    expect(screen.getByRole('heading', { name: 'Private workspace' })).toBeInTheDocument();
    expect(screen.getByText('/dashboard')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Admin console' })).not.toBeInTheDocument();
  });

  it('allows an administrator to open the admin console', () => {
    renderProtectedPath('/admin', administrator, 'admin');

    expect(screen.getByRole('heading', { name: 'Admin console' })).toBeInTheDocument();
  });

  it('redirects an authenticated visitor away from the login URL', () => {
    renderProtectedPath('/login', member);

    expect(screen.getByRole('heading', { name: 'Private workspace' })).toBeInTheDocument();
    expect(screen.getByText('/dashboard')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument();
  });
});
