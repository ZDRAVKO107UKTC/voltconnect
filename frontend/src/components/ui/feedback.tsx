import { AlertTriangle, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { ApiError } from '@/lib/api';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-interactive/70', className)} aria-hidden />;
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  const { t } = useTranslation();
  return <div className="space-y-2 p-1" role="status" aria-label={t('common.loading')}>{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div>;
}

export function EmptyState({ title, description, action, icon }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="vg-panel vg-grid flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-primary/30 bg-primary/8 text-primary [&_svg]:h-6 [&_svg]:w-6" aria-hidden>{icon ?? <Inbox />}</div>
      <p className="font-display text-lg font-semibold">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const msg = error instanceof ApiError ? error.message : t('common.error');
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-danger/25 bg-danger/5 p-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-danger/10 text-danger"><AlertTriangle className="h-5 w-5" aria-hidden /></div>
      <p className="text-sm font-medium">{msg}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2 flex items-center gap-2"><span className="h-px w-5 bg-primary" aria-hidden />{eyebrow}</p>}
        <h1 className="text-[1.75rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[2.375rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  default: 'border border-border bg-interactive/60 text-muted-foreground',
  green: 'border border-success/25 bg-success/8 text-success',
  blue: 'border border-info/25 bg-info/8 text-info',
  amber: 'border border-warning/25 bg-warning/8 text-warning',
  red: 'border border-danger/25 bg-danger/8 text-danger',
} as const;

export function StatCard({ label, value, hint, icon, tone = 'default' }: { label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: keyof typeof TONES }) {
  return (
    <div className="vg-panel group relative overflow-hidden p-5 transition-colors duration-200 hover:border-input">
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow leading-snug">{label}</p>
        {icon && <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-md [&_svg]:h-4 [&_svg]:w-4', TONES[tone])} aria-hidden>{icon}</span>}
      </div>
      <div className="num mt-3 text-[1.85rem] font-medium leading-none">{value}</div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-between gap-2 text-sm sm:justify-end" aria-label="pagination">
      <span className="text-muted-foreground tabular-nums">{t('common.page')} {page + 1} {t('common.of')} {totalPages}</span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onChange(page - 1)}><ChevronLeft className="h-4 w-4" aria-hidden />{t('common.previous')}</Button>
        <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => onChange(page + 1)}>{t('common.next')}<ChevronRight className="h-4 w-4" aria-hidden /></Button>
      </div>
    </nav>
  );
}
