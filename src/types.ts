import type { VehicleType } from './lib/control-points.ts';
import type { ItemStatus, ReportOutcome } from './lib/inspection.ts';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  licenseNumber: string;
  depot: string;
  roles: string[];
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Vehicle {
  id: number;
  name: string;
  plate: string;
  vehicleType: VehicleType;
  brand: string;
  year: number | null;
  lastOdometer: number | null;
  active: boolean;
  createdBy: string | null;
  createdAt: string;
}

export interface ReportSummary {
  id: number;
  vehicleId: number;
  vehicleNameSnapshot: string;
  vehiclePlateSnapshot: string;
  vehicleTypeSnapshot: string;
  createdBy: string;
  driverNameSnapshot: string;
  odometer: number | null;
  coupledPlate: string;
  generalNotes: string;
  outcome: ReportOutcome;
  okCount: number;
  minorCount: number;
  criticalCount: number;
  naCount: number;
  totalPoints: number;
  photoCount?: number;
  createdAt: string;
}

export interface ReportPhoto {
  id: number;
  reportId: number;
  itemId: number;
  pointKey: string;
  mimeType: string;
  dataBase64: string;
  caption: string;
  createdAt: string;
}

export interface ReportItemDetail {
  id: number;
  reportId: number;
  pointKey: string;
  category: string;
  label: string;
  status: ItemStatus;
  note: string;
  sortOrder: number;
  photos: ReportPhoto[];
}

export interface ReportDetail extends ReportSummary {
  items: ReportItemDetail[];
}

export interface DashboardData {
  stats: {
    total: number;
    conforme: number;
    anomalies: number;
    minor: number;
    critical: number;
    todayCount: number;
    complianceRate: number;
    recentReports: ReportSummary[];
  };
  vehicles: Vehicle[];
}
