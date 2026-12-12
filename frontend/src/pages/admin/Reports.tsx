import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/form';
import { LoadingRows, PageHeader, Pagination, StatCard } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { AnalyticsFilters, defaultFilter } from '@/components/admin/AnalyticsFilters';
import { ExportButtons } from '@/components/admin/ExportButtons';
import { ReceiptButton, PAY_VARIANT } from '@/pages/customer/PaymentHistory';
import { api } from '@/lib/api';
import { dateTime, money, num } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { toQuery, type Overview, type TimePoint } from '@/lib/analytics';
import type { Page, Payment } from '@/lib/types';

export default function Reports() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [f, setF] = useState(defaultFilter(365));
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [refundId, setRefundId] = useState<number | null>(null);
  const q = toQuery(f);
  const ov = useQuery({ queryKey: ['analytics', 'overview', q], queryFn: () => api<Overview>('/analytics/overview', { query: q }) });
  const months = useQuery({ queryKey: ['analytics', 'timeline', q, 'month'], queryFn: () => api<TimePoint[]>('/analytics/timeline', { query: { ...q, granularity: 'month' } }) });
  const pays = useQuery({ queryKey: ['payments', 'all', status, page], queryFn: () => api<Page<Payment>>('/payments/all', { query: { status, page, size: 15 } }) });
  const refund = useMutation({
    mutationFn: (id: number) => api(`/payments/${id}/refund`, { method: 'POST' }),
    onSuccess: () => { toast.success(t('payments.refunded')); setRefundId(null); void qc.invalidateQueries({ queryKey: ['payments'] }); },
    onError: (e) => { toast.error(errorMessage(e, t)); setRefundId(null); },
  });
  const o = ov.data;
  const vatRate = 0.2;
  return (
    <div className="space-y-6">
      <PageHeader title={t('reports.title')} description={t('payments.demoMode')} />
      <AnalyticsFilters value={f} onChange={setF} />
      {o && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t('reports.gross')} value={money(o.revenuePeriod)} tone="green" />
          <StatCard label={t('reports.net')} value={money(o.revenuePeriod / (1 + vatRate))} hint={t('reports.vatNote')} />
          <StatCard label={t('reports.vat')} value={money(o.revenuePeriod - o.revenuePeriod / (1 + vatRate))} />
          <StatCard label={t('reports.avgTicket')} value={money(o.sessionsPeriod ? o.revenuePeriod / o.sessionsPeriod : 0)} hint={`${o.sessionsPeriod} ${t('dashboard.sessions').toLowerCase()}`} tone="amber" />
        </div>
      )}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">{t('reports.monthly')}</CardTitle><ExportButtons report="revenue" filter={f} /></CardHeader>
        <CardContent className="p-0">
          {months.isLoading ? <LoadingRows /> : (
            <Table>
              <THead><Tr><Th>{t('dashboard.period')}</Th><Th className="text-right">{t('dashboard.sessions')}</Th><Th className="text-right">kWh</Th><Th className="text-right">{t('reports.net')}</Th><Th className="text-right">{t('reports.gross')}</Th></Tr></THead>
              <TBody>{months.data?.map((m) => (
                <Tr key={m.period}><Td>{m.period}</Td><Td className="text-right tabular-nums">{m.sessions}</Td><Td className="text-right tabular-nums">{num(m.energyKwh, 0)}</Td>
                  <Td className="text-right tabular-nums">{money(m.revenue / (1 + vatRate))}</Td><Td className="text-right font-medium tabular-nums">{money(m.revenue)}</Td></Tr>
              ))}</TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">{t('reports.payments')}</CardTitle>
          <div className="flex gap-2">
            <Select aria-label={t('common.status')} className="h-8 w-auto text-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
              <option value="">{t('reports.allStatuses')}</option>{(['SUCCEEDED', 'PENDING', 'FAILED', 'REFUNDED'] as const).map((s) => <option key={s} value={s}>{t(`payments.status.${s}`)}</option>)}
            </Select>
            <ExportButtons report="stations" filter={f} />
          </div></CardHeader>
        <CardContent className="p-0">
          {pays.isLoading ? <LoadingRows /> : (
            <>
              <Table>
                <THead><Tr><Th>{t('common.date')}</Th><Th>{t('payments.invoice')}</Th><Th>{t('common.station')}</Th><Th className="text-right">{t('payments.amount')}</Th><Th>{t('common.status')}</Th><Th /></Tr></THead>
                <TBody>{pays.data?.content.map((p) => (
                  <Tr key={p.id}><Td className="whitespace-nowrap">{dateTime(p.createdAt)}</Td><Td className="font-mono text-xs">{p.invoiceNumber ?? '—'}</Td><Td>{p.stationName}</Td>
                    <Td className="text-right tabular-nums">{money(p.amount, p.currency)}</Td><Td><Badge variant={PAY_VARIANT[p.status]}>{t(`payments.status.${p.status}`)}</Badge></Td>
                    <Td className="space-x-1 whitespace-nowrap text-right"><ReceiptButton p={p} />{p.status === 'SUCCEEDED' && <Button size="sm" variant="ghost" onClick={() => setRefundId(p.id)}>{t('payments.refund')}</Button>}</Td></Tr>
                ))}</TBody>
              </Table>
              {pays.data && <Pagination page={pays.data.page} totalPages={pays.data.totalPages} onChange={setPage} />}
            </>
          )}
        </CardContent>
      </Card>
      <ConfirmDialog open={refundId !== null} onOpenChange={(o2) => !o2 && setRefundId(null)} title={t('payments.refund')} description={t('payments.refundConfirm')}
        destructive loading={refund.isPending} onConfirm={() => refundId && refund.mutate(refundId)} />
    </div>
  );
}
