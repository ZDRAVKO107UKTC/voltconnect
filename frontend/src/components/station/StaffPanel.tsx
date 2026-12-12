import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RotateCcw, Send, Unlock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/form';
import { LoadingRows } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import type { OcppCommand, OcppMessage, OperationalStatus, Page, StationDetail, StationEvent } from '@/lib/types';

type Tab = 'events' | 'ocpp' | 'commands';
const TRIGGERS = ['StatusNotification', 'MeterValues', 'Heartbeat', 'BootNotification'] as const;

export function StaffPanel({ station }: { station: StationDetail }) {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('events');
  const [reset, setReset] = useState<null | boolean>(null);
  const [unlock, setUnlock] = useState<null | number>(null);
  const [trigger, setTrigger] = useState<(typeof TRIGGERS)[number]>('StatusNotification');
  const id = station.id;

  const events = useQuery({ queryKey: ['station', id, 'events'], queryFn: () => api<StationEvent[]>(`/stations/${id}/events`), enabled: tab === 'events' });
  const messages = useQuery({ queryKey: ['station', id, 'ocpp'], queryFn: () => api<Page<OcppMessage>>(`/stations/${id}/ocpp/messages`, { query: { size: 50 } }), enabled: tab === 'ocpp' });
  const commands = useQuery({ queryKey: ['station', id, 'commands'], queryFn: () => api<Page<OcppCommand>>(`/stations/${id}/ocpp/commands`, { query: { size: 50 } }), enabled: tab === 'commands' });

  const opStatus = useMutation({
    mutationFn: (status: OperationalStatus) => api(`/stations/${id}/operational-status`, { method: 'PATCH', body: { status } }),
    onSuccess: () => { toast.success(t('common.saved')); void qc.invalidateQueries({ queryKey: ['station', id] }); void qc.invalidateQueries({ queryKey: ['stations'] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });
  const doReset = useMutation({
    mutationFn: (hard: boolean) => api<{ status: string }>(`/stations/${id}/ocpp/reset`, { method: 'POST', body: { hard } }),
    onSuccess: (r) => { toast.info(`${t('station.commandResult')}: ${r.status}`); setReset(null); void qc.invalidateQueries({ queryKey: ['station', id, 'commands'] }); },
    onError: (e) => { toast.error(errorMessage(e, t)); setReset(null); },
  });
  const availability = useMutation({
    mutationFn: (v: { connectorNumber: number; operative: boolean }) => api<{ status: string }>(`/stations/${id}/ocpp/change-availability`, { method: 'POST', body: v }),
    onSuccess: (r) => { toast.info(`${t('station.commandResult')}: ${r.status}`); void qc.invalidateQueries({ queryKey: ['station', id] }); },
    onError: (e) => toast.error(errorMessage(e, t)),
  });

  const commandDone = (r: { status: string }) => {
    toast.info(`${t('station.commandResult')}: ${r.status}`);
    void qc.invalidateQueries({ queryKey: ['station', id] });
  };
  const doUnlock = useMutation({
    mutationFn: (connectorNumber: number) => api<{ status: string }>(`/stations/${id}/ocpp/unlock-connector`, { method: 'POST', body: { connectorNumber } }),
    onSuccess: (r) => { commandDone(r); setUnlock(null); },
    onError: (e) => { toast.error(errorMessage(e, t)); setUnlock(null); },
  });
  const doTrigger = useMutation({
    mutationFn: (requestedMessage: string) => api<{ status: string }>(`/stations/${id}/ocpp/trigger-message`, { method: 'POST', body: { requestedMessage } }),
    onSuccess: commandDone,
    onError: (e) => toast.error(errorMessage(e, t)),
  });

  const online = station.commStatus === 'ONLINE';
  // Reset / availability need ADMIN or the owning OPERATOR (enforced by the backend); technicians may unlock and trigger.
  const canCommand = hasRole('ADMIN', 'OPERATOR') && station.canManage;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>{t('station.diagnostics')}</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          {hasRole('ADMIN', 'OPERATOR') && station.canManage && (
            <Select aria-label={t('station.setStatus')} className="h-8 w-auto text-xs" value={station.operationalStatus}
              onChange={(e) => opStatus.mutate(e.target.value as OperationalStatus)} disabled={opStatus.isPending}>
              {(['ACTIVE', 'MAINTENANCE', 'INACTIVE'] as const).map((s) => <option key={s} value={s}>{t(`operational.${s}`)}</option>)}
            </Select>
          )}
          {canCommand && <>
            <Button size="sm" variant="outline" disabled={!online} onClick={() => setReset(false)}><RotateCcw className="h-3.5 w-3.5" />{t('station.softReset')}</Button>
            <Button size="sm" variant="outline" disabled={!online} onClick={() => setReset(true)}>{t('station.hardReset')}</Button>
          </>}
          <Select aria-label={t('station.triggerMessage')} className="h-8 w-auto text-xs" value={trigger} onChange={(e) => setTrigger(e.target.value as typeof trigger)}>
            {TRIGGERS.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
          <Button size="sm" variant="outline" disabled={!online || doTrigger.isPending} onClick={() => doTrigger.mutate(trigger)} title={t('station.triggerMessage')}>
            <Send className="h-3.5 w-3.5" />{t('station.triggerSend')}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {station.connectors.map((c) => {
            const inoperative = c.status === 'UNAVAILABLE';
            return (
              <div key={c.id} className="flex gap-1">
                {canCommand && (
                  <Button size="sm" variant="secondary" disabled={!online || availability.isPending}
                    onClick={() => availability.mutate({ connectorNumber: c.connectorNumber, operative: inoperative })}>
                    #{c.connectorNumber}: {inoperative ? t('station.makeOperative') : t('station.makeInoperative')}
                  </Button>
                )}
                <Button size="sm" variant="outline" disabled={!online || doUnlock.isPending} onClick={() => setUnlock(c.connectorNumber)}>
                  <Unlock className="h-3.5 w-3.5" />{t('station.unlock', { n: c.connectorNumber })}
                </Button>
              </div>
            );
          })}
        </div>
        <div role="tablist" className="flex gap-1 border-b">
          {(['events', 'ocpp', 'commands'] as Tab[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === k ? 'border-primary font-medium text-primary' : 'border-transparent text-muted-foreground'}`}>
              {t(k === 'events' ? 'station.events' : k === 'ocpp' ? 'station.ocppLog' : 'station.commands')}
            </button>
          ))}
        </div>
        <div className="max-h-96 overflow-auto">
          {tab === 'events' && (events.isLoading ? <LoadingRows /> : (
            <Table><THead><Tr><Th>{t('common.date')}</Th><Th>{t('station.event')}</Th><Th>{t('common.details')}</Th></Tr></THead>
              <TBody>{events.data?.map((e) => <Tr key={e.id}><Td className="whitespace-nowrap">{dateTime(e.createdAt)}</Td><Td><Badge>{e.eventType}</Badge></Td><Td className="text-xs">{e.details}</Td></Tr>)}</TBody></Table>
          ))}
          {tab === 'ocpp' && (messages.isLoading ? <LoadingRows /> : (
            <Table><THead><Tr><Th>{t('common.date')}</Th><Th>{t('logs.direction')}</Th><Th>{t('logs.action')}</Th><Th>{t('logs.payload')}</Th></Tr></THead>
              <TBody>{messages.data?.content.map((m) => (
                <Tr key={m.id}><Td className="whitespace-nowrap">{dateTime(m.createdAt)}</Td><Td><Badge variant={m.direction === 'IN' ? 'info' : 'accent'}>{m.direction}</Badge></Td>
                  <Td>{m.action ?? m.messageType}</Td><Td><code className="block max-w-md truncate text-xs" title={m.payload}>{m.payload}</code></Td></Tr>
              ))}</TBody></Table>
          ))}
          {tab === 'commands' && (commands.isLoading ? <LoadingRows /> : (
            <Table><THead><Tr><Th>{t('common.date')}</Th><Th>{t('logs.action')}</Th><Th>{t('common.status')}</Th><Th>{t('station.response')}</Th></Tr></THead>
              <TBody>{commands.data?.content.map((c) => (
                <Tr key={c.id}><Td className="whitespace-nowrap">{dateTime(c.createdAt)}</Td><Td>{c.action}</Td>
                  <Td><Badge variant={c.status === 'ACCEPTED' ? 'success' : c.status === 'PENDING' ? 'warning' : 'danger'}>{c.status}</Badge></Td>
                  <Td><code className="block max-w-xs truncate text-xs" title={c.response ?? ''}>{c.response ?? '—'}</code></Td></Tr>
              ))}</TBody></Table>
          ))}
        </div>
      </CardContent>
      <ConfirmDialog open={reset !== null} onOpenChange={(o) => !o && setReset(null)} title={reset ? t('station.hardReset') : t('station.softReset')}
        description={t('station.resetConfirm')} loading={doReset.isPending} destructive onConfirm={() => reset !== null && doReset.mutate(reset)} />
      <ConfirmDialog open={unlock !== null} onOpenChange={(o) => !o && setUnlock(null)} title={t('station.unlock', { n: unlock ?? '' })}
        description={t('station.unlockConfirm', { n: unlock ?? '' })} loading={doUnlock.isPending} destructive onConfirm={() => unlock !== null && doUnlock.mutate(unlock)} />
    </Card>
  );
}
