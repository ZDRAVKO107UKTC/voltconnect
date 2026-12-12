import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { dateTime, time } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { Page, Reservation, ReservationStatus } from '@/lib/types';

export const RES_VARIANT: Record<ReservationStatus, BadgeVariant> = { CONFIRMED: 'info', ACTIVE: 'success', COMPLETED: 'muted', CANCELLED: 'muted', EXPIRED: 'warning' };

export default function MyReservations() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [cancelId, setCancelId] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['reservations', page], queryFn: () => api<Page<Reservation>>('/reservations', { query: { page, size: 15 } }) });
  const cancel = useMutation({
    mutationFn: (id: number) => api(`/reservations/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => { toast.success(t('reservation.cancelled')); setCancelId(null); void qc.invalidateQueries({ queryKey: ['reservations'] }); },
    onError: (e) => { toast.error(errorMessage(e, t)); setCancelId(null); },
  });
  return (
    <div className="space-y-6">
      <PageHeader title={t('reservation.my')} actions={<Button asChild><Link to="/map">{t('landing.findStation')}</Link></Button>} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.content.length ? (
        <EmptyState icon={<CalendarClock className="h-6 w-6" />} title={t('reservation.empty')} action={<Button asChild><Link to="/map">{t('session.findStation')}</Link></Button>} />
      ) : (
        <Card>
          <Table>
            <THead><Tr><Th>{t('common.station')}</Th><Th>{t('common.connector')}</Th><Th>{t('common.date')}</Th><Th>{t('common.status')}</Th><Th className="text-right">{t('common.actions')}</Th></Tr></THead>
            <TBody>{q.data.content.map((r) => (
              <Tr key={r.id}>
                <Td><Link to={`/stations/${r.stationId}`} className="font-medium hover:text-primary">{r.stationName}</Link><p className="text-xs text-muted-foreground">{r.city}</p></Td>
                <Td>#{r.connectorNumber} · {r.connectorType}</Td>
                <Td className="whitespace-nowrap">{dateTime(r.startTime)} – {time(r.endTime)}</Td>
                <Td><Badge variant={RES_VARIANT[r.status]}>{t(`reservation.status.${r.status}`)}</Badge></Td>
                <Td className="text-right">{r.status === 'CONFIRMED' && <Button size="sm" variant="outline" onClick={() => setCancelId(r.id)}>{t('reservation.cancel')}</Button>}</Td>
              </Tr>
            ))}</TBody>
          </Table>
          <Pagination page={q.data.page} totalPages={q.data.totalPages} onChange={setPage} />
        </Card>
      )}
      <ConfirmDialog open={cancelId !== null} onOpenChange={(o) => !o && setCancelId(null)} title={t('reservation.cancel')} description={t('reservation.cancelConfirm')}
        destructive loading={cancel.isPending} onConfirm={() => cancelId && cancel.mutate(cancelId)} />
    </div>
  );
}
