import {
  Activity, BarChart3, Bell, CalendarClock, CalendarRange, Car, ClipboardList, Cpu, FileText, Gauge, Heart, History, Map, Plug,
  Radar, Receipt, ScrollText, Settings, SquareTerminal, Users, Wallet, Wrench, Zap, LayoutGrid,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Role } from '@/lib/types';

export interface NavItem { to: string; label: string; icon: LucideIcon; roles?: Role[]; auth?: boolean; mobile?: boolean }
export interface NavGroup { id: string; label: string; items: NavItem[]; staff?: boolean }

const STAFF: Role[] = ['ADMIN', 'OPERATOR', 'TECHNICIAN'];
const MANAGERS: Role[] = ['ADMIN', 'OPERATOR'];
const ADMIN: Role[] = ['ADMIN'];

/** Grouped navigation; every item is filtered by role in the shell (the backend still enforces access). */
export const NAV: NavGroup[] = [
  {
    id: 'overview', label: 'volt.groups.overview', staff: true,
    items: [
      { to: '/admin', label: 'volt.nav.commandCenter', icon: Radar, roles: MANAGERS },
      { to: '/map', label: 'volt.nav.networkMap', icon: Map, roles: STAFF },
    ],
  },
  {
    id: 'infrastructure', label: 'volt.groups.infrastructure', staff: true,
    items: [
      { to: '/admin/stations', label: 'nav.stations', icon: Gauge, roles: STAFF },
      { to: '/admin/connectors', label: 'stationsAdmin.connectorsTitle', icon: Plug, roles: STAFF },
      { to: '/maintenance', label: 'nav.maintenance', icon: Wrench, roles: STAFF },
    ],
  },
  {
    id: 'operations', label: 'volt.groups.operations', staff: true,
    items: [
      { to: '/admin/sessions', label: 'nav.sessions', icon: Activity, roles: STAFF },
      { to: '/admin/reservations', label: 'nav.reservations', icon: CalendarRange, roles: MANAGERS },
      { to: '/admin/ocpp', label: 'volt.nav.ocppMonitor', icon: SquareTerminal, roles: ADMIN },
    ],
  },
  {
    id: 'business', label: 'volt.groups.business', staff: true,
    items: [
      { to: '/admin/reports', label: 'volt.nav.revenue', icon: Receipt, roles: ADMIN },
      { to: '/admin/tariffs', label: 'nav.tariffs', icon: ClipboardList, roles: ADMIN },
      { to: '/admin/analytics', label: 'nav.analytics', icon: BarChart3, roles: MANAGERS },
    ],
  },
  {
    id: 'system', label: 'volt.groups.system', staff: true,
    items: [
      { to: '/admin/users', label: 'nav.users', icon: Users, roles: ADMIN },
      { to: '/admin/logs', label: 'nav.logs', icon: ScrollText, roles: ADMIN },
      { to: '/admin/settings', label: 'nav.settings', icon: Settings, roles: ADMIN },
      { to: '/admin/simulation', label: 'nav.simulation', icon: Cpu, roles: ADMIN },
    ],
  },
  {
    id: 'driver', label: 'volt.groups.driver',
    items: [
      { to: '/dashboard', label: 'volt.nav.cockpit', icon: LayoutGrid, auth: true, mobile: true },
      { to: '/map', label: 'nav.map', icon: Map, mobile: true },
      { to: '/charging', label: 'nav.active', icon: Zap, auth: true, mobile: true },
      { to: '/reservations', label: 'nav.reservations', icon: CalendarClock, auth: true, mobile: true },
      { to: '/history', label: 'nav.history', icon: History, auth: true },
      { to: '/payments', label: 'nav.payments', icon: Wallet, auth: true },
      { to: '/vehicles', label: 'nav.vehicles', icon: Car, auth: true },
      { to: '/favorites', label: 'nav.favorites', icon: Heart, auth: true },
      { to: '/notifications', label: 'nav.notifications', icon: Bell, auth: true },
    ],
  },
];

export const PUBLIC_LINKS = [
  { to: '/about', label: 'nav.about', icon: FileText },
  { to: '/contact', label: 'nav.contact', icon: FileText },
  { to: '/privacy', label: 'nav.privacy', icon: FileText },
];
