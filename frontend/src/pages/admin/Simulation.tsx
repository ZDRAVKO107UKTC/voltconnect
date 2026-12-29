import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AlertTriangle, Plug, PlugZap, Play, Square, Unplug, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox, Field, Input, Select } from '@/components/ui/form';
import { ErrorState, LoadingRows, PageHeader, StatCard } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { errorMessage } from '@/lib/errors';

interface SimConnector { id: number; kw: number; dc: boolean; status: string; errorCode: string; transactionId: number | null; powerKw: number; soc: number | null }
interface SimStation { id: string; connected: boolean; connectors: SimConnector[] }
interface SimStatus { speed: number; autoSessions: boolean; stations: SimStation[] }
type Scenario = 'fault' | 'recover' | 'disconnect' | 'reconnect' | 'start-session' | 'stop-session';

const ERRORS = ['GroundFailure', 'OverCurrentFailure', 'PowerMeterFailure', 'ConnectorLockFailure', 'HighTemperature', 'EVCommunicationError', 'InternalError'];

export default function Simulation() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['sim-status'], queryFn: () => api<SimStatus>('/admin/simulation/status'), refetchInterval: 5_000, retry: false });
  const [stationId, setStationId] = useState('');
  const [connectorId, setConnectorId] = useState('1');
  const [errorCode, setErrorCode] = useState(ERRORS[0]);
  const [idTag, setIdTag] = useState('VCU000009');
  const [speed, setSpeed] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['sim-status'] });
  const onErr = (e: unknown) => toast.error(errorMessage(e, t));

  const data = q.data;
  const sel = data?.stations.find((s) => s.id === (stationId || data.stations[0]?.id));

  const setSpeedM = useMutation({
    mutationFn: (factor: number) => api('/admin/simulation/speed', { method: 'POST', body: { factor } }),
    onSuccess: () => { setSpeed(null); void refresh(); toast.success(t('common.saved')); }, onError: onErr,
  });
  const auto = useMutation({ mutationFn: (enabled: boolean) => api('/admin/simulation/auto', { method: 'POST', body: { enabled } }), onSuccess: refresh, onError: onErr });
  const scenario = useMutation({
    mutationFn: (name: Scenario) => api('/admin/simulation/scenario', { method: 'POST', body: { name, stationId: sel?.id, connectorId: Number(connectorId), errorCode, idTag } }),
    onSuccess: () => { toast.success(t('sim.applied')); void refresh(); void qc.invalidateQueries({ queryKey: ['stations'] }); },
    onError: onErr,
  });

  const charging = data?.stations.reduce((a, s) => a + s.connectors.filter((c) => c.transactionId).length, 0) ?? 0;
  const power = data?.stations.reduce((a, s) => a + s.connectors.reduce((b, c) => b + c.powerKw, 0), 0) ?? 0;
  const actions: { name: Scenario; icon: typeof Play; label: string; variant: 'destructive' | 'outline' }[] = [
    { name: 'fault', icon: AlertTriangle, label: t('sim.fault'), variant: 'destructive' },
    { name: 'recover', icon: Wrench, label: t('sim.recover'), variant: 'outline' },
    { name: 'disconnect', icon: Unplug, label: t('sim.disconnect'), variant: 'outline' },
    { name: 'reconnect', icon: Plug, label: t('sim.reconnect'), variant: 'outline' },
    { name: 'start-session', icon: Play, label: t('sim.startSession'), variant: 'outline' },
    { name: 'stop-session', icon: Square, label: t('sim.stopSession'), variant: 'outline' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('sim.title')} description={t('sim.warning')} />
      {q.isLoading ? <LoadingRows /> : q.isError || !data ? <ErrorState error={q.error ?? new Error(t('sim.unavailable'))} onRetry={() => q.refetch()} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t('sim.stationsCount')} value={`${data.stations.filter((s) => s.connected).length}/${data.stations.length}`} hint={t('sim.connected')} icon={<PlugZap className="h-4 w-4" />} tone="green" />
            <StatCard label={t('dashboard.activeSessions')} value={charging} tone="blue" />
            <StatCard label={t('sim.totalPower')} value={`${num(power, 1)} kW`} tone="amber" />
            <StatCard label={t('sim.speed')} value={`×${data.speed}`} hint={data.autoSessions ? t('sim.autoOn') : t('sim.autoOff')} />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="text-base">{t('sim.settings')}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Field label={`${t('sim.speed')}: ×${speed ?? data.speed}`} htmlFor="sim-speed">
                  <div className="flex items-center gap-2">
                    <input id="sim-speed" type="range" min={0.5} max={20} step={0.5} value={speed ?? data.speed} onChange={(e) => setSpeed(e.target.value)} className="flex-1 accent-primary" />
                    <Button size="sm" disabled={speed === null} loading={setSpeedM.isPending} onClick={() => speed && setSpeedM.mutate(Number(speed))}>{t('common.save')}</Button>
                  </div>
                </Field>
                <Checkbox label={t('sim.auto')} checked={data.autoSessions} disabled={auto.isPending} onChange={(e) => auto.mutate(e.target.checked)} />
              </CardContent>
            </Card>
            <Card className="xl:col-span-2">
              <CardHeader><CardTitle className="text-base">{t('sim.scenarios')}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label={t('common.station')} htmlFor="sim-st">
                    <Select id="sim-st" value={sel?.id ?? ''} onChange={(e) => { setStationId(e.target.value); setConnectorId('1'); }}>
                      {data.stations.map((s) => <option key={s.id} value={s.id}>{s.id}</option>)}
                    </Select>
                  </Field>
                  <Field label={t('common.connector')} htmlFor="sim-c">
                    <Select id="sim-c" value={connectorId} onChange={(e) => setConnectorId(e.target.value)}>
                      {sel?.connectors.map((c) => <option key={c.id} value={c.id}>#{c.id} · {c.kw} kW</option>)}
                    </Select>
                  </Field>
                  <Field label={t('maintenance.errorCode')} htmlFor="sim-e">
                    <Select id="sim-e" value={errorCode} onChange={(e) => setErrorCode(e.target.value)}>{ERRORS.map((x) => <option key={x}>{x}</option>)}</Select>
                  </Field>
                  <Field label="idTag (RFID)" htmlFor="sim-id">
                    <Input id="sim-id" value={idTag} maxLength={20} onChange={(e) => setIdTag(e.target.value.replace(/[^A-Za-z0-9]/g, ''))} />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  {actions.map((a) => (
                    <Button key={a.name} size="sm" variant={a.variant} disabled={scenario.isPending || !sel} onClick={() => scenario.mutate(a.name)}><a.icon className="h-4 w-4" />{a.label}</Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">{t('sim.stationsState')}</CardTitle></CardHeader>
            <CardContent className="max-h-128 overflow-auto p-0">
              <Table>
                <THead><Tr><Th>ID</Th><Th>{t('common.status')}</Th><Th>{t('station.connectors')}</Th></Tr></THead>
                <TBody>{data.stations.map((s) => (
                  <Tr key={s.id} className={s.id === sel?.id ? 'bg-muted/50' : ''}>
                    <Td><button className="font-mono text-xs hover:text-primary" onClick={() => { setStationId(s.id); setConnectorId('1'); }}>{s.id}</button></Td>
                    <Td><Badge variant={s.connected ? 'success' : 'muted'}>{s.connected ? t('sim.connected') : t('sim.disconnected')}</Badge></Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">{s.connectors.map((c) => (
                        <Badge key={c.id} variant={c.status === 'Faulted' ? 'danger' : c.transactionId ? 'info' : c.status === 'Available' ? 'success' : 'muted'}>
                          #{c.id} {c.status}{c.transactionId ? ` · ${num(c.powerKw, 1)} kW` : ''}{c.soc != null ? ` · ${c.soc}%` : ''}{c.status === 'Faulted' ? ` · ${c.errorCode}` : ''}
                        </Badge>
                      ))}</div>
                    </Td>
                  </Tr>
                ))}</TBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
