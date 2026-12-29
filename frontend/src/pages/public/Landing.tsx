import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowRight, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/feedback';
import { EnergyFlow, type FlowNode } from '@/components/volt/EnergyFlow';
import { Photo } from '@/components/photo/Photo';
import { api } from '@/lib/api';
import type { StationSummary } from '@/lib/types';
import { AudienceSection, CompatibilitySection, FaqSection, NetworkSection, PreviewSection, PricingSection, ProcessSection } from './landingSections';

function Hero({ stations }: { stations: StationSummary[] | undefined }) {
  const { t } = useTranslation();
  const total = stations?.length ?? 0;
  const online = stations?.filter((s) => s.commStatus === 'ONLINE').length ?? 0;
  const free = stations?.reduce((a, s) => a + s.connectorsAvailable, 0) ?? 0;
  const cities = new Set(stations?.map((s) => s.city)).size;
  const charging = stations?.filter((s) => s.markerStatus === 'OCCUPIED' || s.markerStatus === 'LIMITED').length ?? 0;
  // Pulse intensity = share of connectors currently not free on an online station (real OCPP statuses, no kW invented).
  const nodes: FlowNode[] = (stations ?? []).filter((s) => s.connectorsTotal > 0).slice(0, 18).map((s) => ({
    id: s.id, label: s.code.replace('VC-DEMO-', '#'), status: s.markerStatus,
    load: s.commStatus === 'ONLINE' && s.markerStatus !== 'FAULTED' ? (s.connectorsTotal - s.connectorsAvailable) / s.connectorsTotal : 0,
  }));
  const kpis = [
    { v: online, l: t('volt.home.kOnline') },
    { v: free, l: t('volt.home.kFree'), hi: true },
    { v: charging, l: t('volt.home.kCharging') },
    { v: cities, l: t('volt.home.kCities') },
  ];
  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-title">
      <div className="pointer-events-none absolute inset-0 -z-20" aria-hidden>
        <Photo id="hero" sizes="100vw" eager className="object-[65%_center] opacity-40 dark:opacity-50" />
        <div className="absolute inset-0 bg-linear-to-r from-background via-background/85 to-background/30" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-linear-to-t from-background to-transparent" />
      </div>
      <div className="vg-grid pointer-events-none absolute inset-0 -z-10 mask-[radial-gradient(70%_70%_at_70%_40%,black,transparent)]" aria-hidden />
      <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-5 pb-16 pt-12 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-10 lg:pt-6">
        <div className="relative z-10" style={{ animation: 'vgFadeUp 600ms both' }}>
          <p className="inline-flex items-center gap-2.5 rounded-md border border-border bg-surface px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            <span className="relative flex h-2 w-2" aria-hidden><span className="absolute inset-0 rounded-full bg-success" style={{ animation: 'vgPulse 1.8s ease-out infinite' }} /><span className="relative h-2 w-2 rounded-full bg-success" /></span>
            {stations ? t('volt.home.status', { online, total }) : t('common.loading')}
          </p>
          <h1 id="hero-title" className="mt-7 text-[clamp(3rem,8.4vw,7.25rem)] font-semibold leading-[0.9] tracking-[-0.055em]">
            {t('volt.home.headline').split(' ').map((w, i, a) => (
              <span key={i} className={i === a.length - 1 ? 'text-volt' : undefined}>{w}{i < a.length - 1 ? ' ' : ''}</span>
            ))}
          </h1>
          <p className="mt-7 max-w-136 text-lg leading-relaxed text-muted-foreground">{t('volt.home.lead')}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button asChild size="lg"><Link to="/map">{t('volt.home.cta')}<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>
            <Button asChild size="lg" variant="outline"><a href="#network">{t('volt.home.cta2')}<ArrowDownRight className="h-4 w-4" aria-hidden /></a></Button>
          </div>
          <dl className="mt-12 grid max-w-136 grid-cols-2 gap-x-8 gap-y-6 border-t border-border pt-6 sm:grid-cols-4">
            {kpis.map((k) => (
              <div key={k.l}>
                <dt className="sr-only">{k.l}</dt>
                <dd className={`num text-[2rem] font-medium leading-none ${k.hi ? 'text-volt' : ''}`}>{stations ? k.v : <Skeleton className="h-8 w-12" />}</dd>
                <p className="mt-2 text-xs leading-snug text-muted-foreground" aria-hidden>{k.l}</p>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative">
          <div className="relative aspect-600/460 w-full perspective-[1400px]">
            <div className="h-full w-full transform-[rotateX(14deg)_rotateZ(-2deg)] transform-3d">
              {stations ? <EnergyFlow nodes={nodes} intro /> : <Skeleton className="h-full w-full" />}
            </div>
          </div>
          <p className="mt-2 flex items-center justify-center gap-1.5 font-mono text-[10.5px] uppercase tracking-widest text-warning">
            <FlaskConical className="h-3 w-3" aria-hidden />{t('volt.simulated')} · {t('volt.simulatedHint')}
          </p>
        </div>
      </div>
    </section>
  );
}

export default function Landing() {
  const { t } = useTranslation();
  const { data: stations } = useQuery({ queryKey: ['stations', 'landing'], queryFn: () => api<StationSummary[]>('/stations/map'), refetchInterval: 30_000 });
  return (
    <div>
      <Hero stations={stations} />
      <NetworkSection stations={stations} />
      <PreviewSection stations={stations} />
      <ProcessSection />
      <CompatibilitySection stations={stations} />
      <PricingSection stations={stations} />
      <AudienceSection />
      <FaqSection />
      <section className="relative isolate overflow-hidden border-t border-border" aria-labelledby="h-final">
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
          <Photo id="station4" sizes="100vw" className="opacity-35 dark:opacity-45" />
          <div className="absolute inset-0 bg-linear-to-t from-background via-background/80 to-background/50" />
        </div>
        <div className="vg-grid pointer-events-none absolute inset-0 mask-[linear-gradient(to_top,black,transparent)]" aria-hidden />
        <div className="relative mx-auto flex max-w-[1320px] flex-col items-start gap-8 px-5 py-28 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow text-primary">{t('volt.tagline')}</p>
            <h2 id="h-final" className="mt-4 max-w-3xl text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[0.95] tracking-tighter">{t('volt.home.finalT')}</h2>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">{t('volt.home.finalD')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/register">{t('landing.getStarted')}</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/map">{t('volt.home.cta')}</Link></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
