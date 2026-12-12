import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import type { Notification, Page } from '@/lib/types';

export default function Notifications() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ['notifications', 'list', page], queryFn: () => api<Page<Notification>>('/notifications', { query: { page, size: 20 } }) });
  const done = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const read = useMutation({ mutationFn: (id: number) => api(`/notifications/${id}/read`, { method: 'POST' }), onSuccess: done });
  const readAll = useMutation({ mutationFn: () => api('/notifications/read-all', { method: 'POST' }), onSuccess: done });
  return (
    <div className="space-y-6">
      <PageHeader title={t('notifications.title')} actions={<Button variant="outline" loading={readAll.isPending} onClick={() => readAll.mutate()}><CheckCheck className="h-4 w-4" />{t('notifications.markAll')}</Button>} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.content.length ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title={t('notifications.empty')} />
      ) : (
        <Card>
          <ul className="divide-y">
            {q.data.content.map((n) => (
              <li key={n.id} className={`flex gap-3 p-4 ${n.read ? '' : 'bg-primary/5'}`}>
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-primary'}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.message}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{dateTime(n.createdAt)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {n.link && <Button size="sm" variant="outline" asChild><Link to={n.link} onClick={() => !n.read && read.mutate(n.id)}>{t('common.details')}</Link></Button>}
                  {!n.read && <Button size="sm" variant="ghost" onClick={() => read.mutate(n.id)}>{t('notifications.markRead')}</Button>}
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={q.data.page} totalPages={q.data.totalPages} onChange={setPage} />
        </Card>
      )}
    </div>
  );
}
