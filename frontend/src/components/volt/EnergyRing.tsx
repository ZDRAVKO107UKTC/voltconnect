import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { num } from '@/lib/format';
import { cn } from '@/lib/utils';

export type RingPhase = 'connecting' | 'preparing' | 'charging' | 'suspended' | 'finishing' | 'completed' | 'faulted' | 'idle';

const SEGMENTS = 48;
const PHASE_COLOR: Record<RingPhase, string> = {
  connecting: 'hsl(var(--accent))', preparing: 'hsl(var(--accent))', charging: 'hsl(var(--volt))', suspended: 'hsl(var(--warning))',
  finishing: 'hsl(var(--accent))', completed: 'hsl(var(--success))', faulted: 'hsl(var(--danger))', idle: 'hsl(var(--subtle-foreground))',
};

/**
 * Segmented energy ring. Outer segments show state of charge when the station reports it; otherwise they show
 * power relative to the connector maximum (and the centre shows delivered energy, never an invented SoC).
 * The inner arc is current power / max power; a flowing dash runs around it while energy is moving.
 */
export function EnergyRing({ soc, powerKw, maxPowerKw, energyKwh, phase = 'charging', size = 320, className }: {
  soc: number | null; powerKw: number | null; maxPowerKw: number; energyKwh: number; phase?: RingPhase; size?: number; className?: string;
}) {
  const { t } = useTranslation();
  const id = useId().replace(/:/g, '');
  const color = PHASE_COLOR[phase];
  const powerFrac = maxPowerKw > 0 && powerKw ? Math.min(1, Math.max(0, powerKw / maxPowerKw)) : 0;
  const fill = soc !== null ? Math.min(1, Math.max(0, soc / 100)) : powerFrac;
  const lit = Math.round(fill * SEGMENTS);
  const flowing = phase === 'charging' && (powerKw ?? 0) > 0.2;
  const c = 160;
  const rOuter = 142, rInner = 112;
  const circ = 2 * Math.PI * rInner;
  const label = soc !== null
    ? `${t('volt.ring.soc')} ${Math.round(soc)}%, ${t('volt.ring.power')} ${num(powerKw, 1)} kW`
    : `${t('volt.ring.energy')} ${num(energyKwh, 2)} kWh, ${t('volt.ring.power')} ${num(powerKw, 1)} kW`;

  return (
    <div className={cn('relative mx-auto aspect-square w-full', className)} style={{ maxWidth: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 320 320" className="h-full w-full">
        <defs>
          <radialGradient id={`g${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor={color} stopOpacity="0" />
            <stop offset="100%" stopColor={color} stopOpacity={flowing ? 0.14 : 0.05} />
          </radialGradient>
        </defs>
        <circle cx={c} cy={c} r="158" fill={`url(#g${id})`} />
        {/* outer segmented scale */}
        {Array.from({ length: SEGMENTS }).map((_, i) => {
          const a = (i / SEGMENTS) * Math.PI * 2 - Math.PI / 2;
          const a2 = a + (Math.PI * 2) / SEGMENTS * 0.62;
          const p = (ang: number, r: number) => `${c + Math.cos(ang) * r} ${c + Math.sin(ang) * r}`;
          const on = i < lit;
          return (
            <path key={i} d={`M${p(a, rOuter - 14)} L${p(a, rOuter)} A${rOuter} ${rOuter} 0 0 1 ${p(a2, rOuter)} L${p(a2, rOuter - 14)} A${rOuter - 14} ${rOuter - 14} 0 0 0 ${p(a, rOuter - 14)}Z`}
              fill={on ? color : 'hsl(var(--border))'} opacity={on ? 0.35 + 0.65 * ((i + 1) / Math.max(1, lit)) : 0.7}
              style={{ transition: 'fill 300ms, opacity 300ms' }} />
          );
        })}
        {/* tick marks every 25% */}
        {[0, 0.25, 0.5, 0.75].map((f) => {
          const a = f * Math.PI * 2 - Math.PI / 2;
          return <line key={f} x1={c + Math.cos(a) * 122} y1={c + Math.sin(a) * 122} x2={c + Math.cos(a) * 126} y2={c + Math.sin(a) * 126} stroke="hsl(var(--muted-foreground))" strokeWidth="1.5" />;
        })}
        {/* inner power arc */}
        <circle cx={c} cy={c} r={rInner} fill="none" stroke="hsl(var(--border))" strokeWidth="3" />
        <circle cx={c} cy={c} r={rInner} fill="none" stroke="hsl(var(--accent))" strokeWidth="3" strokeLinecap="round"
          strokeDasharray={`${powerFrac * circ} ${circ}`} transform={`rotate(-90 ${c} ${c})`} style={{ transition: 'stroke-dasharray 500ms ease-out' }} />
        {flowing && (
          <circle cx={c} cy={c} r={rInner - 9} fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="2 12" opacity="0.8"
            style={{ animation: `energyDash ${Math.max(0.5, 2.4 - powerFrac * 1.9)}s linear infinite`, transformOrigin: 'center' }} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>
        {soc !== null ? (
          <>
            <span className="eyebrow">{t('volt.ring.soc')}</span>
            <span className="num text-[clamp(2.75rem,12vw,4.5rem)] font-medium leading-none" style={{ color }}>{Math.round(soc)}<span className="text-[0.4em] text-muted-foreground">%</span></span>
          </>
        ) : (
          <>
            <span className="eyebrow">{t('volt.ring.energy')}</span>
            <span className="num text-[clamp(2.25rem,10vw,3.6rem)] font-medium leading-none" style={{ color }}>{num(energyKwh, 2)}<span className="ml-1 text-[0.36em] text-muted-foreground">kWh</span></span>
          </>
        )}
        <span className="num mt-3 text-lg text-accent">{num(powerKw, 1)} <span className="text-xs text-muted-foreground">kW</span></span>
        <span className="mt-0.5 text-[11px] text-muted-foreground">{t('volt.ring.ofMax', { max: num(maxPowerKw, 0) })}</span>
      </div>
    </div>
  );
}
