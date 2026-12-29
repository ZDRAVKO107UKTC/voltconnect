import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, CalendarClock, Car, Heart, History, Map as MapIcon, Plus, Zap } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/feedback';
import { SERIES, axis, tooltipStyle } from '@/components/admin/charts';
import { EnergyRing } from '@/components/volt/EnergyRing';
import { EnergyTicket } from '@/components/volt/EnergyTicket';
import { LiveMetric } from '@/components/volt/LiveMetric';
import { VoltNode } from '@/components/volt/VoltNode';
import { Photo } from '@/components/photo/Photo';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime, duration, money, num, time } from '@/lib/format';
import type { ChargingSession, Page, Reservation, StationSummary, Vehicle } from '@/lib/types';

function Panel({ title, action, children, className = '' }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`vg-panel flex flex-col p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-2"><h2 className="eyebrow">{title}</h2>{action}</div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

const more = (to: string, label: string) => <Link to={to} className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline">{label}<ArrowUpRight className="h-3 w-3" aria-hidden /></Link>;

/** Driver cockpit: everything a driver needs at a glance, all from the driver's own data. */
export default function Cockpit() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const active = useQuery({ queryKey: ['sessions', 'active'], queryFn: async () => (await api<ChargingSession | undefined>('/sessions/active')) ?? null, refetchInterval: 10_000 });
  const sessions = useQuery({ queryKey: ['sessions', 'mine', 'cockpit'], queryFn: () => api<Page<ChargingSession>>('/sessions', { query: { page: 0, size: 100 } }) });
  const reservations = useQuery({ queryKey: ['reservations', 'cockpit'], queryFn: () => api<Page<Reservation>>('/reservations', { query: { page: 0, size: 20 } }) });
  const vehicles = useQuery({ queryKey: ['vehicles'], queryFn: () => api<Vehicle[]>('/vehicles') });
  const favorites = useQuery({ queryKey: ['favorites'], queryFn: () => api<StationSummary[]>('/stations/favorites') });
  const nearby = useQuery({ queryKey: ['stations', 'map', 'cockpit'], queryFn: () => api<StationSummary[]>('/stations/map', { query: { onlyAvailable: true } }) });

  const hour = new Date().getHours();
  const greet = hour < 12 ? t('volt.cockpit.morning') : hour < 18 ? t('volt.cockpit.afternoon') : t('volt.cockpit.evening');
  const list = sessions.data?.content ?? [];
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const month = list.filter((s) => new Date(s.startTime).getTime() >= monthStart && s.status !== 'FAILED');
  const monthEnergy = month.reduce((a, s) => a + s.energyKwh, 0);
  const monthCost = month.reduce((a, s) => a + (s.totalCost ?? 0), 0);
  const byDay = useMemo(() => {
    const days: { d: string; kwh: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - i);
      const next = day.getTime() + 86_400_000;
      days.push({ d: `${day.getDate()}.${day.getMonth() + 1}`, kwh: list.filter((s) => { const x = new Date(s.startTime).getTime(); return x >= day.getTime() && x < next; }).reduce((a, s) => a + s.energyKwh, 0) });
    }
    return days;
  }, [list]);
  const next = (reservations.data?.content ?? []).filter((r) => r.status === 'CONFIRMED' && new Date(r.endTime) > new Date()).sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const vehicle = vehicles.data?.[0];
  const a = active.data;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow flex items-center gap-2 text-primary"><span className="h-px w-6 bg-primary" aria-hidden />{t('volt.cockpit.subtitle')}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-[2.6rem]">{greet}, {user?.firstName}</h1>
        </div>
        <Button asChild><Link to="/map"><MapIcon className="h-4 w-4" aria-hidden />{t('volt.home.cta')}</Link></Button>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* active charging */}
        <section className="vg-panel vg-corner relative overflow-hidden p-5 lg:col-span-2 lg:row-span-2">
          <h2 className="eyebrow relative z-10 mb-4">{t('session.activeTitle')}</h2>
          {active.isLoading ? <Skeleton className="h-64" /> : a ? (
            <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,260px)_1fr]">
              <EnergyRing soc={a.socPercent} powerKw={a.currentPowerKw} maxPowerKw={Math.max(50, a.currentPowerKw ?? 0)} energyKwh={a.energyKwh} phase={(a.currentPowerKw ?? 0) > 0.2 ? 'charging' : 'suspended'} size={260} />
              <div className="space-y-5">
                <div><p className="font-display text-xl font-semibold">{a.stationName}</p><p className="num text-sm text-muted-foreground">{a.city} · #{a.connectorNumber} {a.connectorType}</p></div>
                <div className="grid grid-cols-2 gap-4">
                  <LiveMetric size="sm" label={t('session.power')} value={num(a.currentPowerKw, 1)} unit="kW" tone="volt" />
                  <LiveMetric size="sm" label={t('session.energy')} value={num(a.energyKwh, 2)} unit="kWh" />
                  <LiveMetric size="sm" label={t('session.duration')} value={duration(a.durationSeconds)} />
                  <LiveMetric size="sm" label={t('session.cost')} value={money(a.estimatedCost, a.currency)} hint={t('session.estimated')} />
                </div>
                <Button asChild className="w-full sm:w-auto"><Link to={`/charging/${a.id}`}>{t('volt.cockpit.open')}<ArrowUpRight className="h-4 w-4" aria-hidden /></Link></Button>
              </div>
            </div>
          ) : (
            <div className="relative isolate flex h-full min-h-[240px] flex-col items-start justify-center gap-3">
              <div className="pointer-events-none absolute -bottom-5 -right-5 -top-14 -z-10 w-full sm:w-3/5" aria-hidden>
                <Photo id="plug" sizes="(min-width: 1024px) 40vw, 100vw" className="opacity-30 sm:opacity-60" />
                <div className="absolute inset-0 bg-linear-to-r from-card via-card/70 to-transparent" />
              </div>
              <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-interactive"><Zap className="h-5 w-5 text-subtle" aria-hidden /></span>
              <p className="font-display text-xl font-semibold">{t('volt.cockpit.activeNone')}</p>
              <p className="max-w-sm text-sm text-muted-foreground">{t('volt.cockpit.activeHint')}</p>
              <Button asChild variant="secondary"><Link to="/map">{t('session.findStation')}</Link></Button>
            </div>
          )}
        </section>

        <Panel title={t('volt.cockpit.vehicle')} action={more('/vehicles', t('common.all'))}>
          {vehicles.isLoading ? <Skeleton className="h-20" /> : vehicle ? (
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary/10"><Car className="h-5 w-5 text-primary" aria-hidden /></span>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold">{vehicle.make} {vehicle.model}</p>
                <p className="num text-xs text-muted-foreground">{vehicle.licensePlate ?? '—'} · {vehicle.batteryCapacityKwh != null ? `${num(vehicle.batteryCapacityKwh, 0)} kWh` : '—'} · {vehicle.connectorTypeCode ?? '—'}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3"><p className="text-sm text-muted-foreground">{t('volt.cockpit.noVehicle')}</p><Button asChild size="sm" variant="secondary"><Link to="/vehicles"><Plus className="h-4 w-4" aria-hidden />{t('volt.cockpit.addVehicle')}</Link></Button></div>
          )}
        </Panel>

        <Panel title={t('volt.cockpit.month')} action={more('/history', t('volt.charge.history'))}>
          <div className="grid grid-cols-3 gap-3">
            <LiveMetric size="sm" label={t('volt.cockpit.monthEnergy')} value={num(monthEnergy, 1)} unit="kWh" tone="volt" />
            <LiveMetric size="sm" label={t('volt.cockpit.monthCost')} value={money(monthCost)} />
            <LiveMetric size="sm" label={t('volt.cockpit.monthSessions')} value={month.length} />
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t('volt.cockpit.nextReservation')} action={more('/reservations', t('common.all'))}>
          {reservations.isLoading ? <Skeleton className="h-40" /> : next ? (
            <EnergyTicket title={<span className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" aria-hidden />{t('volt.ticket.reservation')}</span>} code={`R-${String(next.id).padStart(5, '0')}`}
              route={{ from: time(next.startTime), to: time(next.endTime) }}
              fields={[{ label: t('volt.ticket.station'), value: next.stationName }, { label: t('volt.ticket.connector'), value: `#${next.connectorNumber} ${next.connectorType}`, mono: true }, { label: t('volt.ticket.start'), value: dateTime(next.startTime), mono: true }]} />
          ) : <p className="text-sm text-muted-foreground">{t('volt.cockpit.noReservation')}</p>}
        </Panel>

        <Panel title={t('volt.cockpit.energyByDay')} className="lg:col-span-2">
          {sessions.isLoading ? <Skeleton className="h-48" /> : (
            <div className="h-48" role="img" aria-label={`${t('volt.cockpit.energyByDay')}: ${num(byDay.reduce((x, d) => x + d.kwh, 0), 1)} kWh`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDay} margin={{ left: 0, right: 0, top: 4 }}>
                  <XAxis dataKey="d" {...axis} minTickGap={24} />
                  <Tooltip {...tooltipStyle} formatter={(v) => [`${num(Number(v), 2)} kWh`, t('session.energy')]} />
                  <Bar dataKey="kwh" fill={SERIES.green} radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title={t('volt.cockpit.nearby')} action={more('/map', t('nav.map'))}>
          <StationList items={(nearby.data ?? []).slice(0, 5)} loading={nearby.isLoading} empty={t('map.noResults')} />
        </Panel>
        <Panel title={<span className="flex items-center gap-1.5"><Heart className="h-3 w-3" aria-hidden />{t('volt.cockpit.favorites')}</span>} action={more('/favorites', t('common.all'))}>
          <StationList items={(favorites.data ?? []).slice(0, 5)} loading={favorites.isLoading} empty={t('volt.cockpit.noFavorites')} />
        </Panel>
        <Panel title={<span className="flex items-center gap-1.5"><History className="h-3 w-3" aria-hidden />{t('volt.cockpit.recent')}</span>} action={more('/history', t('common.all'))}>
          {sessions.isLoading ? <Skeleton className="h-40" /> : !list.length ? <p className="text-sm text-muted-foreground">{t('volt.cockpit.noRecent')}</p> : (
            <ul className="divide-y divide-border">
              {list.slice(0, 5).map((s) => (
                <li key={s.id}>
                  <Link to={`/charging/${s.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-primary">
                    <span className="min-w-0"><span className="block truncate font-semibold">{s.stationName}</span><span className="num block text-xs text-muted-foreground">{dateTime(s.startTime)}</span></span>
                    <span className="num shrink-0 text-right"><span className="block">{num(s.energyKwh, 1)} kWh</span><span className="block text-xs text-muted-foreground">{s.totalCost != null ? money(s.totalCost, s.currency) : t(`session.status.${s.status}`)}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function StationList({ items, loading, empty }: { items: StationSummary[]; loading: boolean; empty: string }) {
  if (loading) return <Skeleton className="h-40" />;
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {items.map((s) => (
        <li key={s.id}>
          <Link to={`/stations/${s.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:text-primary">
            <VoltNode status={s.markerStatus} available={s.connectorsAvailable} total={s.connectorsTotal} size={28} />
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.name}</span><span className="block truncate text-xs text-muted-foreground">{s.city}</span></span>
            <span className="num shrink-0 text-xs"><span className="text-volt">{s.connectorsAvailable}</span>/{s.connectorsTotal}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
