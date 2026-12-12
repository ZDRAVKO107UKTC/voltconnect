import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/types';
import { EmptyState } from '@/components/ui/feedback';
import { ShieldAlert } from 'lucide-react';

/** UX guard only – every permission is enforced again by the backend. */
export function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user, ready, hasRole } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !hasRole(...roles)) return <EmptyState icon={<ShieldAlert className="h-6 w-6" />} title={t('errors.forbidden')} />;
  return <Outlet />;
}
