import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CheckCircle2, FlaskConical, Loader2, MapPin, Square, Zap } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingRows } from '@/components/ui/feedback';
import { SERIES, axis, grid, tooltipStyle } from '@/components/admin/charts';
import { EnergyRing, type RingPhase } from '@/components/volt/EnergyRing';
import { EnergyTicket } from '@/components/volt/EnergyTicket';
import { LiveMetric } from '@/components/volt/LiveMetric';
import { api } from '@/lib/api';
import { dateTime, duration, estimateRemainingMinutes, money, num, time } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { ChargingSession, SessionDetail, StationDetail, Vehicle } from '@/lib/types';

const TARGET_SOC = 80;

export default function ActiveCharging() {
  const { id } = useParams();
  const { t } = useTranslation();
  // 204 (no active session) must map to null: React Query rejects undefined data.
  const active = useQuery({ queryKey: ['sessions', 'active'], queryFn: async () => (await api<ChargingSession | undefined>('/sessions/active')) ?? null, enabled: !id, refetchInterval: 10_000 });
  // Keep showing the session that just finished so the user sees the final cost.
  const last = useRef<number | null>(null);
  if (active.data?.id) last.current = active.data.id;
  const sessionId = id ? Number(id) : active.data?.id ?? last.current;
  if (!id && active.isLoading) return <LoadingRows rows={6} />;
  if (!id && active.isError) return <ErrorState error={active.error} onRetry={() => active.refetch()} />;
  if (!sessionId) return (
    <EmptyState icon={<Zap className="h-6 w-6" />} title={t('session.none')} description={t('volt.cockpit.activeHint')}
      action={<Button asChild><Link to="/map">{t('session.findStation')}</Link></Button>} />
  );
  return <SessionView sessionId={sessionId} />;
}

function phaseOf(s: ChargingSession, hasReadings: boolean, stopping: boolean): RingPhase {
  if (s.status === 'COMPLETED') return 'completed';
  if (s.status === 'FAILED') return 'faulted';
  if (stopping) return 'finishing';
  if (!hasReadings) return 'connecting';
  return (s.currentPowerKw ?? 0) > 0.2 ? 'charging' : 'suspended';
}

const PHASES: RingPhase[] = ['connecting', 'charging', 'finishing', 'completed'];

