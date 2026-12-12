import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FileDown, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { EmptyState, ErrorState, LoadingRows, PageHeader, Pagination } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api, download } from '@/lib/api';
import { dateTime, money, num } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { Page, Payment } from '@/lib/types';

export const PAY_VARIANT: Record<Payment['status'], BadgeVariant> = { PENDING: 'warning', SUCCEEDED: 'success', FAILED: 'danger', REFUNDED: 'muted' };

export function ReceiptButton({ p }: { p: Payment }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  if (!p.invoiceNumber) return null;
  return (
    <Button size="sm" variant="outline" loading={busy} onClick={async () => {
      setBusy(true);
      try { await download(`/payments/${p.id}/receipt`, undefined, `${p.invoiceNumber}.pdf`); } catch (e) { toast.error(errorMessage(e, t)); } finally { setBusy(false); }
    }}><FileDown className="h-3.5 w-3.5" />{t('payments.receipt')}</Button>
  );
}

export default function PaymentHistory() {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ['payments', 'mine', page], queryFn: () => api<Page<Payment>>('/payments', { query: { page, size: 20 } }) });
  return (
    <div className="space-y-6">
      <PageHeader title={t('payments.title')} description={t('payments.demoMode')} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data?.content.length ? (
        <EmptyState icon={<Wallet className="h-6 w-6" />} title={t('payments.empty')} />
      ) : (
        <Card>
          <Table>
            <THead><Tr><Th>{t('common.date')}</Th><Th>{t('payments.invoice')}</Th><Th>{t('common.station')}</Th><Th className="text-right">{t('session.energy')}</Th><Th className="text-right">{t('payments.amount')}</Th><Th>{t('common.status')}</Th><Th /></Tr></THead>
            <TBody>{q.data.content.map((p) => (
              <Tr key={p.id}>
                <Td className="whitespace-nowrap">{dateTime(p.createdAt)}</Td>
                <Td className="font-mono text-xs">{p.invoiceNumber ?? '—'}</Td>
                <Td>{p.stationName ?? '—'}</Td>
                <Td className="text-right tabular-nums">{p.energyKwh != null ? `${num(p.energyKwh, 2)} kWh` : '—'}</Td>
                <Td className="text-right font-medium tabular-nums">{money(p.amount, p.currency)}</Td>
                <Td><Badge variant={PAY_VARIANT[p.status]}>{t(`payments.status.${p.status}`)}</Badge></Td>
                <Td className="text-right"><ReceiptButton p={p} /></Td>
              </Tr>
            ))}</TBody>
          </Table>
          <Pagination page={q.data.page} totalPages={q.data.totalPages} onChange={setPage} />
        </Card>
      )}
    </div>
  );
}
