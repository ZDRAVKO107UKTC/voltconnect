import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Bot } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Skeleton, ErrorState } from '@/components/ui/feedback';
import { AnalyticsFilters, defaultFilter } from '@/components/admin/AnalyticsFilters';
import { ChartCard, SERIES, axis, grid, tooltipStyle } from '@/components/admin/charts';
import { EnergyFlow, type FlowNode } from '@/components/volt/EnergyFlow';
import { LiveMetric } from '@/components/volt/LiveMetric';
import { PowerSpectrum } from '@/components/volt/PowerSpectrum';
import { api } from '@/lib/api';
import { dateTime, duration, money, num } from '@/lib/format';
import { toQuery, type HourPoint, type Overview, type StationStat, type TimePoint } from '@/lib/analytics';
import { cn } from '@/lib/utils';
import type { ChargingSession, Page, StationSummary, Ticket, TicketPriority } from '@/lib/types';

const PRIO: Record<TicketPriority, string> = { CRITICAL: 'bg-danger', HIGH: 'bg-warning', MEDIUM: 'bg-accent', LOW: 'bg-subtle-foreground' };
const PRIO_RANK: Record<TicketPriority, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

function Panel({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('vg-panel flex min-w-0 flex-col p-5', className)} aria-label={title}>
      <div className="mb-4 flex items-center justify-between gap-2"><h2 className="eyebrow">{title}</h2>{action}</div>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}
const more = (to: string, label: string) => <Link to={to} className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline">{label}<ArrowUpRight className="h-3 w-3" aria-hidden /></Link>;

