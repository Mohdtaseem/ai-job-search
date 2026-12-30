import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spinner } from '@/components/common/feedback';
import { useAuth } from '@/contexts/auth-context';

export function RequireAuth() {
  const { session, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <Spinner fullPage label="Checking your session…" />;
  }
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

export function RedirectIfAuthenticated() {
  const { session, initializing } = useAuth();
  if (initializing) {
    return <Spinner fullPage label="Loading…" />;
  }
  if (session) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
}
