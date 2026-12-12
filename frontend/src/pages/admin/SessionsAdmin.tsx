import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader, Pagination } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { dateTime, duration, money, num } from '@/lib/format';
import type { ChargingSession, Page, StationSummary } from '@/lib/types';

export default function SessionsAdmin() {
  const { t } = useTranslation();
  const [status, setStatus] = useState('ACTIVE');
  const [stationId, setStationId] = useState('');
  const [page, setPage] = useState(0);
  const stations = useQuery({ queryKey: ['stations', 'managed'], queryFn: () => api<StationSummary[]>('/stations/managed') });
  const q = useQuery({
    queryKey: ['sessions', 'all', status, stationId, page], queryFn: () => api<Page<ChargingSession>>('/sessions/all', { query: { status, stationId, page, size: 20 } }),
    refetchInterval: status === 'ACTIVE' ? 10_000 : false,
  });
  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.sessions')} actions={<>
        <Select aria-label={t('common.status')} className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          <option value="">{t('common.all')}</option>{(['ACTIVE', 'COMPLETED', 'FAILED'] as const).map((s) => <option key={s} value={s}>{t(`session.status.${s}`)}</option>)}
        </Select>
        <Select aria-label={t('common.station')} className="w-56" value={stationId} onChange={(e) => { setStationId(e.target.value); setPage(0); }}>
          <option value="">{t('common.station')}: {t('common.all')}</option>{stations.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </>} />
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Card>
          <Table>
            <THead><Tr><Th>ID</Th><Th>{t('common.station')}</Th><Th>{t('session.started')}</Th><Th>{t('session.duration')}</Th><Th className="text-right">{t('session.power')}</Th><Th className="text-right">{t('session.energy')}</Th><Th className="text-right">{t('common.total')}</Th><Th>{t('common.status')}</Th></Tr></THead>
            <TBody>{q.data?.content.map((s) => (
              <Tr key={s.id}>
                <Td><Link to={`/charging/${s.id}`} className="font-mono text-xs hover:text-primary">{s.id}</Link></Td>
                <Td>{s.stationName}<p className="text-xs text-muted-foreground">{s.city} · #{s.connectorNumber} {s.connectorType}</p></Td>
                <Td className="whitespace-nowrap">{dateTime(s.startTime)}</Td><Td>{duration(s.durationSeconds)}</Td>
                <Td className="text-right tabular-nums">{s.status === 'ACTIVE' ? `${num(s.currentPowerKw, 1)} kW` : '—'}</Td>
                <Td className="text-right tabular-nums">{num(s.energyKwh, 2)}</Td>
                <Td className="text-right tabular-nums">{s.totalCost != null ? money(s.totalCost, s.currency) : `${money(s.estimatedCost, s.currency)}*`}</Td>
                <Td><Badge variant={s.status === 'ACTIVE' ? 'success' : s.status === 'FAILED' ? 'danger' : 'muted'}>{t(`session.status.${s.status}`)}</Badge></Td>
              </Tr>
            ))}</TBody>
          </Table>
          {q.data && !q.data.content.length && <p className="p-6 text-center text-sm text-muted-foreground">{t('common.empty')}</p>}
          {q.data && <Pagination page={q.data.page} totalPages={q.data.totalPages} onChange={setPage} />}
        </Card>
      )}
    </div>
  );
}
