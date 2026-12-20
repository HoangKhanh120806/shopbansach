import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function LoadingScreen({ label = 'Đang tải...' }) {
  return (
    <div className="spinner-center">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function RequireAuth({ children }) {
  const { firebaseUser, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!firebaseUser) return <Navigate to="/login" replace />;
  return children;
}

export function RequireRole({ allowedRoles, children }) {
  const { firebaseUser, user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!firebaseUser) return <Navigate to="/login" replace />;
  if (!user || !allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
