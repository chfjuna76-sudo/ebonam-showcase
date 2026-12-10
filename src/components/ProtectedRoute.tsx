import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';

interface Props {
  children: ReactNode;
  /** Hanya admin (pengelola penuh). */
  requireAdmin?: boolean;
  /** Admin atau guru (staf yang boleh memantau & berkomentar). */
  requireStaff?: boolean;
  requireStudent?: boolean;
}

export default function ProtectedRoute({
  children,
  requireAdmin,
  requireStaff,
  requireStudent,
}: Props) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to={user.role === 'guru' ? '/admin' : '/dashboard'} replace />;
  }

  if (requireStaff && user.role !== 'admin' && user.role !== 'guru') {
    return <Navigate to="/dashboard" replace />;
  }

  if (requireStudent && user.role !== 'student') {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
}
