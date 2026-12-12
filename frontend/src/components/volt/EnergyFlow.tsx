import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { MarkerStatus } from '@/lib/types';
import { MARKER_COLORS } from '@/lib/format';
import { cn } from '@/lib/utils';

/** `kw` = measured power (shown as a label); without it `load` (share of connectors in use, 0–1) drives the pulses. */
export interface FlowNode { id: number | string; label: string; status: MarkerStatus; kw?: number; load?: number }

/**
 * Network graph: the central system (CSMS) in the middle, stations on two orbits. Each link carries
 * animated pulses whose speed and density follow the power measured at that station; idle links stay static.
 * Pass `intro` to play the one-off "nodes connect" entrance.
 */
export function EnergyFlow({ nodes, maxKw = 150, className, intro = false, showLabels = true }: {
  nodes: FlowNode[]; maxKw?: number; className?: string; intro?: boolean; showLabels?: boolean;
}) {
  const { t } = useTranslation();
  const W = 600, H = 460, cx = W / 2, cy = H / 2;
  const placed = useMemo(() => {
    const list = nodes.slice(0, 18);
    return list.map((n, i) => {
      const ring = i % 2;
      const k = list.length;
      const a = (i / k) * Math.PI * 2 - Math.PI / 2 + (ring ? Math.PI / k : 0);
      const r = ring ? 205 : 132;
      return { ...n, x: cx + Math.cos(a) * r * 1.15, y: cy + Math.sin(a) * r * 0.82 };
    });
  }, [nodes, cx, cy]);
  const totalKw = nodes.reduce((a, n) => a + (n.kw ?? 0), 0);
  const level = (n: FlowNode) => (n.kw != null ? Math.min(1, n.kw / maxKw) : Math.min(1, n.load ?? 0));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn('h-full w-full', className)} role="img"
      aria-label={`${t('volt.flow.title')}: ${nodes.length} ${t('volt.flow.nodes')}${totalKw ? `, ${totalKw.toFixed(1)} kW` : ''}`}>
      <defs>
        <radialGradient id="vgHub" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="hsl(var(--volt))" stopOpacity="0.35" /><stop offset="100%" stopColor="hsl(var(--volt))" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={152} ry={108} fill="none" stroke="hsl(var(--border))" strokeDasharray="2 6" />
      <ellipse cx={cx} cy={cy} rx={236} ry={168} fill="none" stroke="hsl(var(--border))" strokeDasharray="2 6" opacity="0.7" />
      {placed.map((n, i) => {
        const f = level(n);
        const active = f > 0.01 && n.status !== 'OFFLINE';
        const mx = (n.x + cx) / 2 + (n.y - cy) * 0.12, my = (n.y + cy) / 2 - (n.x - cx) * 0.12;
        const d = `M${n.x} ${n.y} Q${mx} ${my} ${cx} ${cy}`;
        return (
          <g key={n.id} style={intro ? { animation: `vgFadeUp 600ms ${200 + i * 70}ms both` } : undefined}>
            <path d={d} fill="none" stroke="hsl(var(--border))" strokeWidth="1.2" />
            {active && (
              <path d={d} fill="none" stroke="hsl(var(--volt))" strokeWidth={1.4 + f * 2} strokeLinecap="round" strokeDasharray={`3 ${16 - f * 8}`}
                style={{ animation: `energyDash ${(2.6 - f * 1.8).toFixed(2)}s linear infinite` }} opacity={0.55 + f * 0.45} />
            )}
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="70" fill="url(#vgHub)" />
      <g transform={`translate(${cx - 26} ${cy - 26})`}>
        <rect width="52" height="52" rx="12" fill="hsl(var(--card))" stroke="hsl(var(--volt))" strokeWidth="1.5" />
        <path d="M14 17 26 37 38 17" transform="translate(0 0)" fill="none" stroke="hsl(var(--volt))" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="14" cy="17" r="3" fill="hsl(var(--volt))" /><circle cx="38" cy="17" r="3" fill="hsl(var(--volt))" /><circle cx="26" cy="37" r="3" fill="hsl(var(--volt))" />
      </g>
      <text x={cx} y={cy + 48} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px] tracking-[0.18em]">{t('volt.flow.hub')}</text>
      {placed.map((n, i) => {
        const col = MARKER_COLORS[n.status];
        const offline = n.status === 'OFFLINE';
        return (
          <g key={n.id} transform={`translate(${n.x} ${n.y})`}><g style={intro ? { animation: `vgFadeUp 500ms ${i * 70}ms both` } : undefined}>
            {level(n) > 0.01 && !offline && <circle r="14" fill="none" stroke={col} strokeWidth="1" style={{ animation: 'vgPulse 2s ease-out infinite', transformBox: 'fill-box', transformOrigin: 'center' }} />}
            <path d="M0 -10 8.7 -5 8.7 5 0 10 -8.7 5 -8.7 -5Z" fill={offline ? 'hsl(var(--card))' : col} fillOpacity={offline ? 1 : 0.18} stroke={col} strokeWidth="1.6" strokeDasharray={offline ? '2 2' : undefined} />
            <circle r="2.6" fill={col} />
            {showLabels && <text y="24" textAnchor="middle" className="fill-muted-foreground font-mono text-[9.5px]">{n.label}</text>}
            {showLabels && n.kw != null && n.kw > 0.2 && <text y="35" textAnchor="middle" className="fill-foreground font-mono text-[9.5px]">{n.kw.toFixed(1)} kW</text>}
          </g></g>
        );
      })}
    </svg>
  );
}
