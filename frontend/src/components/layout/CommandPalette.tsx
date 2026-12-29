import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as D from '@radix-ui/react-dialog';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Activity, CalendarClock, CornerDownLeft, Languages, MapPin, Moon, Search, User as UserIcon, Wrench } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { useDebounced } from '@/lib/useDebounced';
import { cn } from '@/lib/utils';
import type { ChargingSession, Page, Reservation, StationSummary, Ticket, User } from '@/lib/types';
import { NAV } from './nav';

interface Item { id: string; group: string; label: string; hint?: string; icon: ReactNode; run: () => void }

const match = (q: string, ...fields: (string | null | undefined)[]) => !q || fields.some((f) => f?.toLowerCase().includes(q));

/**
 * Global search & command palette (Ctrl+K / ⌘K). Sources are loaded only while open and only those the
 * current role may read; the backend authorises every request regardless.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const { user, hasRole } = useAuth();
  const { toggle } = useTheme();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  // Local sources filter on the live query (so Enter always acts on what is shown); only the user lookup hits the server and is debounced.
  const lq = q.trim().toLowerCase();
  const dq = useDebounced(lq, 120);
  const staff = hasRole('ADMIN', 'OPERATOR', 'TECHNICIAN');
  const admin = hasRole('ADMIN');

  const stations = useQuery({ queryKey: ['stations', 'palette'], queryFn: () => api<StationSummary[]>('/stations/map'), enabled: open, staleTime: 30_000 });
  const sessions = useQuery({ queryKey: ['sessions', 'palette'], queryFn: () => api<Page<ChargingSession>>('/sessions/all', { query: { status: 'ACTIVE', size: 50 } }), enabled: open && staff });
  const tickets = useQuery({ queryKey: ['tickets', 'palette'], queryFn: () => api<Ticket[]>('/maintenance/tickets'), enabled: open && staff });
  const users = useQuery({ queryKey: ['users', 'palette', dq], queryFn: () => api<Page<User>>('/users', { query: { q: dq, size: 6 } }), enabled: open && admin && dq.length >= 2 });
  const reservations = useQuery({ queryKey: ['reservations', 'palette'], queryFn: () => api<Page<Reservation>>('/reservations', { query: { size: 20 } }), enabled: open && !!user });

  const go = (to: string) => () => { onOpenChange(false); navigate(to); };

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const seen = new Set<string>();
    NAV.forEach((g) => g.items.forEach((i) => {
      if ((i.auth && !user) || (i.roles && !hasRole(...i.roles)) || seen.has(i.to)) return;
      seen.add(i.to);
      const label = t(i.label);
      if (match(lq, label, t(g.label))) out.push({ id: `p${i.to}`, group: t('volt.palette.pages'), label, hint: t(g.label), icon: <i.icon />, run: go(i.to) });
    }));
    (stations.data ?? []).filter((s) => lq && match(lq, s.name, s.city, s.code, s.address)).slice(0, 6).forEach((s) =>
      out.push({ id: `s${s.id}`, group: t('volt.palette.stations'), label: s.name, hint: `${s.code} · ${s.city} · ${s.connectorsAvailable}/${s.connectorsTotal}`, icon: <MapPin />, run: go(`/stations/${s.id}`) }));
    (sessions.data?.content ?? []).filter((s) => match(lq, s.stationName, s.city, String(s.transactionId))).slice(0, 5).forEach((s) =>
      out.push({ id: `x${s.id}`, group: t('volt.palette.sessions'), label: s.stationName, hint: `#${s.transactionId} · ${s.currentPowerKw ?? 0} kW`, icon: <Activity />, run: go(`/charging/${s.id}`) }));
    (tickets.data ?? []).filter((x) => x.status !== 'RESOLVED' && lq && match(lq, x.title, x.stationName, x.errorCode)).slice(0, 5).forEach((x) =>
      out.push({ id: `t${x.id}`, group: t('volt.palette.tickets'), label: x.title, hint: `${x.stationName} · ${t(`maintenance.priorities.${x.priority}`)}`, icon: <Wrench />, run: go('/maintenance') }));
    (users.data?.content ?? []).forEach((u) =>
      out.push({ id: `u${u.id}`, group: t('volt.palette.users'), label: `${u.firstName} ${u.lastName}`, hint: u.email, icon: <UserIcon />, run: go('/admin/users') }));
    (reservations.data?.content ?? []).filter((r) => (r.status === 'CONFIRMED' || r.status === 'ACTIVE') && match(lq, r.stationName, r.city)).slice(0, 4).forEach((r) =>
      out.push({ id: `r${r.id}`, group: t('volt.palette.reservations'), label: r.stationName, hint: new Date(r.startTime).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'bg-BG', { dateStyle: 'short', timeStyle: 'short' }), icon: <CalendarClock />, run: go('/reservations') }));
    const actions: Item[] = [
      { id: 'a-theme', group: t('volt.palette.actions'), label: t('volt.palette.toggleTheme'), icon: <Moon />, run: () => { toggle(); onOpenChange(false); } },
      { id: 'a-lang', group: t('volt.palette.actions'), label: t('volt.palette.toggleLang'), icon: <Languages />, run: () => { void i18n.changeLanguage(i18n.language === 'bg' ? 'en' : 'bg'); onOpenChange(false); } },
    ];
    out.push(...actions.filter((a) => match(lq, a.label)));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lq, stations.data, sessions.data, tickets.data, users.data, reservations.data, user, i18n.language]);

  useEffect(() => { setActive(0); }, [lq]);
  useEffect(() => { if (!open) setQ(''); }, [open]);
  useEffect(() => { listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); items[active]?.run(); }
  };

  let lastGroup = '';
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-1200 bg-black/65 data-[state=open]:animate-fade-in" />
        <D.Content className="fixed left-1/2 top-[12vh] z-1201 w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-card shadow-pop data-[state=open]:animate-fade-in" aria-describedby="vg-palette-hint">
          <D.Title className="sr-only">{t('volt.palette.open')}</D.Title>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder={t('volt.palette.placeholder')}
              className="h-14 flex-1 bg-transparent text-[15px] outline-hidden placeholder:text-muted-foreground" role="combobox" aria-expanded="true"
              aria-controls="vg-palette-list" aria-activedescendant={items[active] ? `vgp-${items[active].id}` : undefined} aria-label={t('volt.palette.placeholder')} />
            <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">ESC</kbd>
          </div>
          <ul ref={listRef} id="vg-palette-list" role="listbox" className="scroll-thin max-h-[min(60vh,26rem)] overflow-y-auto p-2">
            {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">{t('volt.palette.empty')}</li>}
            {items.map((it, idx) => {
              const header = it.group !== lastGroup ? it.group : null;
              lastGroup = it.group;
              return (
                <li key={it.id} role="presentation">
                  {header && <p className="eyebrow px-3 pb-1.5 pt-3" role="presentation">{header}</p>}
                  <div id={`vgp-${it.id}`} role="option" aria-selected={idx === active} data-idx={idx} onMouseMove={() => setActive(idx)} onClick={it.run}
                    className={cn('flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0',
                      idx === active ? 'bg-interactive text-foreground' : 'text-foreground/85')}>
                    <span className={idx === active ? 'text-primary' : 'text-muted-foreground'} aria-hidden>{it.icon}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{it.label}</span>
                    {it.hint && <span className="hidden max-w-[45%] truncate font-mono text-[11px] text-muted-foreground sm:block">{it.hint}</span>}
                    {idx === active && <CornerDownLeft className="text-muted-foreground" aria-hidden />}
                  </div>
                </li>
              );
            })}
          </ul>
          <p id="vg-palette-hint" className="border-t border-border px-4 py-2 font-mono text-[10.5px] text-muted-foreground">{t('volt.palette.hint')}</p>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Registers Ctrl+K / ⌘K. */
export function usePaletteHotkey(setOpen: (fn: (o: boolean) => boolean) => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [setOpen]);
}
