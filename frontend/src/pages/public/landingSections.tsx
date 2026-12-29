import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BatteryCharging, CalendarCheck, Check, ChevronDown, Search } from 'lucide-react';
import { Skeleton } from '@/components/ui/feedback';
import { ConnectorMatrix } from '@/components/volt/ConnectorMatrix';
import { VoltNode } from '@/components/volt/VoltNode';
import { SignalPulse, signalFrom } from '@/components/volt/SignalPulse';
import { Photo } from '@/components/photo/Photo';
import { api } from '@/lib/api';
import { MARKER_COLORS, money } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MarkerStatus, StationDetail, StationSummary } from '@/lib/types';

const STATUSES: MarkerStatus[] = ['AVAILABLE', 'LIMITED', 'OCCUPIED', 'FAULTED', 'OFFLINE'];

export function SectionHead({ kicker, title, text, id, className }: { kicker: string; title: string; text?: string; id: string; className?: string }) {
  return (
    <div className={cn('max-w-xl', className)}>
      <p className="eyebrow flex items-center gap-2 text-primary"><span className="h-px w-6 bg-primary" aria-hidden />{kicker}</p>
      <h2 id={id} className="mt-4 text-[2rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[2.75rem]">{title}</h2>
      {text && <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{text}</p>}
    </div>
  );
}

