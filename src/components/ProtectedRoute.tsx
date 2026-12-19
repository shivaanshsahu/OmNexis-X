import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import type { AuthSession } from '../types/ui';
import { LoadingState } from './LoadingState';

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: Array<AuthSession['role']>;
  children: ReactNode;
}) {
  const { session, loadingAuth } = useAuth();
  const location = useLocation();

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <LoadingState cards={3} />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(session.role)) {
    const home =
      session.role === 'CITIZEN'
        ? '/citizen'
        : session.role === 'DEPARTMENT_OFFICIAL'
          ? '/department'
          : '/admin';
    return <Navigate to={home} replace />;
  }

  return <>{children}</>;
}
