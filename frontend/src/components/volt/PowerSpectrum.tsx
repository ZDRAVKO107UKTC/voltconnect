import { useTranslation } from 'react-i18next';
import { num } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface SpectrumItem { id: string | number; label: string; kw: number; sessions?: number }

const SHADES = ['hsl(var(--volt))', 'hsl(var(--accent))', 'hsl(var(--success))', '#6C8CFF', 'hsl(var(--warning))', '#A88BFF'];

/**
 * Horizontal power distribution: one bar split by station, widths proportional to the power currently
 * measured on their active sessions. The top `max` stations are shown; the rest are grouped.
 */
export function PowerSpectrum({ items, max = 6, className }: { items: SpectrumItem[]; max?: number; className?: string }) {
  const { t } = useTranslation();
  const sorted = [...items].filter((i) => i.kw > 0).sort((a, b) => b.kw - a.kw);
  const total = sorted.reduce((a, i) => a + i.kw, 0);
  const head = sorted.slice(0, max);
  const rest = sorted.slice(max);
  const rows = rest.length ? [...head, { id: 'rest', label: `${t('volt.spectrum.others')} (${rest.length})`, kw: rest.reduce((a, i) => a + i.kw, 0), sessions: rest.reduce((a, i) => a + (i.sessions ?? 0), 0) }] : head;
  if (!total) return <p className={cn('vg-inset flex h-24 items-center justify-center text-sm text-muted-foreground', className)}>{t('volt.spectrum.none')}</p>;
  return (
    <div className={className}>
      <div className="flex h-9 gap-[2px] overflow-hidden rounded-md" role="img"
        aria-label={`${t('volt.spectrum.title')}: ${rows.map((r) => `${r.label} ${num(r.kw, 1)} kW`).join(', ')}`}>
        {rows.map((r, i) => (
          <span key={r.id} className="relative h-full min-w-[3px] transition-[flex-grow] duration-500 ease-out" style={{ flexGrow: r.kw, background: SHADES[i % SHADES.length], opacity: r.id === 'rest' ? 0.45 : 1 }}>
            <span className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 5px, hsl(var(--background)) 5px 6px)' }} />
          </span>
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-6 gap-y-2">
        {rows.map((r, i) => (
          <li key={r.id} className="flex min-w-0 items-center gap-2.5 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: SHADES[i % SHADES.length], opacity: r.id === 'rest' ? 0.45 : 1 }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="num shrink-0 text-muted-foreground">{num((r.kw / total) * 100, 0)}%</span>
            <span className="num w-20 shrink-0 text-right">{num(r.kw, 1)} kW</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
