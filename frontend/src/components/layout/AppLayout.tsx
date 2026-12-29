import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import * as DM from '@radix-ui/react-dropdown-menu';
import { useQuery } from '@tanstack/react-query';
import { ChevronsLeft, ChevronsRight, FlaskConical, LogIn, LogOut, Menu, MoreHorizontal, Search, User as UserIcon, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/auth';
import { useLinkState, useRealtime } from '@/lib/realtime';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose } from '@/components/ui/dialog';
import { VoltMark } from '@/components/brand/VoltMark';
import { Logo } from './Logo';
import { LanguageSwitch, NotificationBell, ThemeToggle } from './Controls';
import { CommandPalette, usePaletteHotkey } from './CommandPalette';
import { NAV, type NavItem } from './nav';
import type { User } from '@/lib/types';

function initials(u: User) {
  return `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase() || u.email[0].toUpperCase();
}

function useVisibleNav() {
  const { user, hasRole } = useAuth();
  const staff = hasRole('ADMIN', 'OPERATOR', 'TECHNICIAN');
  const ok = (i: NavItem) => (!i.auth || !!user) && (!i.roles || hasRole(...i.roles));
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter(ok) })).filter((g) => g.items.length);
  // Staff see the network groups first; the driver group follows (staff are also drivers).
  return staff ? groups : groups.filter((g) => !g.staff);
}

/** Small per-item counters (unread notifications, open incidents). */
function useCounters() {
  const { user, hasRole } = useAuth();
  const unread = useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => api<{ count: number }>('/notifications/unread-count'), enabled: !!user, refetchInterval: 60_000 });
  const open = useQuery({ queryKey: ['analytics', 'overview', 'nav'], queryFn: () => api<{ openTickets: number }>('/analytics/overview'), enabled: hasRole('ADMIN', 'OPERATOR'), refetchInterval: 60_000 });
  return { '/notifications': unread.data?.count ?? 0, '/maintenance': open.data?.openTickets ?? 0 } as Record<string, number>;
}

function LinkStatus({ collapsed }: { collapsed?: boolean }) {
  const { t } = useTranslation();
  const s = useLinkState();
  const ok = s === 'open';
  return (
    <span className={cn('flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-widest', ok ? 'text-success' : 'text-warning')} title={ok ? t('volt.connection.live') : t('volt.connection.reconnecting')}>
      <span className="relative flex h-2 w-2" aria-hidden>
        {ok && <span className="absolute inset-0 rounded-full bg-success" style={{ animation: 'vgPulse 1.8s ease-out infinite' }} />}
        <span className={cn('relative h-2 w-2 rounded-full', ok ? 'bg-success' : 'bg-warning')} />
      </span>
      <span className={collapsed ? 'sr-only' : ''}>{ok ? t('volt.connection.live') : t('volt.connection.reconnecting')}</span>
    </span>
  );
}

function Sidebar({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { t } = useTranslation();
  const groups = useVisibleNav();
  const counters = useCounters();
  return (
    <nav className={cn('flex flex-col gap-5 py-4', collapsed ? 'px-2' : 'px-3')} aria-label={t('nav.menu')}>
      {groups.map((group) => (
        <div key={group.id}>
          {collapsed ? <span className="mx-auto mb-2 block h-px w-6 bg-border" aria-hidden /> : <p className="eyebrow mb-1.5 px-2.5 text-[10px]">{t(group.label)}</p>}
          <ul className="space-y-px">
            {group.items.map((i) => {
              const count = counters[i.to] ?? 0;
              return (
                <li key={group.id + i.to}>
                  <NavLink to={i.to} end={i.to === '/admin'} onClick={onNavigate} title={collapsed ? t(i.label) : undefined}
                    className={({ isActive }) => cn(
                      'group relative flex min-h-[38px] items-center gap-3 rounded-md text-[13.5px] font-medium transition-colors duration-150',
                      collapsed ? 'justify-center px-0' : 'px-2.5',
                      isActive ? 'bg-interactive text-foreground' : 'text-muted-foreground hover:bg-interactive/60 hover:text-foreground',
                    )}>
                    {({ isActive }) => (<>
                      <span className={cn('absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-primary transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} aria-hidden />
                      <i.icon className={cn('h-[17px] w-[17px] shrink-0', isActive ? 'text-primary' : 'text-subtle group-hover:text-foreground')} aria-hidden />
                      <span className={cn('truncate', collapsed && 'sr-only')}>{t(i.label)}</span>
                      {count > 0 && (collapsed
                        ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-danger" aria-label={String(count)} />
                        : <span className="num ml-auto rounded-[4px] bg-danger/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-danger" aria-label={String(count)}>{count > 99 ? '99+' : count}</span>)}
                    </>)}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserCard({ user, collapsed }: { user: User; collapsed?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={cn('flex items-center gap-3 rounded-md p-2', collapsed && 'justify-center')}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 font-mono text-xs font-semibold text-primary" aria-hidden>{initials(user)}</span>
      <div className={cn('min-w-0 text-sm', collapsed && 'sr-only')}>
        <p className="truncate font-semibold">{user.firstName} {user.lastName}</p>
        <p className="truncate font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">{user.roles.map((r) => t(`role.${r}`)).join(' · ')}</p>
      </div>
    </div>
  );
}

function UserMenu({ user }: { user: User }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const item = 'flex min-h-[38px] cursor-pointer select-none items-center gap-2 rounded-md px-2.5 text-sm outline-hidden data-highlighted:bg-interactive';
  return (
    <DM.Root>
      <DM.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={`${t('nav.profile')}: ${user.firstName}`}>
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/40 bg-primary/10 font-mono text-xs font-semibold text-primary" aria-hidden>{initials(user)}</span>
        </Button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={8} className="z-1100 min-w-[240px] rounded-lg border border-border bg-card p-1.5 shadow-pop data-[state=open]:animate-fade-in">
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-semibold">{user.firstName} {user.lastName}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{user.email}</p>
          </div>
          <DM.Separator className="my-1 h-px bg-border" />
          <DM.Item className={item} onSelect={() => navigate('/profile')}><UserIcon className="h-4 w-4" aria-hidden />{t('nav.profile')}</DM.Item>
          <DM.Item className={cn(item, 'text-danger')} onSelect={async () => { await logout(); navigate('/'); }}><LogOut className="h-4 w-4" aria-hidden />{t('nav.logout')}</DM.Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

const SHORT: Record<string, string> = { '/admin': 'volt.short.command', '/map': 'volt.short.map', '/admin/stations': 'volt.short.stations', '/maintenance': 'volt.short.maintenance', '/admin/sessions': 'volt.short.sessions', '/dashboard': 'volt.short.cockpit', '/charging': 'volt.short.charging', '/reservations': 'volt.short.reservations' };

/** Mobile bottom bar: the four primary destinations for the role, plus "More" for the drawer. */
function BottomNav({ onMore }: { onMore: () => void }) {
  const { t } = useTranslation();
  const { user, hasRole } = useAuth();
  const all = NAV.flatMap((g) => g.items);
  // The same path can appear in several groups with different roles: take the first copy this user may open.
  const visible = all.filter((i) => (!i.auth || user) && (!i.roles || hasRole(...i.roles)));
  const pick = (paths: string[]) => paths.map((p) => visible.find((i) => i.to === p)).filter((i): i is NavItem => !!i);
  const items = hasRole('ADMIN', 'OPERATOR') ? pick(['/admin', '/map', '/admin/stations', '/maintenance'])
    : hasRole('TECHNICIAN') ? pick(['/maintenance', '/map', '/admin/stations', '/admin/sessions'])
      : pick(['/dashboard', '/map', '/charging', '/reservations']);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-600 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden" aria-label={t('volt.groups.driver')}>
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((i) => (
          <li key={i.to}>
            <NavLink to={i.to} end={i.to === '/admin'} className={({ isActive }) => cn('flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-semibold', isActive ? 'text-primary' : 'text-muted-foreground')}>
              {() => (<><i.icon className="h-5 w-5" aria-hidden /><span className="max-w-full truncate px-1">{t(SHORT[i.to] ?? i.label)}</span></>)}
            </NavLink>
          </li>
        ))}
        {!user && (
          <li>
            <NavLink to="/login" className={({ isActive }) => cn('flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-semibold', isActive ? 'text-primary' : 'text-muted-foreground')}>
              <LogIn className="h-5 w-5" aria-hidden /><span>{t('nav.login')}</span>
            </NavLink>
          </li>
        )}
        <li className="col-start-5">
          <button type="button" onClick={onMore} className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[10.5px] font-semibold text-muted-foreground">
            <MoreHorizontal className="h-5 w-5" aria-hidden />{t('volt.nav.more')}
          </button>
        </li>
      </ul>
    </nav>
  );
}

export default function AppLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('vc-sidebar') === 'collapsed');
  useRealtime(user?.id);
  usePaletteHotkey(useCallback((fn) => setPalette(fn), []));
  useEffect(() => { localStorage.setItem('vc-sidebar', collapsed ? 'collapsed' : 'open'); }, [collapsed]);
  const fullBleed = location.pathname === '/map';

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="skip-link">{t('common.skipToContent')}</a>
      <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 ease-out lg:flex', collapsed ? 'w-[68px]' : 'w-[248px]')}>
        <div className={cn('flex h-16 shrink-0 items-center', collapsed ? 'justify-center' : 'px-4')}>
          {collapsed ? <NavLink to="/" aria-label="VoltConnect" className="rounded-md"><VoltMark className="h-7 w-7" /></NavLink> : <Logo to="/" />}
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto"><Sidebar collapsed={collapsed} /></div>
        <div className="shrink-0 space-y-1 border-t border-border p-2">
          <div className={cn('flex items-center py-1.5', collapsed ? 'justify-center' : 'justify-between px-2')}>
            <LinkStatus collapsed={collapsed} />
            {!collapsed && <ThemeToggle />}
          </div>
          {user && <UserCard user={user} collapsed={collapsed} />}
          <button type="button" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? t('volt.nav.expand') : t('volt.nav.collapse')} aria-expanded={!collapsed}
            className={cn('flex h-9 w-full items-center gap-2 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-interactive hover:text-foreground', collapsed && 'justify-center px-0')}>
            {collapsed ? <ChevronsRight className="h-4 w-4" aria-hidden /> : <><ChevronsLeft className="h-4 w-4" aria-hidden />{t('volt.nav.collapse')}</>}
          </button>
        </div>
      </aside>

      <Sheet open={open} onOpenChange={setOpen} title={t('nav.menu')}>
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Logo />
          <SheetClose asChild><Button variant="ghost" size="icon" aria-label={t('common.close')}><X className="h-5 w-5" /></Button></SheetClose>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto"><Sidebar onNavigate={() => setOpen(false)} /></div>
        <div className="shrink-0 border-t border-border p-3"><div className="mb-2 px-2"><LinkStatus /></div>{user && <UserCard user={user} />}</div>
      </Sheet>

      <CommandPalette open={palette} onOpenChange={setPalette} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-500 border-b border-border bg-background/85 backdrop-blur-sm">
          <div className="flex h-16 items-center gap-2 px-4 md:px-6">
            <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" aria-label={t('nav.menu')} aria-expanded={open} onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></Button>
            <div className="lg:hidden"><Logo compact /></div>
            <button type="button" onClick={() => setPalette(true)} aria-label={t('volt.palette.open')} aria-keyshortcuts="Control+K Meta+K"
              className="flex h-10 w-10 shrink-0 items-center justify-center gap-2.5 rounded-lg border border-border bg-surface text-sm text-muted-foreground transition-colors hover:border-input sm:w-auto sm:min-w-0 sm:max-w-sm sm:flex-1 sm:justify-start sm:px-3">
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="hidden truncate sm:inline">{t('volt.palette.placeholder')}</span>
              <kbd className="ml-auto hidden shrink-0 rounded border border-border px-1.5 py-0.5 font-mono text-[10px] sm:block">Ctrl K</kbd>
            </button>
            <span className="hidden items-center gap-1.5 rounded-md border border-warning/30 bg-warning/[0.07] px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-warning xl:flex" title={t('common.demoNotice')}>
              <FlaskConical className="h-3.5 w-3.5" aria-hidden />{t('volt.simulated')}
            </span>
            <div className="ml-auto flex items-center gap-0.5">
              <LanguageSwitch />
              <span className="lg:hidden"><ThemeToggle /></span>
              {user ? (<><NotificationBell /><UserMenu user={user} /></>)
                : <Button size="sm" onClick={() => navigate('/login')}><LogIn className="h-4 w-4" /> <span className="hidden sm:inline">{t('nav.login')}</span></Button>}
            </div>
          </div>
          <p className="flex items-center justify-center gap-1.5 border-t border-warning/20 bg-warning/6 px-4 py-1 text-center text-[11px] font-medium text-warning xl:hidden">
            <FlaskConical className="h-3 w-3 shrink-0" aria-hidden />{t('common.demoNotice')}
          </p>
        </header>
        <main id="main" tabIndex={-1} className={cn('w-full flex-1 outline-hidden', fullBleed ? '' : 'mx-auto max-w-[1680px] p-4 pb-24 md:p-6 md:pb-24 lg:p-8 lg:pb-8')}><Outlet /></main>
      </div>
      <BottomNav onMore={() => setOpen(true)} />
    </div>
  );
}
