export type DeliveryStatus =
  | 'SCHEDULED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'ON_HOLD'
  | 'DELIVERED'
  | 'EXCEPTION';

export const STATUS_LABELS: Record<DeliveryStatus, string> = {
  SCHEDULED: 'Scheduled',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  ON_HOLD: 'On Hold',
  DELIVERED: 'Delivered',
  EXCEPTION: 'Exception',
};

export const STATUS_PILL_CLASSES: Record<DeliveryStatus, string> = {
  SCHEDULED: 'bg-slate-100 text-slate-700 border-slate-200',
  PICKED_UP: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_TRANSIT: 'bg-blue-50 text-blue-700 border-blue-200',
  OUT_FOR_DELIVERY: 'bg-amber-50 text-amber-800 border-amber-200',
  ON_HOLD: 'bg-red-50 text-red-700 border-red-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EXCEPTION: 'bg-red-50 text-red-700 border-red-200',
};

export type PackageType = 'DOCUMENT' | 'PARCEL' | 'FRAGILE' | 'PERISHABLE' | 'OTHER';

export const PACKAGE_TYPE_LABELS: Record<PackageType, string> = {
  DOCUMENT: 'Document',
  PARCEL: 'Parcel',
  FRAGILE: 'Fragile',
  PERISHABLE: 'Perishable',
  OTHER: 'Other',
};

export type ServiceType = 'STANDARD' | 'EXPRESS' | 'SAME_DAY';

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  STANDARD: 'Standard',
  EXPRESS: 'Express',
  SAME_DAY: 'Same Day',
};

export interface TrackingSender {
  name: string;
  phone: string | null;
  address: string;
}

export interface TrackingReceiver {
  name: string;
  phone: string | null;
  address: string;
  note: string | null;
}

export interface TrackingPackage {
  description: string;
  type: PackageType | null;
  quantity: number;
  weightKg: number | null;
  serviceType: ServiceType | null;
}

export interface TrackingEvent {
  status: DeliveryStatus;
  location: string | null;
  note: string | null;
  date: string;
}

export interface TrackingResult {
  trackingNumber: string;
  status: DeliveryStatus;
  currentLocation: string | null;
  eta: string | null;
  sender: TrackingSender;
  receiver: TrackingReceiver;
  package: TrackingPackage;
  timeline: TrackingEvent[];
}

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
}

// Envelope used by every API response ({ status, message?, data?, errors? }).
export interface ApiResponse<T = unknown> {
  status: boolean;
  message?: string;
  data?: T;
  errors?: { message?: string }[];
}
