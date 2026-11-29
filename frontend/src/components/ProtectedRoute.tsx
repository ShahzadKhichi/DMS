import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { User, UserRole } from '../types';

export function ProtectedRoute({
  user,
  requiredRole,
  children,
}: {
  user: User | null;
  requiredRole?: UserRole;
  children: ReactNode;
}) {
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export function GuestRoute({
  user,
  children,
}: {
  user: User | null;
  children: ReactNode;
}) {
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