/** 01 – live status distribution (counts from /stations/map). */
export function NetworkSection({ stations }: { stations: StationSummary[] | undefined }) {
  const { t } = useTranslation();
  const total = stations?.length ?? 0;
  const by = (stations ?? []).reduce<Record<string, number>>((a, s) => ({ ...a, [s.markerStatus]: (a[s.markerStatus] || 0) + 1 }), {});
  return (
    <section id="network" className="scroll-mt-20 border-t border-border" aria-labelledby="h-network">
      <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 lg:grid-cols-[0.9fr_1.4fr] lg:gap-20">
        <SectionHead id="h-network" kicker={t('volt.home.networkK')} title={t('volt.home.networkT')} text={t('volt.home.networkD')} />
        <div>
          <div className="flex h-14 gap-[3px] overflow-hidden rounded-md" role="img" aria-label={STATUSES.map((k) => `${t(`marker.${k}`)}: ${by[k] || 0}`).join(', ')}>
            {total ? STATUSES.map((k) => by[k] ? <span key={k} className="transition-[flex-grow] duration-700" style={{ flexGrow: by[k], background: MARKER_COLORS[k], opacity: k === 'OFFLINE' ? 0.5 : 1 }} /> : null)
              : <Skeleton className="h-full w-full" />}
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-5">
            {STATUSES.map((k) => (
              <li key={k} className="bg-background p-4">
                <VoltNode status={k} available={k === 'OCCUPIED' || k === 'OFFLINE' ? 0 : 2} total={4} size={26} />
                <p className="num mt-4 text-3xl font-medium">{by[k] || 0}</p>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">{t(`marker.${k}`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** 02 – interactive station preview with the real ConnectorMatrix. */
export function PreviewSection({ stations }: { stations: StationSummary[] | undefined }) {
  const { t } = useTranslation();
  const picks = useMemo(() => (stations ?? []).filter((s) => s.commStatus === 'ONLINE').sort((a, b) => b.connectorsTotal - a.connectorsTotal).slice(0, 5), [stations]);
  const [id, setId] = useState<number | null>(null);
  const active = id ?? picks[0]?.id ?? null;
  const d = useQuery({ queryKey: ['station', active], queryFn: () => api<StationDetail>(`/stations/${active}`), enabled: active != null });
  const s = picks.find((p) => p.id === active);
  return (
    <section className="border-t border-border bg-surface" aria-labelledby="h-preview">
      <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 lg:grid-cols-[1.4fr_0.9fr] lg:gap-20">
        <div className="order-2 lg:order-1">
          <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label={t('volt.home.previewT')}>
            {picks.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={p.id === active} onClick={() => setId(p.id)}
                className={cn('flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors', p.id === active ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>
                <span className="num">{p.code}</span><span className="hidden sm:inline">{p.city}</span>
              </button>
            ))}
          </div>
          <div className="vg-panel vg-corner p-5" role="tabpanel">
            {!s || !d.data ? <Skeleton className="h-56" /> : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                  <div className="flex items-center gap-3">
                    <VoltNode status={s.markerStatus} available={s.connectorsAvailable} total={s.connectorsTotal} size={44} />
                    <div><p className="font-display text-lg font-semibold">{s.name}</p><p className="text-xs text-muted-foreground">{s.address}, {s.city}</p></div>
                  </div>
                  <SignalPulse state={signalFrom(s.commStatus, { faulted: s.markerStatus === 'FAULTED', lastHeartbeatAt: d.data.lastHeartbeatAt })} />
                </div>
                <ConnectorMatrix className="mt-4" items={d.data.connectors} />
              </>
            )}
          </div>
        </div>
        <SectionHead className="order-1 lg:order-2" id="h-preview" kicker={t('volt.home.previewK')} title={t('volt.home.previewT')} text={t('volt.home.previewD')} />
      </div>
    </section>
  );
}

/** 03 – the charging process as a numbered circuit. */
export function ProcessSection() {
  const { t } = useTranslation();
  const steps = [
    { icon: Search, title: t('landing.s1'), text: t('landing.s1d') },
    { icon: CalendarCheck, title: t('landing.s2'), text: t('landing.s2d') },
    { icon: BatteryCharging, title: t('landing.s3'), text: t('landing.s3d') },
  ];
  return (
    <section className="border-t border-border" aria-labelledby="h-process">
      <div className="mx-auto max-w-[1320px] px-5 py-24">
        <SectionHead id="h-process" kicker={t('volt.home.processK')} title={t('volt.home.processT')} />
        <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-0">
          <span className="absolute left-0 right-0 top-[22px] hidden h-px bg-border md:block" aria-hidden><span className="block h-full w-1/4 bg-linear-to-r from-transparent via-primary to-transparent" style={{ animation: 'vgScan 4s linear infinite' }} /></span>
          {steps.map((s, i) => (
            <li key={s.title} className="relative md:pr-10">
              <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-lg border border-primary/50 bg-background text-primary"><s.icon className="h-5 w-5" aria-hidden /></span>
              <p className="num mt-6 text-sm text-muted-foreground">{String(i + 1).padStart(2, '0')}</p>
              <h3 className="mt-1 text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** 04 – connector compatibility and city coverage (counted from real station data). */
export function CompatibilitySection({ stations }: { stations: StationSummary[] | undefined }) {
  const { t } = useTranslation();
  const types = useMemo(() => {
    const m = new Map<string, number>();
    (stations ?? []).forEach((s) => s.connectorTypes.forEach((ct) => m.set(ct, (m.get(ct) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [stations]);
  const cities = useMemo(() => {
    const m = new Map<string, number>();
    (stations ?? []).forEach((s) => m.set(s.city, (m.get(s.city) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [stations]);
  const maxT = types[0]?.[1] ?? 1, maxC = cities[0]?.[1] ?? 1;
  const Bar = ({ label, n, max, unit }: { label: ReactNode; n: number; max: number; unit?: string }) => (
    <li className="grid grid-cols-[7.5rem_1fr_3.5rem] items-center gap-3 text-sm">
      <span className="truncate font-semibold">{label}</span>
      <span className="h-2 overflow-hidden rounded-[2px] bg-interactive"><span className="block h-full bg-primary" style={{ width: `${(n / max) * 100}%` }} /></span>
      <span className="num text-right text-muted-foreground">{n}{unit}</span>
    </li>
  );
  return (
    <section className="border-t border-border bg-surface" aria-labelledby="h-compat">
      <div className="mx-auto grid max-w-[1320px] gap-14 px-5 py-24 lg:grid-cols-3 lg:gap-16">
        <SectionHead id="h-compat" kicker={t('volt.home.compatK')} title={t('volt.home.compatT')} text={t('volt.home.compatD')} />
        <div>
          <p className="eyebrow mb-4">{t('volt.home.compatT')}</p>
          <ul className="space-y-3">{types.map(([k, n]) => <Bar key={k} label={k} n={n} max={maxT} />)}</ul>
        </div>
        <div>
          <p className="eyebrow mb-4">{t('volt.home.citiesT')}</p>
          <ul className="space-y-3">{cities.map(([k, n]) => <Bar key={k} label={k} n={n} max={maxC} />)}</ul>
        </div>
      </div>
    </section>
  );
}

/** 05 – price range across the network (min / median / max of the published tariffs). */
export function PricingSection({ stations }: { stations: StationSummary[] | undefined }) {
  const { t } = useTranslation();
  const prices = (stations ?? []).map((s) => s.pricePerKwh).filter((p): p is number => p != null).sort((a, b) => a - b);
  const med = prices.length ? prices[Math.floor(prices.length / 2)] : null;
  const cells = [
    { l: t('volt.home.priceMin'), v: prices[0] ?? null },
    { l: t('volt.home.priceMed'), v: med, hi: true },
    { l: t('volt.home.priceMax'), v: prices[prices.length - 1] ?? null },
  ];
  return (
    <section className="border-t border-border" aria-labelledby="h-price">
      <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 lg:grid-cols-[0.9fr_1.4fr] lg:gap-20">
        <SectionHead id="h-price" kicker={t('volt.home.priceK')} title={t('volt.home.priceT')} text={t('volt.home.priceD')} />
        <div>
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
            {cells.map((c) => (
              <div key={c.l} className="bg-background p-6">
                <p className="eyebrow">{c.l}</p>
                <p className={cn('num mt-3 text-[2.5rem] font-medium leading-none', c.hi && 'text-volt')}>{c.v != null ? money(c.v) : '—'}</p>
                <p className="mt-2 text-xs text-muted-foreground">{t('volt.home.perKwh')}</p>
              </div>
            ))}
          </div>
          <p className="vg-inset mt-4 px-4 py-3 font-mono text-[12.5px] text-muted-foreground">Σ = {t('volt.home.formula')}</p>
        </div>
      </div>
    </section>
  );
}

/** 06 – drivers vs operators. */
export function AudienceSection() {
  const { t } = useTranslation();
  const col = (title: string, keys: string[], tone: string, photo: 'driver' | 'technician') => (
    <div className="vg-panel overflow-hidden p-7 sm:p-9">
      <div className="-mx-7 -mt-7 mb-7 h-52 overflow-hidden border-b border-border sm:-mx-9 sm:-mt-9 sm:h-60">
        <Photo id={photo} alt={t(`volt.photo.${photo}`)} sizes="(min-width: 1024px) 40vw, 100vw" />
      </div>
      <h3 className="text-2xl font-semibold">{title}</h3>
      <ul className="mt-6 space-y-4">
        {keys.map((k) => <li key={k} className="flex gap-3 text-[15px]"><Check className={cn('mt-0.5 h-4 w-4 shrink-0', tone)} aria-hidden />{t(`volt.home.${k}`)}</li>)}
      </ul>
    </div>
  );
  return (
    <section className="border-t border-border bg-surface" aria-labelledby="h-for">
      <div className="mx-auto max-w-[1320px] px-5 py-24">
        <SectionHead id="h-for" kicker={t('volt.home.forK')} title={`${t('volt.home.driversT')} · ${t('volt.home.operatorsT')}`} />
        <div className="mt-12 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          {col(t('volt.home.driversT'), ['d1', 'd2', 'd3', 'd4'], 'text-volt', 'driver')}
          {col(t('volt.home.operatorsT'), ['o1', 'o2', 'o3', 'o4'], 'text-accent', 'technician')}
        </div>
      </div>
    </section>
  );
}

/** 07 – FAQ with native disclosure widgets (keyboard + screen-reader friendly). */
export function FaqSection() {
  const { t } = useTranslation();
  return (
    <section className="border-t border-border" aria-labelledby="h-faq">
      <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 lg:grid-cols-[0.9fr_1.4fr] lg:gap-20">
        <SectionHead id="h-faq" kicker={t('volt.home.faqK')} title={t('volt.home.faqT')} />
        <div className="divide-y divide-border border-y border-border">
          {[1, 2, 3, 4, 5].map((i) => (
            <details key={i} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
                {t(`volt.home.q${i}`)}<ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t(`volt.home.a${i}`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