/** Energy Command Center: live network pulse on top, spatial + incident view in the middle, analytics below. */
export default function Dashboard() {
  const { t } = useTranslation();
  const [f, setF] = useState(defaultFilter(30));
  const query = toQuery(f);
  const ov = useQuery({ queryKey: ['analytics', 'overview', query], queryFn: () => api<Overview>('/analytics/overview', { query }), refetchInterval: 30_000 });
  const tl = useQuery({ queryKey: ['analytics', 'timeline', query], queryFn: () => api<TimePoint[]>('/analytics/timeline', { query: { ...query, granularity: 'day' } }) });
  const hr = useQuery({ queryKey: ['analytics', 'hourly', query], queryFn: () => api<HourPoint[]>('/analytics/hourly', { query }) });
  const top = useQuery({ queryKey: ['analytics', 'stations', query], queryFn: () => api<StationStat[]>('/analytics/stations', { query }) });
  const live = useQuery({ queryKey: ['sessions', 'all', 'ACTIVE', 'cc'], queryFn: () => api<Page<ChargingSession>>('/sessions/all', { query: { status: 'ACTIVE', size: 100 } }), refetchInterval: 10_000 });
  const stations = useQuery({ queryKey: ['stations', 'map', 'cc'], queryFn: () => api<StationSummary[]>('/stations/map'), refetchInterval: 30_000 });
  const tickets = useQuery({ queryKey: ['tickets', 'cc'], queryFn: () => api<Ticket[]>('/maintenance/tickets'), refetchInterval: 30_000 });
  const o = ov.data;
  const sessions = live.data?.content ?? [];

  // Measured power per station (sum of currentPowerKw of its active sessions). No value is invented for stations without sessions.
  const kwByStation = useMemo(() => {
    const m = new Map<number, { label: string; kw: number; sessions: number }>();
    sessions.forEach((s) => { const e = m.get(s.stationId) ?? { label: s.stationName, kw: 0, sessions: 0 }; e.kw += s.currentPowerKw ?? 0; e.sessions += 1; m.set(s.stationId, e); });
    return m;
  }, [sessions]);
  const liveKw = [...kwByStation.values()].reduce((a, x) => a + x.kw, 0);
  const nodes: FlowNode[] = (stations.data ?? []).slice(0, 18).map((s) => ({ id: s.id, label: s.code.replace('VC-DEMO-', '#'), status: s.markerStatus, kw: kwByStation.get(s.id)?.kw ?? 0 }));
  const incidents = (tickets.data ?? []).filter((x) => x.status !== 'RESOLVED').sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority] || b.createdAt.localeCompare(a.createdAt));
  const maxHour = Math.max(1, ...(hr.data ?? []).map((h) => h.sessions));
  const hours = Array.from({ length: 24 }, (_, h) => hr.data?.find((x) => x.hour === h) ?? { hour: h, sessions: 0, energyKwh: 0 });

  const pulse = o ? [
    { label: t('volt.cc.livePower'), value: num(liveKw, 1), unit: 'kW', tone: 'volt' as const, hint: t('volt.cc.liveHint') },
    { label: t('volt.cc.online'), value: `${o.onlineStations}/${o.totalStations}`, hint: `${o.faultedStations} ${t('dashboard.faulted').toLowerCase()}` },
    { label: t('dashboard.activeSessions'), value: o.activeSessions, hint: `${t('dashboard.load')} ${num(o.networkLoadPercent, 1)}%` },
    { label: t('dashboard.freeConnectors'), value: o.connectorsAvailable, hint: `${o.connectorsOccupied} ${t('dashboard.busyConnectors').toLowerCase()}` },
    { label: t('dashboard.openTickets'), value: o.openTickets, tone: o.openTickets ? 'warning' as const : 'default' as const },
    { label: t('dashboard.revenueToday'), value: money(o.revenueToday), hint: `${t('dashboard.revenueMonth')}: ${money(o.revenueMonth)}` },
  ] : [];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-2 text-primary"><span className="h-px w-6 bg-primary" aria-hidden />{t('volt.groups.overview')}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-[2.4rem]">{t('volt.cc.title')}</h1>
        </div>
      </header>

      {/* Network pulse */}
      <section aria-label={t('volt.cc.pulse')}>
        {ov.isError ? <ErrorState error={ov.error} onRetry={() => ov.refetch()} /> : !o ? <Skeleton className="h-28" /> : (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3 2xl:grid-cols-6">
            {pulse.map((p, i) => (
              <div key={p.label} className={cn('relative bg-card p-4 sm:p-5', i === 0 && 'vg-corner')}>
                <LiveMetric label={p.label} value={p.value} unit={p.unit} tone={p.tone} hint={p.hint} size={i === 0 ? 'lg' : 'md'} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Middle: network graph, incidents, distribution */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.85fr)_minmax(0,0.85fr)]">
        <Panel title={t('volt.flow.title')} action={more('/map', t('volt.nav.networkMap'))}>
          {stations.isLoading ? <Skeleton className="aspect-600/460" /> : <EnergyFlow nodes={nodes} maxKw={Math.max(50, ...nodes.map((n) => n.kw ?? 0))} />}
          <p className="mt-2 text-xs text-muted-foreground">{t('volt.cc.flowHint')}</p>
        </Panel>
        <Panel title={`${t('volt.cc.incidents')} · ${incidents.length}`} action={more('/maintenance', t('common.all'))}>
          {tickets.isLoading ? <Skeleton className="h-64" /> : !incidents.length ? <p className="text-sm text-muted-foreground">{t('volt.cc.noIncidents')}</p> : (
            <ol className="scroll-thin max-h-[420px] space-y-px overflow-y-auto" aria-live="polite">
              {incidents.slice(0, 12).map((x) => (
                <li key={x.id} className="grid grid-cols-[4px_1fr] gap-3 rounded-md py-2 pr-1 hover:bg-interactive/40">
                  <span className={cn('rounded-full', PRIO[x.priority])} aria-hidden />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-semibold"><span className="truncate">{x.title}</span>{x.autoGenerated && <Bot className="h-3.5 w-3.5 shrink-0 text-subtle" aria-label={t('volt.cc.auto')} />}</p>
                    <p className="num mt-0.5 truncate text-[11px] text-muted-foreground">{t(`maintenance.priorities.${x.priority}`)} · {x.stationName}{x.connectorNumber ? ` #${x.connectorNumber}` : ''}{x.errorCode ? ` · ${x.errorCode}` : ''}</p>
                    <p className="num text-[11px] text-subtle">{dateTime(x.createdAt)} · {t(`maintenance.status.${x.status}`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel title={t('volt.cc.distribution')} className="xl:col-span-2 2xl:col-span-1">
          {live.isLoading ? <Skeleton className="h-48" /> : <PowerSpectrum items={[...kwByStation.entries()].map(([id, x]) => ({ id, label: x.label, kw: x.kw, sessions: x.sessions }))} />}
        </Panel>
      </div>

      <AnalyticsFilters value={f} onChange={setF} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title={`${t('dashboard.revenueChart')} (EUR) / ${t('dashboard.energyChart')}`} loading={tl.isLoading} empty={!tl.data?.length} className="xl:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={tl.data}>
              <defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SERIES.green} stopOpacity={0.35} /><stop offset="100%" stopColor={SERIES.green} stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid {...grid} /><XAxis dataKey="period" {...axis} minTickGap={20} /><YAxis yAxisId="l" {...axis} unit=" €" width={64} /><YAxis yAxisId="r" orientation="right" {...axis} unit=" kWh" width={72} />
              <Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Area yAxisId="l" type="monotone" dataKey="revenue" name={`${t('dashboard.revenue')} (EUR)`} stroke={SERIES.green} fill="url(#gr)" strokeWidth={2} />
              <Area yAxisId="r" type="monotone" dataKey="energyKwh" name={`${t('session.energy')} (kWh)`} stroke={SERIES.sky} fill="transparent" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <Panel title={t('volt.cc.heat')}>
          {hr.isLoading ? <Skeleton className="h-40" /> : (
            <>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12 xl:grid-cols-6" role="table" aria-label={t('volt.cc.heat')}>
                {hours.map((h) => (
                  <div key={h.hour} role="cell" className="flex aspect-square flex-col items-center justify-center rounded-[4px] border border-border/50 text-[10px]"
                    style={{ background: `hsl(var(--volt) / ${(0.06 + (h.sessions / maxHour) * 0.8).toFixed(2)})` }} title={`${h.hour}:00 · ${h.sessions} ${t('dashboard.sessions').toLowerCase()}`}>
                    <span className={cn('num', h.sessions / maxHour > 0.55 ? 'text-background' : 'text-muted-foreground')}>{String(h.hour).padStart(2, '0')}</span>
                    <span className={cn('num font-semibold', h.sessions / maxHour > 0.55 ? 'text-background' : 'text-foreground')}>{h.sessions}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{t('volt.cc.heatHint')}</p>
            </>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title={`${t('volt.cc.live')} · ${sessions.length}`} action={more('/admin/sessions', t('common.all'))}>
          {live.isLoading ? <Skeleton className="h-40" /> : !sessions.length ? <p className="text-sm text-muted-foreground">{t('session.noneActive')}</p> : (
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-subtle"><tr><th className="pb-2 font-medium">{t('common.station')}</th><th className="pb-2 font-medium">{t('session.duration')}</th><th className="pb-2 text-right font-medium">{t('session.power')}</th><th className="pb-2 text-right font-medium">{t('session.energy')}</th></tr></thead>
                <tbody>{sessions.slice(0, 8).map((s) => (
                  <tr key={s.id} className="border-t border-border/60">
                    <td className="py-2"><Link to={`/charging/${s.id}`} className="font-semibold hover:text-primary">{s.stationName}</Link><span className="num block text-[11px] text-muted-foreground">TX {s.transactionId} · #{s.connectorNumber} {s.connectorType}</span></td>
                    <td className="num py-2">{duration(s.durationSeconds)}</td>
                    <td className="num py-2 text-right text-volt">{num(s.currentPowerKw, 1)} kW</td>
                    <td className="num py-2 text-right">{num(s.energyKwh, 2)} kWh</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title={t('volt.cc.top')} action={more('/admin/analytics', t('nav.analytics'))}>
          {top.isLoading ? <Skeleton className="h-40" /> : !top.data?.length ? <p className="text-sm text-muted-foreground">—</p> : (
            <ol className="space-y-3">
              {top.data.slice(0, 6).map((s, i) => {
                const max = top.data![0].energyKwh || 1;
                return (
                  <li key={s.stationId} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-3 text-sm">
                    <span className="num text-xs text-subtle">{String(i + 1).padStart(2, '0')}</span>
                    <span className="min-w-0"><span className="block truncate font-semibold">{s.name}</span>
                      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-interactive"><span className="block h-full bg-primary" style={{ width: `${(s.energyKwh / max) * 100}%` }} /></span></span>
                    <span className="num text-right text-xs"><span className="block">{num(s.energyKwh, 0)} kWh</span><span className="block text-muted-foreground">{money(s.revenue)}</span></span>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
