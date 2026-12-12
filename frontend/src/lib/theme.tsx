import { useSyncExternalStore } from 'react';

type Theme = 'dark' | 'light';

// One shared store so every toggle, the map tiles and charts switch together. Dark is the default.
let current: Theme = (typeof localStorage !== 'undefined' && (localStorage.getItem('vc-theme') as Theme)) || 'dark';
const subs = new Set<() => void>();

function apply(t: Theme) {
  current = t;
  document.documentElement.classList.toggle('dark', t === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#080D14' : '#F4F6F2');
  localStorage.setItem('vc-theme', t);
  subs.forEach((f) => f());
}
if (typeof document !== 'undefined') document.documentElement.classList.toggle('dark', current === 'dark');

export function useTheme() {
  const theme = useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => current, () => current);
  return { theme, toggle: () => apply(current === 'dark' ? 'light' : 'dark'), set: apply };
}
