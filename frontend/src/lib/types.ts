export type Role = 'CUSTOMER' | 'OPERATOR' | 'TECHNICIAN' | 'ADMIN';
export type ConnectorStatus = 'AVAILABLE' | 'PREPARING' | 'CHARGING' | 'RESERVED' | 'SUSPENDED' | 'FINISHING' | 'FAULTED' | 'UNAVAILABLE' | 'OFFLINE';
export type MarkerStatus = 'AVAILABLE' | 'LIMITED' | 'OCCUPIED' | 'FAULTED' | 'OFFLINE';
export type CommStatus = 'ONLINE' | 'OFFLINE' | 'NEVER_CONNECTED';
export type OperationalStatus = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE';

export interface Page<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number }

export interface User {
  id: number; email: string; firstName: string; lastName: string; phone: string | null; locale: 'bg' | 'en';
  roles: Role[]; operatorId: number | null; idTag: string; enabled: boolean; demo: boolean; createdAt: string;
}
export interface AuthResponse { accessToken: string; expiresIn: number; user: User }

export interface Tariff {
  id: number; name: string; currency: string; pricePerKwh: number; pricePerMinute: number; startFee: number;
  idleFeePerMinute: number; idleGraceMinutes: number; nightPricePerKwh: number | null; nightStart: string | null;
  nightEnd: string | null; active: boolean;
}

export interface Connector {
  id: number; connectorNumber: number; typeCode: string; typeName: string; currentType: 'AC' | 'DC'; maxPowerKw: number;
  status: ConnectorStatus; errorCode: string | null; statusUpdatedAt: string;
}

export interface StationSummary {
  id: number; code: string; name: string; city: string; address: string; latitude: number; longitude: number; maxPowerKw: number;
  openingHours: string; commStatus: CommStatus; operationalStatus: OperationalStatus; markerStatus: MarkerStatus;
  pricePerKwh: number | null; currency: string; connectorsTotal: number; connectorsAvailable: number; connectorTypes: string[];
  operatorName: string | null; demo: boolean; distanceKm: number | null;
}

export interface StationDetail extends Omit<StationSummary, 'pricePerKwh' | 'connectorsTotal' | 'connectorsAvailable' | 'connectorTypes' | 'distanceKm' | 'operatorName'> {
  manufacturer: string | null; model: string | null; serialNumber: string | null; ocppId: string | null; firmwareVersion: string | null;
  country: string; operatorId: number | null; operatorName: string | null; tariff: Tariff | null; imageUrl: string | null;
  description: string | null; lastHeartbeatAt: string | null; supportedFeatures: string[]; isPublic: boolean;
  connectors: Connector[]; favorite: boolean; canManage: boolean;
}

export interface Vehicle { id: number; make: string; model: string; licensePlate: string | null; batteryCapacityKwh: number | null; connectorTypeCode: string | null }

export type ReservationStatus = 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
export interface Reservation {
  id: number; userId: number; stationId: number; stationName: string; stationAddress: string; city: string; connectorId: number;
  connectorNumber: number; connectorType: string; startTime: string; endTime: string; status: ReservationStatus; createdAt: string;
}
export interface BookedSlot { connectorId: number; connectorNumber: number; startTime: string; endTime: string; mine: boolean }

export type SessionStatus = 'ACTIVE' | 'COMPLETED' | 'FAILED';
export interface ChargingSession {
  id: number; transactionId: number; status: SessionStatus; stationId: number; stationName: string; city: string; connectorId: number;
  connectorNumber: number; connectorType: string; startTime: string; endTime: string | null; durationSeconds: number; energyKwh: number;
  currentPowerKw: number | null; voltageV: number | null; currentA: number | null; socPercent: number | null; estimatedCost: number | null;
  totalCost: number | null; discountAmount: number; currency: string; tariffName: string | null; pricePerKwh: number | null;
  stopReason: string | null; startSource: string; userId: number; vehicleId: number | null; simulated: boolean;
}
export interface Reading { readAt: string; energyWh: number | null; powerKw: number | null; voltageV: number | null; currentA: number | null; socPercent: number | null }
export interface SessionDetail { session: ChargingSession; readings: Reading[] }

export interface Payment {
  id: number; sessionId: number; amount: number; currency: string; status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
  provider: string; invoiceNumber: string | null; createdAt: string; stationName: string | null; energyKwh: number | null;
}
export interface Notification { id: number; type: string; title: string; message: string; link: string | null; read: boolean; createdAt: string }

export type TicketStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export interface Ticket {
  id: number; stationId: number; stationName: string; stationCity: string; connectorId: number | null; connectorNumber: number | null;
  title: string; description: string; errorCode: string | null; priority: TicketPriority; status: TicketStatus; assignedTo: number | null;
  assignedToName: string | null; autoGenerated: boolean; createdAt: string; updatedAt: string; resolvedAt: string | null;
}
export interface TicketLog { id: number; authorId: number | null; authorName: string; note: string; statusFrom: string | null; statusTo: string | null; createdAt: string }

export interface Operator { id: number; name: string; companyNumber: string | null; email: string | null; phone: string | null }
export interface StationEvent { id: number; connectorId: number | null; eventType: string; details: string | null; createdAt: string }
export interface OcppMessage { id: number; direction: 'IN' | 'OUT'; messageType: string; uniqueId: string; action: string | null; payload: string; createdAt: string }
export interface OcppCommand { id: number; uniqueId: string; action: string; request: string; response: string | null; status: string; createdAt: string; respondedAt: string | null }
export interface AuditLog { id: number; userId: number | null; userEmail: string | null; action: string; entityType: string | null; entityId: string | null; details: string | null; ipAddress: string | null; createdAt: string }
export interface Setting { key: string; value: string; description: string | null; updatedAt: string }