function SessionView({ sessionId }: { sessionId: number }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [stopSent, setStopSent] = useState(false);
  const [, tick] = useState(0);
  const q = useQuery({
    queryKey: ['sessions', sessionId], queryFn: () => api<SessionDetail>(`/sessions/${sessionId}`),
    refetchInterval: (query) => (query.state.data?.session.status === 'ACTIVE' ? (stopSent ? 2_000 : 5_000) : false),
  });
  const stationId = q.data?.session.stationId;
  const station = useQuery({ queryKey: ['station', stationId], queryFn: () => api<StationDetail>(`/stations/${stationId}`), enabled: !!stationId, staleTime: 60_000 });
  const vehicles = useQuery({ queryKey: ['vehicles'], queryFn: () => api<Vehicle[]>('/vehicles') });
  const stop = useMutation({
    mutationFn: () => api<{ status: string; message: string }>(`/sessions/${sessionId}/stop`, { method: 'POST' }),
    onSuccess: (r) => {
      setConfirm(false);
      if (r.status === 'ACCEPTED') { setStopSent(true); toast.success(t('session.stopping')); } else toast.error(r.message);
      void qc.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (e) => { toast.error(errorMessage(e, t)); setConfirm(false); },
  });
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, []);

  if (q.isLoading) return <LoadingRows rows={6} />;
  if (q.isError || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const { session: s, readings } = q.data;
  const isActive = s.status === 'ACTIVE';
  const phase = phaseOf(s, readings.length > 0, stopSent && isActive);
  const elapsed = isActive ? Math.max(s.durationSeconds, (Date.now() - new Date(s.startTime).getTime()) / 1000) : s.durationSeconds;
  const connector = station.data?.connectors.find((c) => c.id === s.connectorId);
  const maxKw = connector?.maxPowerKw ?? Math.max(50, ...readings.map((r) => r.powerKw ?? 0));
  const capacity = vehicles.data?.find((v) => v.id === s.vehicleId)?.batteryCapacityKwh ?? null;
  const eta = isActive ? estimateRemainingMinutes(s.socPercent, TARGET_SOC, capacity, s.currentPowerKw) : null;
  const chart = readings.filter((r) => r.powerKw != null).map((r) => ({ t: time(r.readAt), kw: r.powerKw }));
  const powers = readings.map((r) => r.powerKw ?? 0);
  const peak = powers.length ? Math.max(...powers) : null;
  const avg = s.durationSeconds > 0 ? s.energyKwh / (s.durationSeconds / 3600) : null;
  const stepIndex = phase === 'faulted' ? -1 : PHASES.indexOf(phase === 'suspended' ? 'charging' : phase);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-2 text-primary"><span className="h-px w-6 bg-primary" aria-hidden />{isActive ? t('session.activeTitle') : `${t('session.title')} #${s.id}`}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{s.stationName}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" aria-hidden /><Link to={`/stations/${s.stationId}`} className="hover:text-primary">{s.city}</Link>
            <span aria-hidden>·</span><span className="num">#{s.connectorNumber} {s.connectorType}</span>
            {connector && <><span aria-hidden>·</span><span className="num">{num(connector.maxPowerKw, 0)} kW</span></>}
          </p>
        </div>
        {s.simulated && <span className="flex items-center gap-1.5 rounded-md border border-warning/30 bg-warning/[0.07] px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-warning"><FlaskConical className="h-3.5 w-3.5" aria-hidden />{t('volt.simulated')}</span>}
      </header>

      {/* phase timeline */}
      <ol className="grid grid-cols-4 gap-1.5" aria-label={t('volt.charge.telemetry')}>
        {PHASES.map((p, i) => (
          <li key={p} aria-current={i === stepIndex ? 'step' : undefined}>
            <span className={cn('block h-1 rounded-full transition-colors duration-300', phase === 'faulted' ? 'bg-danger/60' : i < stepIndex ? 'bg-primary/60' : i === stepIndex ? 'bg-primary' : 'bg-border')} />
            <span className={cn('mt-2 block truncate font-mono text-[10.5px] uppercase tracking-[0.08em]', i === stepIndex ? 'text-foreground' : 'text-subtle')}>{t(`volt.charge.phase.${p}`)}</span>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,440px)_1fr]">
        <section className="vg-panel vg-corner flex flex-col items-center gap-6 p-6" aria-live="polite">
          <EnergyRing soc={s.socPercent} powerKw={isActive ? s.currentPowerKw : null} maxPowerKw={maxKw} energyKwh={s.energyKwh} phase={phase} size={360} />
          <p className={cn('flex items-center gap-2 font-mono text-xs uppercase tracking-widest', phase === 'faulted' ? 'text-danger' : phase === 'completed' ? 'text-success' : 'text-muted-foreground')}>
            {phase === 'finishing' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : phase === 'completed' ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : null}
            {t(`volt.charge.phase.${phase}`)}
          </p>
          {stopSent && isActive && <p role="status" className="rounded-md border border-accent/30 bg-accent/[0.07] px-3 py-2 text-center text-xs text-accent">{t('volt.charge.stopPending')}</p>}
          {stopSent && !isActive && <p role="status" className="text-center text-xs text-success">{t('volt.charge.stopConfirmed')}</p>}
          {s.socPercent == null && <p className="text-center text-xs text-muted-foreground">{t('volt.ring.noSoc')}</p>}
          {isActive && (
            <Button variant="destructive" size="lg" className="w-full" onClick={() => setConfirm(true)} disabled={stopSent}>
              {stopSent ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Square className="h-4 w-4" aria-hidden />}{t('session.stop')}
            </Button>
          )}
        </section>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-3">
            {[
              <LiveMetric key="p" label={t('session.power')} value={isActive && s.currentPowerKw != null ? num(s.currentPowerKw, 1) : '—'} unit="kW" tone="volt" hint={isActive ? t('volt.charge.measured') : undefined} />,
              <LiveMetric key="e" label={t('session.energy')} value={num(s.energyKwh, 2)} unit="kWh" hint={t('volt.charge.measured')} />,
              <LiveMetric key="d" label={t('session.duration')} value={duration(elapsed)} hint={dateTime(s.startTime)} />,
              <LiveMetric key="v" label={t('session.voltage')} value={isActive && s.voltageV != null ? num(s.voltageV, 0) : '—'} unit="V" />,
              <LiveMetric key="a" label={t('session.current')} value={isActive && s.currentA != null ? num(s.currentA, 1) : '—'} unit="A" />,
              <LiveMetric key="c" label={isActive ? t('session.cost') : t('common.total')} tone={isActive ? 'default' : 'volt'}
                value={isActive ? money(s.estimatedCost, s.currency) : money(s.totalCost, s.currency)} hint={isActive ? t('session.estimated') : t('volt.charge.measured')} />,
            ].map((m, i) => <div key={i} className="bg-card p-4 sm:p-5">{m}</div>)}
          </div>
          {isActive && (
            <p className="text-sm text-muted-foreground">{t('session.remaining', { target: TARGET_SOC })}: <span className="num text-foreground">{eta != null ? `~${eta} ${t('common.minutes')}` : t('session.etaUnavailable')}</span></p>
          )}
          <section className="vg-panel p-5" aria-labelledby="tele">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="tele" className="text-base font-semibold">{t('session.chart')}</h2>
              {isActive && <span className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-widest text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" style={{ animation: 'vgBlink 1.6s infinite' }} aria-hidden />{t('volt.charge.live')}</span>}
            </div>
            <div className="h-64">
              {chart.length < 2 ? <p className="flex h-full items-center justify-center text-sm text-muted-foreground">{t('session.waiting')}</p> : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart} margin={{ left: -10, right: 10, top: 6 }}>
                    <defs><linearGradient id="kwfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SERIES.green} stopOpacity={0.35} /><stop offset="100%" stopColor={SERIES.green} stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid {...grid} />
                    <XAxis dataKey="t" {...axis} minTickGap={30} />
                    <YAxis {...axis} unit=" kW" width={70} domain={[0, Math.ceil(maxKw)]} />
                    <Tooltip {...tooltipStyle} formatter={(v) => [`${num(Number(v), 1)} kW`, t('session.power')]} />
                    <Area type="monotone" dataKey="kw" stroke={SERIES.green} fill="url(#kwfill)" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
          {!isActive && (
            <EnergyTicket className="max-w-xl" title={t('volt.charge.receipt')} code={`TX ${s.transactionId}`}
              route={{ from: dateTime(s.startTime), to: s.endTime ? dateTime(s.endTime) : '—' }}
              fields={[
                { label: t('volt.ticket.station'), value: s.stationName },
                { label: t('volt.ticket.connector'), value: `#${s.connectorNumber} ${s.connectorType}`, mono: true },
                { label: t('volt.ticket.energy'), value: `${num(s.energyKwh, 2)} kWh`, mono: true },
                { label: t('volt.ticket.duration'), value: duration(s.durationSeconds), mono: true },
                { label: t('volt.charge.avgPower'), value: avg != null ? `${num(avg, 1)} kW` : '—', mono: true },
                { label: t('volt.charge.peak'), value: peak != null ? `${num(peak, 1)} kW` : '—', mono: true },
                { label: t('volt.ticket.tariff'), value: s.tariffName ?? '—' },
                ...(s.discountAmount > 0 ? [{ label: t('session.discount'), value: `−${money(s.discountAmount, s.currency)}`, mono: true }] : []),
              ]}
              totalLabel={t('volt.ticket.total')} total={s.totalCost != null ? money(s.totalCost, s.currency) : '—'}
              note={s.totalCost != null ? t('volt.charge.finalNote') : t('volt.charge.estimateNote')}
              footer={<div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="secondary"><Link to="/history">{t('volt.charge.history')}</Link></Button><Button asChild size="sm" variant="outline"><Link to="/map">{t('volt.charge.back')}</Link></Button></div>} />
          )}
          {isActive && <p className="text-xs text-muted-foreground">{t('volt.charge.estimateNote')}</p>}
        </div>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={t('session.stop')} description={t('session.stopConfirm')} destructive loading={stop.isPending} onConfirm={() => stop.mutate()} />
    </div>
  );
}
