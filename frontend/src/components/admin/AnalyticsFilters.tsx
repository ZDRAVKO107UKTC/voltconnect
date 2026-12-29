import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Input, Select } from '@/components/ui/form';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { todayIso } from '@/lib/format';
import type { Operator, StationSummary } from '@/lib/types';

export interface AFilter { from: string; to: string; city: string; operatorId: string; stationId: string }

export function defaultFilter(days = 30): AFilter {
  const to = todayIso();
  const d = new Date(`${to}T12:00:00`);
  d.setDate(d.getDate() - days + 1);
  return { from: d.toISOString().slice(0, 10), to, city: '', operatorId: '', stationId: '' };
}

export function AnalyticsFilters({ value, onChange }: { value: AFilter; onChange: (f: AFilter) => void }) {
  const { t } = useTranslation();
  const { hasRole } = useAuth();
  const cities = useQuery({ queryKey: ['stations', 'cities'], queryFn: () => api<string[]>('/stations/cities'), staleTime: 300_000 });
  const operators = useQuery({ queryKey: ['operators'], queryFn: () => api<Operator[]>('/users/operators'), enabled: hasRole('ADMIN'), staleTime: 300_000 });
  const stations = useQuery({ queryKey: ['stations', 'managed'], queryFn: () => api<StationSummary[]>('/stations/managed'), staleTime: 60_000 });
  const set = (k: keyof AFilter) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  const presets = [7, 30, 90, 365];
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-foreground/6 bg-card p-2 shadow-card">
      <div className="flex w-full rounded-full bg-foreground/6 p-1 sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none" role="group" aria-label={t('analytics.period')}>{presets.map((d) => {
        const active = value.from === defaultFilter(d).from && value.to === defaultFilter(d).to;
        return <button key={d} type="button" aria-pressed={active} onClick={() => onChange({ ...defaultFilter(d), city: value.city, operatorId: value.operatorId, stationId: value.stationId })}
          className={`h-8 rounded-full px-3.5 text-xs font-medium transition-colors duration-150 ${active ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}>{d === 365 ? t('analytics.year') : `${d} ${t('analytics.days')}`}</button>;
      })}</div>
      <span className="hidden h-6 w-px bg-border md:block" aria-hidden />
      <Input aria-label={t('common.from')} type="date" className="h-9 w-full sm:w-auto" value={value.from} max={value.to} onChange={set('from')} />
      <Input aria-label={t('common.to')} type="date" className="h-9 w-full sm:w-auto" value={value.to} min={value.from} onChange={set('to')} />
      <Select aria-label={t('common.city')} className="h-9 w-full sm:w-auto" value={value.city} onChange={set('city')}>
        <option value="">{t('common.city')}: {t('common.all')}</option>{cities.data?.map((c) => <option key={c}>{c}</option>)}
      </Select>
      {hasRole('ADMIN') && (
        <Select aria-label={t('station.operator')} className="h-9 w-full sm:w-auto" value={value.operatorId} onChange={set('operatorId')}>
          <option value="">{t('station.operator')}: {t('common.all')}</option>{operators.data?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </Select>
      )}
      <Select aria-label={t('common.station')} className="h-9 w-full sm:w-48" value={value.stationId} onChange={set('stationId')}>
        <option value="">{t('common.station')}: {t('common.all')}</option>
        {stations.data?.filter((s) => !value.city || s.city === value.city).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </Select>
    </div>
  );
}
