import { useTranslation } from 'react-i18next';
import { CalendarClock } from 'lucide-react';
import { num } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Connector, ConnectorStatus } from '@/lib/types';

type Tone = 'volt' | 'accent' | 'warning' | 'danger' | 'muted';
const TONE: Record<ConnectorStatus, Tone> = {
  AVAILABLE: 'volt', PREPARING: 'accent', CHARGING: 'accent', SUSPENDED: 'warning', FINISHING: 'accent', RESERVED: 'warning',
  FAULTED: 'danger', UNAVAILABLE: 'muted', OFFLINE: 'muted',
};
const CELL: Record<Tone, string> = {
  volt: 'border-volt/45 bg-volt/6', accent: 'border-accent/45 bg-accent/[0.07]', warning: 'border-warning/45 bg-warning/[0.07]',
  danger: 'border-danger/55 bg-danger/8', muted: 'border-border bg-background/40 opacity-75',
};
const TEXT: Record<Tone, string> = { volt: 'text-volt', accent: 'text-accent', warning: 'text-warning', danger: 'text-danger', muted: 'text-muted-foreground' };

export interface MatrixItem extends Pick<Connector, 'id' | 'connectorNumber' | 'typeName' | 'typeCode' | 'currentType' | 'maxPowerKw' | 'status'> {
  livePowerKw?: number | null;
  reserved?: boolean;
}

/**
 * Compact grid of every connector on a station: number, type, AC/DC, max power, live power (if a session is
 * running and the station reports it) and reservation flag. Selectable when `onSelect` is given.
 */
export function ConnectorMatrix({ items, selectedId, onSelect, isDisabled, className, compact }: {
  items: MatrixItem[]; selectedId?: number | null; onSelect?: (c: MatrixItem) => void; isDisabled?: (c: MatrixItem) => boolean; className?: string; compact?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={cn('grid gap-2', compact ? 'grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]', className)}
      role={onSelect ? 'radiogroup' : 'list'} aria-label={t('volt.matrix.title')}>
      {items.map((c) => {
        const tone = TONE[c.status];
        const active = c.status === 'CHARGING';
        const selected = selectedId === c.id;
        const body = (
          <>
            <div className="flex items-start justify-between gap-2">
              <span className="num text-lg font-semibold leading-none">{String(c.connectorNumber).padStart(2, '0')}</span>
              <span className={cn('rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold', c.currentType === 'DC' ? 'border-accent/40 text-accent' : 'border-border text-muted-foreground')}>{c.currentType}</span>
            </div>
            <p className="mt-2 truncate text-[13px] font-semibold">{c.typeName}</p>
            <div className="mt-1 flex items-baseline justify-between gap-2 text-[11px] text-muted-foreground">
              <span>{t('volt.matrix.max')} <span className="num text-foreground">{num(c.maxPowerKw, 0)}</span> kW</span>
              {active && c.livePowerKw != null && <span className="num text-accent">{num(c.livePowerKw, 1)} kW</span>}
            </div>
            <div className={cn('mt-2 flex items-center gap-1.5 text-[11.5px] font-semibold', TEXT[tone])}>
              <span className={cn('h-1.5 w-1.5 rounded-[2px] bg-current', active && 'animate-pulse-dot')} aria-hidden />
              {t(`connectorStatus.${c.status}`)}
              {c.reserved && c.status !== 'RESERVED' && <span className="ml-auto inline-flex items-center gap-1 text-warning"><CalendarClock className="h-3 w-3" aria-hidden />{t('volt.matrix.reserved')}</span>}
            </div>
            {active && <span className="pointer-events-none absolute inset-x-3 bottom-0 h-px overflow-hidden" aria-hidden><span className="block h-full w-1/3 bg-accent" style={{ animation: 'vgScan 1.6s linear infinite' }} /></span>}
          </>
        );
        const cls = cn('relative rounded-lg border p-3 text-left transition-colors duration-150', CELL[tone], compact && 'p-2.5',
          selected && 'ring-2 ring-primary ring-offset-2 ring-offset-background');
        return onSelect ? (
          <button key={c.id} type="button" role="radio" aria-checked={selected} disabled={isDisabled?.(c)} className={cn(cls, 'hover:border-primary/70 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-border')} onClick={() => onSelect(c)}>{body}</button>
        ) : <div key={c.id} role="listitem" className={cls}>{body}</div>;
      })}
    </div>
  );
}
