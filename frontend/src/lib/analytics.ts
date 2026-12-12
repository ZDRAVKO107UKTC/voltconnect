import type { AFilter } from '@/components/admin/AnalyticsFilters';

export interface Overview {
  totalStations: number; activeStations: number; onlineStations: number; faultedStations: number; connectorsAvailable: number;
  connectorsOccupied: number; connectorsFaulted: number; activeSessions: number; energyKwhPeriod: number; revenuePeriod: number;
  sessionsPeriod: number; revenueToday: number; revenueMonth: number; avgDurationMinutes: number; networkLoadPercent: number;
  registeredUsers: number; openTickets: number;
}
export interface TimePoint { period: string; revenue: number; sessions: number; energyKwh: number }
export interface HourPoint { hour: number; sessions: number; energyKwh: number }
export interface StationStat { stationId: number; name: string; city: string; sessions: number; energyKwh: number; revenue: number; utilizationPercent: number }
export interface TypeStat { connectorType: string; sessions: number; energyKwh: number }
export interface FaultPoint { period: string; faults: number }
export interface EfficiencyPoint { period: string; utilizationPercent: number; avgEnergyPerSession: number; avgRevenuePerSession: number }

export const toQuery = (f: AFilter) => ({ from: f.from, to: f.to, city: f.city, operatorId: f.operatorId, stationId: f.stationId });
