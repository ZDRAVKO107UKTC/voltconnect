import { describe, expect, it } from 'vitest';
import { duration, estimateRemainingMinutes, navigationUrl } from '../format';
import { buildUrl } from '../api';
import { PASSWORD_RE } from '@/pages/auth/schemas';

describe('estimateRemainingMinutes', () => {
  it('returns null when SoC is not reported (no fake estimate)', () => {
    expect(estimateRemainingMinutes(null, 80, 58, 50)).toBeNull();
  });
  it('returns null without battery capacity or measured power', () => {
    expect(estimateRemainingMinutes(40, 80, null, 50)).toBeNull();
    expect(estimateRemainingMinutes(40, 80, 58, null)).toBeNull();
    expect(estimateRemainingMinutes(40, 80, 58, 0.2)).toBeNull();
  });
  it('computes minutes from real data', () => {
    // 40% of 60 kWh = 24 kWh at 48 kW = 30 min
    expect(estimateRemainingMinutes(40, 80, 60, 48)).toBe(30);
  });
  it('returns null when target already reached', () => {
    expect(estimateRemainingMinutes(85, 80, 60, 48)).toBeNull();
  });
});

describe('duration', () => {
  it('formats seconds', () => {
    expect(duration(59)).toBe('0:59');
    expect(duration(3725)).toBe('1:02:05');
  });
});

describe('buildUrl', () => {
  it('drops empty params and encodes values', () => {
    expect(buildUrl('/stations', { q: 'София 1', city: '', lat: undefined, onlyAvailable: false })).toBe('/api/v1/stations?q=%D0%A1%D0%BE%D1%84%D0%B8%D1%8F+1&onlyAvailable=false');
  });
});

describe('navigationUrl', () => {
  it('points to OpenStreetMap directions', () => {
    expect(navigationUrl(42.1, 23.2)).toContain('openstreetmap.org/directions');
  });
});

describe('PASSWORD_RE (mirrors backend rule)', () => {
  it.each([['Demo1234!', true], ['short1', false], ['onlyletters', false], ['12345678', false], ['Парола123', true]])('%s -> %s', (pw, ok) => {
    expect(PASSWORD_RE.test(pw)).toBe(ok);
  });
});
