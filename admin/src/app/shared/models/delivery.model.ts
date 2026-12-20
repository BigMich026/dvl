export type DeliveryStatus =
  | 'SCHEDULED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'ON_HOLD'
  | 'DELIVERED'
  | 'EXCEPTION';

export const DELIVERY_STATUSES: DeliveryStatus[] = [
  'SCHEDULED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'ON_HOLD',
  'DELIVERED',
  'EXCEPTION',
];

export const STATUS_LABELS: Record<DeliveryStatus, string> = {
  SCHEDULED: 'Scheduled',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  ON_HOLD: 'On Hold',
  DELIVERED: 'Delivered',
  EXCEPTION: 'Exception',
};

export const STATUS_BADGE_CLASSES: Record<DeliveryStatus, string> = {
  SCHEDULED: 'bg-slate-100 text-slate-700 border-slate-200',
  PICKED_UP: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_TRANSIT: 'bg-blue-50 text-blue-700 border-blue-200',
  OUT_FOR_DELIVERY: 'bg-amber-50 text-amber-800 border-amber-200',
  ON_HOLD: 'bg-red-50 text-red-700 border-red-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EXCEPTION: 'bg-red-50 text-red-700 border-red-200',
};

export const STATUS_DOT_CLASSES: Record<DeliveryStatus, string> = {
  SCHEDULED: 'bg-slate-400',
  PICKED_UP: 'bg-indigo-500',
  IN_TRANSIT: 'bg-blue-500',
  OUT_FOR_DELIVERY: 'bg-amber-500',
  ON_HOLD: 'bg-red-500',
  DELIVERED: 'bg-emerald-500',
  EXCEPTION: 'bg-red-500',
};

export type PackageType = 'DOCUMENT' | 'PARCEL' | 'FRAGILE' | 'PERISHABLE' | 'OTHER';

export const PACKAGE_TYPES: PackageType[] = [
  'DOCUMENT',
  'PARCEL',
  'FRAGILE',
  'PERISHABLE',
  'OTHER',
];

export const PACKAGE_TYPE_LABELS: Record<PackageType, string> = {
  DOCUMENT: 'Document',
  PARCEL: 'Parcel',
  FRAGILE: 'Fragile',
  PERISHABLE: 'Perishable',
  OTHER: 'Other',
};

export type ServiceType = 'STANDARD' | 'EXPRESS' | 'SAME_DAY';

export const SERVICE_TYPES: ServiceType[] = ['STANDARD', 'EXPRESS', 'SAME_DAY'];

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  STANDARD: 'Standard',
  EXPRESS: 'Express',
  SAME_DAY: 'Same Day',
};

export interface Order {
  id: string;
  senderName: string;
  senderPhone: string | null;
  senderEmail: string | null;
  pickupAddress: string;
  pickupNote: string | null;
  receiverName: string;
  receiverPhone: string | null;
  receiverEmail: string | null;
  deliveryAddress: string;
  deliveryNote: string | null;
  packageDescription: string;
  packageType: PackageType | null;
  quantity: number;
  weightKg: number | null;
  declaredValue: number | null;
  packageNote: string | null;
  referenceNumber: string | null;
  serviceType: ServiceType | null;
  createdAt: string;
  updatedAt: string;
}

export interface Delivery {
  id: string;
  orderId: string;
  trackingNumber: string;
  status: DeliveryStatus;
  currentLocation: string | null;
  eta: string | null;
  createdAt: string;
  updatedAt: string;
  order?: Order;
}

export interface DeliveryEvent {
  id: string;
  deliveryId: string;
  status: DeliveryStatus;
  location: string | null;
  note: string | null;
  createdById: string | null;
  createdBy: { id: string; email: string } | null;
  createdAt: string;
}

export interface DeliveryDetail extends Delivery {
  order: Order;
  events: DeliveryEvent[];
}

export interface OrderDetailsPayload {
  senderName: string;
  senderPhone?: string;
  senderEmail?: string;
  pickupAddress: string;
  pickupNote?: string;
  receiverName: string;
  receiverPhone?: string;
  receiverEmail?: string;
  deliveryAddress: string;
  deliveryNote?: string;
  packageDescription: string;
  packageType?: PackageType;
  quantity?: number;
  weightKg?: number;
  declaredValue?: number;
  packageNote?: string;
  referenceNumber?: string;
  serviceType?: ServiceType;
}

export interface CreateOrderPayload extends OrderDetailsPayload {
  currentLocation?: string;
  eta?: string;
  initialStatus?: DeliveryStatus;
  initialEventAt?: string;
}

// Empty optional fields are sent as '' (or null) so the API clears them.
export interface UpdateOrderPayload {
  senderName?: string;
  senderPhone?: string | null;
  senderEmail?: string | null;
  pickupAddress?: string;
  pickupNote?: string | null;
  receiverName?: string;
  receiverPhone?: string | null;
  receiverEmail?: string | null;
  deliveryAddress?: string;
  deliveryNote?: string | null;
  packageDescription?: string;
  packageType?: PackageType | null;
  quantity?: number;
  weightKg?: number | null;
  declaredValue?: number | null;
  packageNote?: string | null;
  referenceNumber?: string | null;
  serviceType?: ServiceType | null;
}

export interface CreateEventPayload {
  status?: DeliveryStatus;
  location?: string;
  note?: string;
  createdAt?: string;
}

export interface UpdateEventPayload {
  status?: DeliveryStatus;
  location?: string | null;
  note?: string | null;
  createdAt?: string;
}

export interface CreatedOrderResult {
  order: Order;
  delivery: Delivery;
}

export interface UpdateDeliveryPayload {
  status?: DeliveryStatus;
  currentLocation?: string;
  location?: string;
  note?: string;
  eta?: string | null;
  eventCreatedAt?: string;
}
