import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LayoutGrid, Pencil, Plus, Rows3, Search, Zap } from 'lucide-react';
import { VoltNode } from '@/components/volt/VoltNode';
import { SignalPulse, signalFrom } from '@/components/volt/SignalPulse';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader } from '@/components/ui/feedback';
import { CommBadge, MarkerDot, OperationalBadge } from '@/components/ui/status';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { StationForm, toRequest, type StationFormValues } from '@/components/admin/StationForm';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { num } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { StationDetail, StationSummary } from '@/lib/types';

export default function StationsAdmin() {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const qc = useQueryClient();
  const isAdmin = hasRole('ADMIN');
  const [search, setSearch] = useState('');
  const [comm, setComm] = useState('');
  const [view, setView] = useState<'grid' | 'table'>(() => (localStorage.getItem('vc-stations-view') as 'grid' | 'table') || 'grid');
  const pickView = (v: 'grid' | 'table') => { setView(v); localStorage.setItem('vc-stations-view', v); };
  const [editing, setEditing] = useState<StationDetail | 'new' | null>(null);
  const q = useQuery({ queryKey: ['stations', 'managed'], queryFn: () => api<StationSummary[]>('/stations/managed'), refetchInterval: 30_000 });
  const rows = (q.data || []).filter((s) => (!comm || s.commStatus === comm) && (!search || `${s.name} ${s.city} ${s.code}`.toLowerCase().includes(search.toLowerCase())));

  const openEdit = async (id: number) => {
    try { setEditing(await api<StationDetail>(`/stations/${id}`)); } catch (e) { toast.error(errorMessage(e, t)); }
  };
  const save = useMutation({
    mutationFn: (v: StationFormValues) => {
      const isNew = editing === 'new';
      const body = toRequest(v, isNew);
      return isNew ? api<StationDetail>('/stations', { method: 'POST', body }) : api<StationDetail>(`/stations/${(editing as StationDetail).id}`, { method: 'PUT', body });
    },
    onSuccess: () => { toast.success(editing === 'new' ? t('stationsAdmin.created') : t('common.saved')); setEditing(null); void qc.invalidateQueries({ queryKey: ['stations'] }); void qc.invalidateQueries({ queryKey: ['station'] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t('stationsAdmin.title')} description={`${q.data?.length ?? 0} ${t('map.results')}`}
        actions={isAdmin && <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" />{t('stationsAdmin.new')}</Button>} />
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder={t('common.search')} aria-label={t('common.search')} value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Select aria-label={t('common.status')} className="w-auto" value={comm} onChange={(e) => setComm(e.target.value)}>
          <option value="">{t('common.status')}: {t('common.all')}</option>{(['ONLINE', 'OFFLINE', 'NEVER_CONNECTED'] as const).map((c) => <option key={c} value={c}>{t(`comm.${c}`)}</option>)}
        </Select>
        <div className="flex rounded-lg border border-border p-0.5" role="group" aria-label="View">
          {([['grid', LayoutGrid], ['table', Rows3]] as const).map(([v, Icon]) => (
            <button key={v} type="button" aria-pressed={view === v} aria-label={t(`volt.view.${v}`)} title={t(`volt.view.${v}`)} onClick={() => pickView(v)}
              className={cn('flex h-9 w-10 items-center justify-center rounded-md transition-colors', view === v ? 'bg-interactive text-foreground' : 'text-muted-foreground hover:text-foreground')}><Icon className="h-4 w-4" aria-hidden /></button>
          ))}
        </div>
      </div>
      {q.isLoading ? <LoadingRows /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : view === 'grid' ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((s) => (
            <li key={s.id} className="vg-panel group relative flex flex-col gap-4 p-4 transition-colors duration-150 hover:border-input">
              <div className="flex items-start gap-3">
                <VoltNode status={s.markerStatus} available={s.connectorsAvailable} total={s.connectorsTotal} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="num text-[11px] text-muted-foreground">{s.code}</p>
                  <Link to={`/stations/${s.id}`} className="block truncate font-display font-semibold after:absolute after:inset-0 hover:text-primary">{s.name}</Link>
                  <p className="truncate text-xs text-muted-foreground">{s.city} · {s.operatorName ?? '—'}</p>
                </div>
                {isAdmin && <Button size="icon-sm" variant="ghost" className="relative z-10" aria-label={`${t('common.edit')}: ${s.name}`} onClick={() => openEdit(s.id)}><Pencil className="h-4 w-4" /></Button>}
              </div>
              <div className="flex items-center justify-between gap-2">
                <SignalPulse state={signalFrom(s.commStatus, { faulted: s.markerStatus === 'FAULTED' })} />
                <OperationalBadge status={s.operationalStatus} />
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
                <span><span className="eyebrow block text-[10px]">{t('map.free')}</span><span className="num text-base"><span className="text-volt">{s.connectorsAvailable}</span>/{s.connectorsTotal}</span></span>
                <span><span className="eyebrow block text-[10px]">kW</span><span className="num flex items-center gap-1 text-base"><Zap className="h-3 w-3 text-subtle" aria-hidden />{num(s.maxPowerKw, 0)}</span></span>
                <span className="min-w-0"><span className="eyebrow block text-[10px]">{t('station.connectors')}</span><span className="block truncate text-muted-foreground">{s.connectorTypes.join(' · ')}</span></span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Card>
          <Table>
            <THead><Tr><Th>{t('stationsAdmin.code')}</Th><Th>{t('stationsAdmin.name')}</Th><Th>{t('common.city')}</Th><Th className="text-right">kW</Th><Th>{t('station.connectors')}</Th><Th>{t('comm.ONLINE')}</Th><Th>{t('station.setStatus')}</Th><Th>{t('station.operator')}</Th><Th /></Tr></THead>
            <TBody>{rows.map((s) => (
              <Tr key={s.id}>
                <Td className="font-mono text-xs">{s.code}</Td>
                <Td><Link to={`/stations/${s.id}`} className="flex items-center gap-2 font-medium hover:text-primary"><MarkerDot status={s.markerStatus} />{s.name}</Link></Td>
                <Td>{s.city}</Td><Td className="text-right tabular-nums">{num(s.maxPowerKw, 0)}</Td>
                <Td>{s.connectorsAvailable}/{s.connectorsTotal} <span className="text-xs text-muted-foreground">{s.connectorTypes.join(', ')}</span></Td>
                <Td><CommBadge status={s.commStatus} /></Td><Td><OperationalBadge status={s.operationalStatus} /></Td>
                <Td className="text-xs">{s.operatorName ?? '—'}</Td>
                <Td className="text-right">{isAdmin && <Button size="icon" variant="ghost" aria-label={t('common.edit')} onClick={() => openEdit(s.id)}><Pencil className="h-4 w-4" /></Button>}</Td>
              </Tr>
            ))}</TBody>
          </Table>
        </Card>
      )}
      <Dialog wide open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'new' ? t('stationsAdmin.new') : t('stationsAdmin.editTitle')}
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button><Button type="submit" form="station-form" loading={save.isPending}>{t('common.save')}</Button></>}>
        {editing !== null && <StationForm id="station-form" station={editing === 'new' ? null : editing} onSubmit={(v) => save.mutate(v)} />}
      </Dialog>
    </div>
  );
}
