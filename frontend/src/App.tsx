import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import PublicLayout from '@/components/layout/PublicLayout';
import { RequireAuth } from '@/components/layout/RequireAuth';
import { LoadingRows } from '@/components/ui/feedback';
import type { Role } from '@/lib/types';

const p = <T extends { default: React.ComponentType }>(f: () => Promise<T>) => lazy(f);

const Landing = p(() => import('@/pages/public/Landing'));
const About = p(() => import('@/pages/public/About'));
const Contact = p(() => import('@/pages/public/Contact'));
const Privacy = p(() => import('@/pages/public/Privacy'));
const NotFound = p(() => import('@/pages/public/NotFound'));
const Login = p(() => import('@/pages/auth/Login'));
const Register = p(() => import('@/pages/auth/Register'));
const ForgotPassword = p(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword = p(() => import('@/pages/auth/ResetPassword'));
const MapPage = p(() => import('@/pages/customer/MapPage'));
const StationDetails = p(() => import('@/pages/customer/StationDetails'));
const ReservationPage = p(() => import('@/pages/customer/ReservationPage'));
const MyReservations = p(() => import('@/pages/customer/MyReservations'));
const Cockpit = p(() => import('@/pages/customer/Cockpit'));
const ActiveCharging = p(() => import('@/pages/customer/ActiveCharging'));
const ChargingHistory = p(() => import('@/pages/customer/ChargingHistory'));
const PaymentHistory = p(() => import('@/pages/customer/PaymentHistory'));
const Vehicles = p(() => import('@/pages/customer/Vehicles'));
const Favorites = p(() => import('@/pages/customer/Favorites'));
const Profile = p(() => import('@/pages/customer/Profile'));
const Notifications = p(() => import('@/pages/customer/Notifications'));
const Dashboard = p(() => import('@/pages/admin/Dashboard'));
const StationsAdmin = p(() => import('@/pages/admin/StationsAdmin'));
const ConnectorsAdmin = p(() => import('@/pages/admin/ConnectorsAdmin'));
const SessionsAdmin = p(() => import('@/pages/admin/SessionsAdmin'));
const UsersAdmin = p(() => import('@/pages/admin/UsersAdmin'));
const TariffsAdmin = p(() => import('@/pages/admin/TariffsAdmin'));
const Analytics = p(() => import('@/pages/admin/Analytics'));
const Reports = p(() => import('@/pages/admin/Reports'));
const SystemLogs = p(() => import('@/pages/admin/SystemLogs'));
const Simulation = p(() => import('@/pages/admin/Simulation'));
const SystemSettings = p(() => import('@/pages/admin/SystemSettings'));
const OcppMonitor = p(() => import('@/pages/admin/OcppMonitor'));
const ReservationsAdmin = p(() => import('@/pages/admin/ReservationsAdmin'));
const DesignSystem = import.meta.env.DEV ? p(() => import('@/pages/dev/DesignSystem')) : null;
const Maintenance = p(() => import('@/pages/staff/Maintenance'));

const STAFF: Role[] = ['ADMIN', 'OPERATOR', 'TECHNICIAN'];
const MANAGERS: Role[] = ['ADMIN', 'OPERATOR'];

export default function App() {
  return (
    <Suspense fallback={<div className="p-6"><LoadingRows /></div>}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Route>
        <Route element={<AppLayout />}>
          <Route path="/map" element={<MapPage />} />
          <Route path="/stations/:id" element={<StationDetails />} />
          <Route element={<RequireAuth />}>
            <Route path="/stations/:id/reserve" element={<ReservationPage />} />
            <Route path="/dashboard" element={<Cockpit />} />
            <Route path="/reservations" element={<MyReservations />} />
            <Route path="/charging" element={<ActiveCharging />} />
            <Route path="/charging/:id" element={<ActiveCharging />} />
            <Route path="/history" element={<ChargingHistory />} />
            <Route path="/payments" element={<PaymentHistory />} />
            <Route path="/vehicles" element={<Vehicles />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/notifications" element={<Notifications />} />
          </Route>
          <Route element={<RequireAuth roles={STAFF} />}>
            <Route path="/maintenance" element={<Maintenance />} />
            <Route path="/admin/stations" element={<StationsAdmin />} />
            <Route path="/admin/connectors" element={<ConnectorsAdmin />} />
            <Route path="/admin/sessions" element={<SessionsAdmin />} />
          </Route>
          <Route element={<RequireAuth roles={MANAGERS} />}>
            <Route path="/admin" element={<Dashboard />} />
            <Route path="/admin/analytics" element={<Analytics />} />
            <Route path="/admin/reservations" element={<ReservationsAdmin />} />
          </Route>
          <Route element={<RequireAuth roles={['ADMIN']} />}>
            <Route path="/admin/users" element={<UsersAdmin />} />
            <Route path="/admin/tariffs" element={<TariffsAdmin />} />
            <Route path="/admin/reports" element={<Reports />} />
            <Route path="/admin/logs" element={<SystemLogs />} />
            <Route path="/admin/ocpp" element={<OcppMonitor />} />
            <Route path="/admin/simulation" element={<Simulation />} />
            <Route path="/admin/settings" element={<SystemSettings />} />
          </Route>
          {DesignSystem && <Route path="/design-system" element={<DesignSystem />} />}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
