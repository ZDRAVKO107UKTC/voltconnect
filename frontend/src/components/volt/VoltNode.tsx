import { useTranslation } from 'react-i18next';
import { MARKER_COLORS } from '@/lib/format';
import type { MarkerStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Status glyphs on a 24-unit grid – the node never relies on colour alone. */
const GLYPH: Record<MarkerStatus, string> = {
  AVAILABLE: 'M7 12.5l3.2 3.2L17 9',
  LIMITED: 'M8 12h8',
  OCCUPIED: 'M13 5.5 8.5 13h3.5l-1 5.5 4.5-7.5H12z',
  FAULTED: 'M12 7.5v5M12 16v.2',
  OFFLINE: 'M8.5 8.5l7 7M15.5 8.5l-7 7',
};

const HEX = 'M12 1.8 21 7v10l-9 5.2L3 17V7z';

/**
 * VoltNode as an SVG string (used by Leaflet divIcons and the React component).
 * Hexagon = station; outline/fill encode status, the pip count around it shows free/total connectors,
 * charging nodes carry an animated energy ring, offline nodes are desaturated with a dashed outline.
 */
export function voltNodeSvg(status: MarkerStatus, available: number, total: number, selected = false) {
  const col = MARKER_COLORS[status];
  const offline = status === 'OFFLINE';
  const charging = status === 'OCCUPIED' || status === 'LIMITED';
  const filled = status === 'AVAILABLE' || status === 'FAULTED';
  const pips = Math.min(total, 8);
  const freePips = Math.min(available, pips);
  const pipSvg = Array.from({ length: pips }).map((_, i) => {
    const a = (-90 + (i - (pips - 1) / 2) * 22) * (Math.PI / 180);
    const x = 12 + Math.cos(a) * 14.6, y = 12 + Math.sin(a) * 14.6;
    return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.35" fill="${i < freePips ? col : 'hsl(var(--subtle-foreground))'}" opacity="${i < freePips ? 1 : 0.45}"/>`;
  }).join('');
  return `<svg viewBox="-4 -4 32 32" class="vg-node${selected ? ' is-selected' : ''}${offline ? ' is-offline' : ''}" aria-hidden="true">
    ${charging ? `<path d="${HEX}" fill="none" stroke="${col}" stroke-width="1.2" class="vg-node-pulse"/>` : ''}
    <path d="${HEX}" fill="${filled ? col : 'hsl(var(--card))'}" stroke="${col}" stroke-width="${selected ? 2.6 : 2}" ${offline ? 'stroke-dasharray="2.4 2"' : ''} stroke-linejoin="round"/>
    <path d="${GLYPH[status]}" fill="none" stroke="${filled ? 'hsl(var(--background))' : col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    ${pipSvg}
  </svg>`;
}

export function VoltNode({ status, available, total, selected, size = 40, label, className }: {
  status: MarkerStatus; available: number; total: number; selected?: boolean; size?: number; label?: boolean; className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span style={{ width: size, height: size }} className="inline-block shrink-0" dangerouslySetInnerHTML={{ __html: voltNodeSvg(status, available, total, selected) }} />
      {label ? <span className="text-sm">{t(`marker.${status}`)} · <span className="num">{available}/{total}</span></span> : <span className="sr-only">{t(`marker.${status}`)}, {available}/{total}</span>}
    </span>
  );
}
