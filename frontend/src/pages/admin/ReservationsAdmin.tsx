import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarClock, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState, LoadingRows } from '@/components/ui/feedback';
import { Table, TBody, THead, Td, Th, Tr } from '@/components/ui/table';
import { RES_VARIANT } from '@/pages/customer/MyReservations';
import { api } from '@/lib/api';
import { dateTime, time } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Page, Reservation, ReservationStatus } from '@/lib/types';

const TONE: Record<ReservationStatus, string> = {
  CONFIRMED: 'border-accent/60 bg-accent/20 text-accent', ACTIVE: 'border-volt/70 bg-volt/25 text-volt',
  COMPLETED: 'border-border bg-interactive text-muted-foreground', CANCELLED: 'border-dashed border-border bg-transparent text-subtle line-through',
  EXPIRED: 'border-warning/50 bg-warning/10 text-warning',
};
const HOURS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

/** Reservation calendar for operators: one lane per connector, a 24-hour axis and a "now" line. */
export default function ReservationsAdmin() {
  const { t, i18n } = useTranslation();
  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState<ReservationStatus | ''>('');
  const q = useQuery({ queryKey: ['reservations', 'all', status], queryFn: () => api<Page<Reservation>>('/reservations/all', { query: { page: 0, size: 200, status: status || undefined } }), refetchInterval: 30_000 });
  const dayStart = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d; }, [offset]);
  const dayEnd = dayStart.getTime() + 86_400_000;
  const all = q.data?.content ?? [];
  const lanes = useMemo(() => {
    const m = new Map<string, { label: string; sub: string; items: Reservation[] }>();
    all.filter((r) => new Date(r.startTime).getTime() < dayEnd && new Date(r.endTime).getTime() > dayStart.getTime())
      .forEach((r) => {
        const k = `${r.stationId}-${r.connectorId}`;
        const e = m.get(k) ?? { label: r.stationName, sub: `#${r.connectorNumber} ${r.connectorType}`, items: [] };
        e.items.push(r); m.set(k, e);
      });
    return [...m.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [all, dayStart, dayEnd]);
  const pos = (iso: string) => Math.min(100, Math.max(0, ((new Date(iso).getTime() - dayStart.getTime()) / 86_400_000) * 100));
  const nowPct = ((Date.now() - dayStart.getTime()) / 86_400_000) * 100;
  const dayLabel = dayStart.toLocaleDateString(i18n.language === 'bg' ? 'bg-BG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow flex items-center gap-2 text-primary"><span className="h-px w-6 bg-primary" aria-hidden />{t('volt.groups.operations')}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{t('volt.resv.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('volt.resv.subtitle')}</p>
      </header>

      <section className="vg-panel p-5" aria-labelledby="tl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="tl" className="font-display text-lg font-semibold first-letter:uppercase">{dayLabel}</h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={() => setOffset((o) => o - 1)} aria-label={t('volt.resv.prev')}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant={offset === 0 ? 'secondary' : 'ghost'} size="sm" onClick={() => setOffset(0)}>{t('volt.resv.today')}</Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setOffset((o) => o + 1)} aria-label={t('volt.resv.next')}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
        {q.isLoading ? <LoadingRows rows={4} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !lanes.length ? (
          <EmptyState icon={<CalendarClock className="h-6 w-6" />} title={t('volt.resv.none')} />
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[13rem_1fr] border-b border-border pb-2">
                <span />
                <div className="relative h-4">{HOURS.map((h) => <span key={h} className="num absolute -translate-x-1/2 text-[10.5px] text-subtle" style={{ left: `${(h / 24) * 100}%` }}>{String(h).padStart(2, '0')}</span>)}</div>
              </div>
              <ul>
                {lanes.map((l) => (
                  <li key={l.label + l.sub} className="grid grid-cols-[13rem_1fr] items-center border-b border-border/60 py-2">
                    <span className="min-w-0 pr-3"><span className="block truncate text-sm font-semibold">{l.label}</span><span className="num block text-[11px] text-muted-foreground">{l.sub}</span></span>
                    <div className="relative h-9 rounded-md bg-background/60">
                      {HOURS.slice(1, -1).map((h) => <span key={h} className="absolute inset-y-0 w-px bg-border/70" style={{ left: `${(h / 24) * 100}%` }} aria-hidden />)}
                      {offset === 0 && <span className="absolute inset-y-[-6px] z-10 w-0.5 bg-danger" style={{ left: `${nowPct}%` }} aria-hidden />}
                      {l.items.map((r) => {
                        const left = pos(r.startTime), width = Math.max(1.2, pos(r.endTime) - left);
                        return (
                          <span key={r.id} title={`${time(r.startTime)}–${time(r.endTime)} · ${t(`reservation.status.${r.status}`)} · ${t('volt.resv.user')} #${r.userId}`}
                            className={cn('absolute inset-y-1 flex items-center overflow-hidden rounded-[5px] border px-1.5 font-mono text-[10.5px]', TONE[r.status])}
                            style={{ left: `${left}%`, width: `${width}%` }}>
                            <span className="truncate">{time(r.startTime)}</span>
                            <span className="sr-only">–{time(r.endTime)}, {t(`reservation.status.${r.status}`)}</span>
                          </span>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
              <ul className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">
                {(Object.keys(TONE) as ReservationStatus[]).map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('h-2.5 w-4 rounded-[3px] border', TONE[k])} aria-hidden />{t(`reservation.status.${k}`)}</li>)}
                {offset === 0 && <li className="flex items-center gap-1.5"><span className="h-3 w-0.5 bg-danger" aria-hidden />{t('volt.resv.now')}</li>}
              </ul>
            </div>
          </div>
        )}
      </section>

      <section className="vg-panel overflow-hidden" aria-labelledby="rl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 id="rl" className="eyebrow">{t('volt.resv.list')}</h2>
          <div className="flex flex-wrap gap-1" role="group" aria-label={t('common.status')}>
            {(['', 'CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'EXPIRED'] as const).map((k) => (
              <button key={k || 'all'} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}
                className={cn('h-8 rounded-md px-2.5 text-xs font-semibold', status === k ? 'bg-interactive text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {k ? t(`reservation.status.${k}`) : t('common.all')}
              </button>
            ))}
          </div>
        </div>
        {q.data && (
          <Table>
            <THead><Tr><Th>{t('common.station')}</Th><Th>{t('common.connector')}</Th><Th>{t('common.date')}</Th><Th>{t('volt.resv.user')}</Th><Th>{t('common.status')}</Th></Tr></THead>
            <TBody>{all.slice(0, 50).map((r) => (
              <Tr key={r.id}>
                <Td><span className="font-semibold">{r.stationName}</span><p className="text-xs text-muted-foreground">{r.city}</p></Td>
                <Td className="num">#{r.connectorNumber} {r.connectorType}</Td>
                <Td className="num whitespace-nowrap">{dateTime(r.startTime)} – {time(r.endTime)}</Td>
                <Td className="num">#{r.userId}</Td>
                <Td><Badge variant={RES_VARIANT[r.status]}>{t(`reservation.status.${r.status}`)}</Badge></Td>
              </Tr>
            ))}</TBody>
          </Table>
        )}
        {q.data && <p className="border-t border-border px-5 py-2.5 text-xs text-muted-foreground">{t('volt.resv.shown', { n: Math.min(50, all.length) })}</p>}
      </section>
    </div>
  );
}
