import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Crosshair, Layers, List, MapPinOff, RotateCcw, Search, SlidersHorizontal, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select } from '@/components/ui/form';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { StationMap } from '@/components/map/StationMap';
import { StationPanel } from '@/components/map/StationPanel';
import { VoltNode } from '@/components/volt/VoltNode';
import { api } from '@/lib/api';
import { money, num } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';
import { cn } from '@/lib/utils';
import type { MarkerStatus, StationSummary } from '@/lib/types';

interface ConnectorTypeDto { code: string; name: string; currentType: string }
const STATUSES: MarkerStatus[] = ['AVAILABLE', 'LIMITED', 'OCCUPIED', 'FAULTED', 'OFFLINE'];
const floating = 'rounded-lg border border-border bg-card/95 shadow-[0_12px_32px_-16px_rgb(0_0_0/0.7)] backdrop-blur-sm';

/** Network Explorer: synchronized list + map + contextual station panel. */
export default function MapPage() {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [type, setType] = useState('');
  const [minPower, setMinPower] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [selected, setSelected] = useState<StationSummary | null>(null);
  const [focus, setFocus] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [mobileList, setMobileList] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const dq = useDebounced(q);
  const dPrice = useDebounced(maxPrice);
  const activeFilters = [city, type, minPower, maxPrice].filter(Boolean).length + (onlyAvailable ? 1 : 0);

  const query = { q: dq, city, connectorType: type, minPowerKw: minPower, maxPricePerKwh: dPrice, onlyAvailable, lat: pos?.lat, lng: pos?.lng };
  const stations = useQuery({ queryKey: ['stations', 'map', query], queryFn: () => api<StationSummary[]>('/stations/map', { query }), placeholderData: (p) => p });
  const cities = useQuery({ queryKey: ['stations', 'cities'], queryFn: () => api<string[]>('/stations/cities'), staleTime: 300_000 });
  const types = useQuery({ queryKey: ['connector-types'], queryFn: () => api<ConnectorTypeDto[]>('/connectors/types'), staleTime: 300_000 });

  const list = useMemo(() => {
    const l = stations.data || [];
    return pos ? [...l].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)) : l;
  }, [stations.data, pos]);
  const current = selected ? list.find((s) => s.id === selected.id) ?? selected : null;
  const counts = useMemo(() => list.reduce<Record<string, number>>((a, s) => ({ ...a, [s.markerStatus]: (a[s.markerStatus] || 0) + 1 }), {}), [list]);

  const locate = () => {
    if (!navigator.geolocation) return toast.error(t('map.locationDenied'));
    navigator.geolocation.getCurrentPosition(
      (p) => { const c = { lat: p.coords.latitude, lng: p.coords.longitude }; setPos(c); setFocus({ ...c, zoom: 12 }); },
      () => toast.error(t('map.locationDenied')),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };
  const reset = () => { setCity(''); setType(''); setMinPower(''); setMaxPrice(''); setOnlyAvailable(false); };
  const select = useCallback((s: StationSummary) => { setSelected(s); setFocus({ lat: s.latitude, lng: s.longitude, zoom: 14 }); }, []);
  const close = useCallback(() => setSelected(null), []);

  const filters = (
    <div id="map-filters" className="space-y-3 border-b border-border p-4">
      <Field label={t('common.city')} htmlFor="f-city">
        <Select id="f-city" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">{t('common.all')}</option>
          {cities.data?.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold">{t('map.connectorType')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {[{ code: '', name: t('common.all') }, ...(types.data ?? [])].map((c) => (
            <button key={c.code || 'all'} type="button" aria-pressed={type === c.code} onClick={() => setType(c.code)}
              className={cn('h-8 rounded-md border px-2.5 text-xs font-semibold transition-colors', type === c.code ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-input hover:text-foreground')}>{c.name}</button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('map.minPower')} htmlFor="f-power">
          <Select id="f-power" value={minPower} onChange={(e) => setMinPower(e.target.value)}>
            <option value="">{t('map.anyPower')}</option>
            {[11, 22, 50, 100, 150].map((p) => <option key={p} value={p}>≥ {p} kW</option>)}
          </Select>
        </Field>
        <Field label={`${t('map.maxPrice')} (EUR)`} htmlFor="f-price">
          <Input id="f-price" type="number" inputMode="decimal" min="0" step="0.01" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Checkbox label={t('map.onlyAvailable')} checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />
        <Button variant="link" size="sm" onClick={reset} disabled={!activeFilters}><RotateCcw className="h-3.5 w-3.5" aria-hidden />{t('map.resetFilters')}</Button>
      </div>
    </div>
  );

  const results = (
    <ul className="scroll-thin flex-1 overflow-y-auto p-2" aria-label={t('map.list')}>
      {stations.isLoading && Array.from({ length: 6 }).map((_, i) => <li key={i} className="p-1.5"><Skeleton className="h-[72px]" /></li>)}
      {list.map((s) => (
        <li key={s.id}>
          <button type="button" aria-current={current?.id === s.id || undefined} onClick={() => { select(s); setMobileList(false); }}
            className={cn('flex w-full items-center gap-3 rounded-md border border-transparent p-2.5 text-left transition-colors duration-150 hover:bg-interactive/60',
              current?.id === s.id && 'border-primary/50 bg-primary/6 hover:bg-primary/8')}>
            <VoltNode status={s.markerStatus} available={s.connectorsAvailable} total={s.connectorsTotal} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold" title={s.name}>{s.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{s.city}{s.distanceKm != null && ` · ${num(s.distanceKm, 1)} km`} · {s.connectorTypes.slice(0, 2).join(' · ')}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="num block text-sm"><span className={s.connectorsAvailable ? 'text-volt' : 'text-muted-foreground'}>{s.connectorsAvailable}</span><span className="text-muted-foreground">/{s.connectorsTotal}</span></span>
              <span className="num flex items-center justify-end gap-0.5 text-[11px] text-muted-foreground"><Zap className="h-3 w-3" aria-hidden />{num(s.maxPowerKw, 0)}{s.pricePerKwh != null && ` · ${money(s.pricePerKwh, s.currency)}`}</span>
            </span>
          </button>
        </li>
      ))}
      {stations.data && !list.length && (
        <li className="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-muted-foreground">
          <MapPinOff className="h-6 w-6" aria-hidden />{t('map.noResults')}
          {activeFilters > 0 && <Button variant="outline" size="sm" onClick={reset}>{t('map.resetFilters')}</Button>}
        </li>
      )}
    </ul>
  );

  const searchBox = (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input type="search" className="pl-9" placeholder={t('map.searchPlaceholder')} aria-label={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-9.6rem)] min-h-[480px] lg:h-[calc(100dvh-5.6rem)] xl:h-[calc(100dvh-4rem)]">
      <h1 className="sr-only">{t('map.title')}</h1>
      {/* Search panel (desktop: collapsible column; mobile: sheet) */}
      <aside className={cn('z-460 flex-col border-r border-border bg-surface',
        mobileList ? 'absolute inset-0 flex' : 'hidden', 'lg:static lg:flex', panelOpen ? 'lg:w-[360px]' : 'lg:hidden')} aria-label={t('map.list')}>
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex items-center justify-between">
            <p className="eyebrow">{t('volt.nav.networkMap')}</p>
            <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setMobileList(false)} aria-label={t('common.close')}><X className="h-4 w-4" /></Button>
          </div>
          {searchBox}
          <div className="flex items-center gap-2">
            <Button size="sm" variant={showFilters ? 'secondary' : 'outline'} onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-controls="map-filters" className="flex-1">
              <SlidersHorizontal className="h-4 w-4" aria-hidden />{t('common.filter')}
              {activeFilters > 0 && <span className="num rounded-[4px] bg-primary px-1.5 text-[11px] text-primary-foreground">{activeFilters}</span>}
            </Button>
            <Button size="sm" variant="outline" onClick={locate} aria-pressed={!!pos} className="flex-1"><Crosshair className={cn('h-4 w-4', pos && 'text-accent')} aria-hidden />{t('map.nearMe')}</Button>
          </div>
        </div>
        {showFilters && filters}
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-xs">
          <span className="font-semibold" aria-live="polite">{stations.data ? `${list.length} ${t('map.results')}` : t('common.loading')}</span>
          <span className="flex items-center gap-2 text-muted-foreground">{pos && t('map.sortedByDistance')}<span className="num text-volt">{counts.AVAILABLE ?? 0}</span>/<span className="num">{list.length}</span></span>
        </div>
        {results}
      </aside>

      <div className="relative min-w-0 flex-1">
        {stations.isError ? <div className="p-6"><ErrorState error={stations.error} onRetry={() => stations.refetch()} /></div> : (
          <StationMap stations={list} selected={current} onSelect={select} focus={focus} userPos={pos} layoutKey={`${panelOpen}-${!!current}`} />
        )}
        {/* floating controls */}
        <div className="absolute left-3 right-3 top-3 z-440 flex items-start gap-2 lg:right-auto">
          <Button variant="secondary" size="icon" className={cn(floating, 'hidden lg:inline-flex')} onClick={() => setPanelOpen((v) => !v)} aria-expanded={panelOpen} aria-label={t('map.list')}>
            {panelOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
          <div className={cn(floating, 'flex-1 lg:hidden')}>{searchBox}</div>
          <Button variant="secondary" size="icon" className={cn(floating, 'lg:hidden')} onClick={() => setMobileList(true)} aria-label={t('map.list')}><List className="h-4 w-4" /></Button>
          <Button variant="secondary" size="icon" className={cn(floating, 'lg:hidden')} onClick={locate} aria-pressed={!!pos} aria-label={t('map.nearMe')}><Crosshair className={cn('h-4 w-4', pos && 'text-accent')} /></Button>
        </div>
        <div className={cn(floating, 'absolute bottom-6 left-3 z-440 text-xs', current && 'max-lg:hidden')}>
          <button type="button" onClick={() => setLegendOpen((v) => !v)} aria-expanded={legendOpen} className="flex items-center gap-2 px-3 py-2 font-semibold">
            <Layers className="h-3.5 w-3.5" aria-hidden />{t('map.legend')}
          </button>
          {legendOpen && (
            <ul className="space-y-1.5 border-t border-border px-3 py-2.5">
              {STATUSES.map((k) => (
                <li key={k} className="flex items-center gap-2"><VoltNode status={k} available={k === 'OCCUPIED' || k === 'OFFLINE' ? 0 : 2} total={4} size={22} />
                  <span className="flex-1">{t(`marker.${k}`)}</span><span className="num text-muted-foreground">{counts[k] ?? 0}</span></li>
              ))}
            </ul>
          )}
        </div>
        {current && (
          <div className={cn('absolute z-450 overflow-hidden border border-border bg-card shadow-pop',
            'inset-x-0 bottom-0 max-h-[72%] rounded-t-xl', 'lg:inset-x-auto lg:bottom-3 lg:right-3 lg:top-3 lg:max-h-none lg:w-[380px] lg:rounded-xl')}>
            <StationPanel station={current} onClose={close} />
          </div>
        )}
      </div>
    </div>
  );
}
