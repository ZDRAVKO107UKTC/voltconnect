import i18n from '@/i18n';
import type { MarkerStatus } from './types';

const locale = () => (i18n.language === 'en' ? 'en-GB' : 'bg-BG');

export function money(v: number | null | undefined, currency = 'EUR') {
  if (v === null || v === undefined) return '—';
  return new Intl.NumberFormat(locale(), { style: 'currency', currency, minimumFractionDigits: 2 }).format(v);
}

export function num(v: number | null | undefined, digits = 1) {
  if (v === null || v === undefined) return '—';
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v);
}

export function dateTime(v: string | null | undefined) {
  if (!v) return '—';
  return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Sofia' }).format(new Date(v));
}

export function date(v: string | null | undefined) {
  if (!v) return '—';
  return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeZone: 'Europe/Sofia' }).format(new Date(v));
}

export function time(v: string | null | undefined) {
  if (!v) return '—';
  return new Intl.DateTimeFormat(locale(), { timeStyle: 'short', timeZone: 'Europe/Sofia' }).format(new Date(v));
}

export function duration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** Status colours resolve to theme tokens, so markers follow the dark/light VoltGrid palette. */
export const MARKER_COLORS: Record<MarkerStatus, string> = {
  AVAILABLE: 'hsl(var(--volt))',
  LIMITED: 'hsl(var(--warning))',
  OCCUPIED: 'hsl(var(--accent))',
  FAULTED: 'hsl(var(--danger))',
  OFFLINE: 'hsl(var(--subtle-foreground))',
};

/**
 * Remaining time to reach the target state of charge, only when real data exists:
 * needs a reported SoC, the battery capacity and a positive measured power. Returns minutes or null.
 */
export function estimateRemainingMinutes(soc: number | null, targetSoc: number, capacityKwh: number | null, powerKw: number | null) {
  if (soc === null || !capacityKwh || !powerKw || powerKw <= 0.5 || soc >= targetSoc) return null;
  const kwhNeeded = ((targetSoc - soc) / 100) * capacityKwh;
  return Math.round((kwhNeeded / powerKw) * 60);
}

/** Today's date (Europe/Sofia) as YYYY-MM-DD. */
export function todayIso() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sofia' }).format(new Date());
}

export function navigationUrl(lat: number, lng: number) {
  return `https://www.openstreetmap.org/directions?route=%3B${lat}%2C${lng}#map=15/${lat}/${lng}`;
}
