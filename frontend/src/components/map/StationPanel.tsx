import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, Clock, ExternalLink, Navigation, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/feedback';
import { ConnectorMatrix } from '@/components/volt/ConnectorMatrix';
import { SignalPulse, signalFrom } from '@/components/volt/SignalPulse';
import { VoltNode } from '@/components/volt/VoltNode';
import { LiveMetric } from '@/components/volt/LiveMetric';
import { StationPhoto } from '@/components/photo/Photo';
import { api } from '@/lib/api';
import { money, num, navigationUrl } from '@/lib/format';
import type { StationDetail, StationSummary } from '@/lib/types';

/** Contextual station panel of the Network Explorer (side panel on desktop, bottom sheet on mobile). */
export function StationPanel({ station: s, onClose }: { station: StationSummary; onClose: () => void }) {
  const { t } = useTranslation();
  const d = useQuery({ queryKey: ['station', s.id], queryFn: () => api<StationDetail>(`/stations/${s.id}`) });
  const canReserve = s.commStatus === 'ONLINE' && s.operationalStatus === 'ACTIVE' && s.connectorsAvailable > 0;
  const tariff = d.data?.tariff;
  return (
    <section className="flex h-full flex-col" aria-labelledby="panel-title">
      <header className="flex items-start gap-3 border-b border-border p-4">
        <VoltNode status={s.markerStatus} available={s.connectorsAvailable} total={s.connectorsTotal} size={44} />
        <div className="min-w-0 flex-1">
          <p className="num text-[11px] text-muted-foreground">{s.code}</p>
          <h2 id="panel-title" className="text-lg font-semibold leading-tight">{s.name}</h2>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{s.address}, {s.city}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t('common.close')}><X className="h-4 w-4" /></Button>
      </header>
      <div className="scroll-thin flex-1 space-y-5 overflow-y-auto p-4">
        <StationPhoto stationId={s.id} className="h-32 rounded-xl border border-border" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SignalPulse state={signalFrom(s.commStatus, { faulted: s.markerStatus === 'FAULTED', lastHeartbeatAt: d.data?.lastHeartbeatAt })} />
          <span className="text-xs font-semibold text-muted-foreground">{t(`marker.${s.markerStatus}`)}</span>
        </div>
        <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-background/50 p-3">
          <LiveMetric size="sm" label={t('map.free')} value={`${s.connectorsAvailable}/${s.connectorsTotal}`} tone={s.connectorsAvailable ? 'volt' : 'default'} />
          <LiveMetric size="sm" label={t('station.maxPower')} value={num(s.maxPowerKw, 0)} unit="kW" />
          <LiveMetric size="sm" label={t('map.price')} value={s.pricePerKwh != null ? money(s.pricePerKwh, s.currency) : '—'} unit={s.pricePerKwh != null ? t('common.perKwh') : undefined} />
        </div>
        <div>
          <p className="eyebrow mb-2">{t('volt.matrix.title')}</p>
          {d.isLoading ? <div className="grid grid-cols-2 gap-2"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
            : d.data ? <ConnectorMatrix compact items={d.data.connectors} /> : null}
        </div>
        {tariff && (
          <dl className="space-y-1.5 rounded-lg border border-border p-3 text-sm">
            <p className="eyebrow mb-1">{tariff.name}</p>
            <div className="flex justify-between"><dt className="text-muted-foreground">{t('session.energy')}</dt><dd className="num">{money(tariff.pricePerKwh, tariff.currency)}{t('common.perKwh')}</dd></div>
            {tariff.startFee > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">{t('station.startFee')}</dt><dd className="num">{money(tariff.startFee, tariff.currency)}</dd></div>}
            {tariff.pricePerMinute > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">{t('station.perMinute')}</dt><dd className="num">{money(tariff.pricePerMinute, tariff.currency)}{t('common.perMin')}</dd></div>}
            {tariff.nightPricePerKwh != null && <div className="flex justify-between"><dt className="text-muted-foreground">{t('station.night')} {tariff.nightStart?.slice(0, 5)}–{tariff.nightEnd?.slice(0, 5)}</dt><dd className="num">{money(tariff.nightPricePerKwh, tariff.currency)}{t('common.perKwh')}</dd></div>}
          </dl>
        )}
        <p className="flex items-center justify-between gap-2 text-sm"><span className="flex items-center gap-1.5 text-muted-foreground"><Clock className="h-3.5 w-3.5" aria-hidden />{t('map.hours')}</span><span className="font-medium">{s.openingHours}</span></p>
        {s.distanceKm != null && <p className="flex items-center justify-between gap-2 text-sm"><span className="text-muted-foreground">{t('map.distance')}</span><span className="num">{num(s.distanceKm, 1)} km</span></p>}
      </div>
      <footer className="grid grid-cols-2 gap-2 border-t border-border p-4">
        {canReserve ? (
          <Button asChild className="col-span-2"><Link to={`/stations/${s.id}/reserve`}><CalendarPlus className="h-4 w-4" aria-hidden />{t('map.reserve')}</Link></Button>
        ) : null}
        <Button asChild variant="secondary"><a href={navigationUrl(s.latitude, s.longitude)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" aria-hidden />{t('map.navigate')}</a></Button>
        <Button asChild variant="outline"><Link to={`/stations/${s.id}`}><ExternalLink className="h-4 w-4" aria-hidden />{t('common.details')}</Link></Button>
      </footer>
    </section>
  );
}
