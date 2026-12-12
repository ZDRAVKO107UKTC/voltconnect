import type { MarkerStatus } from '@/lib/types';

/** Per-status glyph (24×24 stroke paths) so map status is never conveyed by colour alone. */
export const MARKER_GLYPH: Record<MarkerStatus, string> = {
  AVAILABLE: 'M5 12.5l4.5 4.5L19 7.5',
  LIMITED: 'M6 12h12',
  OCCUPIED: 'M13 3 6 13.5h5.5L11 21l7-10.5h-5.5z',
  FAULTED: 'M12 5.5v8M12 18.2v.3',
  OFFLINE: 'M7 7l10 10M17 7 7 17',
};

export function glyphSvg(status: MarkerStatus) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${MARKER_GLYPH[status]}"/></svg>`;
}
