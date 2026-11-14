import { Navigate } from 'react-router-dom';

export default function AdminRoute({ children }: { children: React.ReactNode }) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = user.roles?.some((r: any) => r.name === 'super_admin');

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
