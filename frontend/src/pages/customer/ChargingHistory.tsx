import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState, LoadingRows, PageHeader, Pagination, StatCard } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { dateTime, duration, money, num } from '@/lib/format';
import type { ChargingSession, Page } from '@/lib/types';

export default function ChargingHistory() {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ['sessions', 'mine', page], queryFn: () => api<Page<ChargingSession>>('/sessions', { query: { page, size: 20 } }) });
  const rows = q.data?.content || [];
  const energy = rows.reduce((a, s) => a + s.energyKwh, 0);
  const cost = rows.reduce((a, s) => a + (s.totalCost ?? 0), 0);
  return (
    <div className="space-y-6">
      <PageHeader title={t('history.title')} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !rows.length ? (
        <EmptyState icon={<History className="h-6 w-6" />} title={t('history.empty')} action={<Button asChild><Link to="/map">{t('session.findStation')}</Link></Button>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label={t('history.sessions')} value={q.data!.totalElements} />
            <StatCard label={`${t('history.totalEnergy')} (${t('history.thisPage')})`} value={`${num(energy, 1)} kWh`} tone="green" />
            <StatCard label={`${t('history.totalCost')} (${t('history.thisPage')})`} value={money(cost)} tone="amber" />
          </div>
          <Card>
            <Table>
              <THead><Tr><Th>{t('common.date')}</Th><Th>{t('common.station')}</Th><Th>{t('session.duration')}</Th><Th className="text-right">{t('session.energy')}</Th><Th className="text-right">{t('common.total')}</Th><Th>{t('common.status')}</Th></Tr></THead>
              <TBody>{rows.map((s) => (
                <Tr key={s.id}>
                  <Td className="whitespace-nowrap"><Link to={`/charging/${s.id}`} className="hover:text-primary">{dateTime(s.startTime)}</Link></Td>
                  <Td>{s.stationName}<p className="text-xs text-muted-foreground">{s.city} · #{s.connectorNumber} {s.connectorType}</p></Td>
                  <Td>{duration(s.durationSeconds)}</Td>
                  <Td className="text-right tabular-nums">{num(s.energyKwh, 2)} kWh</Td>
                  <Td className="text-right tabular-nums">{s.totalCost != null ? money(s.totalCost, s.currency) : <span className="text-muted-foreground">{money(s.estimatedCost, s.currency)}*</span>}</Td>
                  <Td><Badge variant={s.status === 'ACTIVE' ? 'success' : s.status === 'FAILED' ? 'danger' : 'muted'}>{t(`session.status.${s.status}`)}</Badge></Td>
                </Tr>
              ))}</TBody>
            </Table>
            <Pagination page={q.data!.page} totalPages={q.data!.totalPages} onChange={setPage} />
          </Card>
        </>
      )}
    </div>
  );
}
