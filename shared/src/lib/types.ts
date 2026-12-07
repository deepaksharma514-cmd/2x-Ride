export type Role = 'customer' | 'captain';

export type VehicleId = 'bike' | 'auto' | 'erick' | 'cab' | 'prime' | 'suv' | 'parcel' | 'truck';

export type ServiceKind = 'ride' | 'parcel';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Place extends LatLng {
  name: string;
  address: string;
}

export interface User {
  id: string;
  role: Role;
  phone: string;
  name: string;
  wallet: number;
  rating: number;
  /** Captain only */
  vehicle?: CaptainVehicle;
  documents?: Record<string, 'verified' | 'review' | 'pending'>;
}

export interface CaptainVehicle {
  type: VehicleId;
  model: string;
  color: string;
  plate: string;
}

export type PaymentMethod = 'upi' | 'card' | 'wallet' | 'cash';

export type RideStatus = 'searching' | 'accepted' | 'arrived' | 'started' | 'completed' | 'cancelled';

export interface FareQuote {
  vehicle: VehicleId;
  distanceKm: number;
  durationMin: number;
  fare: number;
  discount: number;
  total: number;
  coupon?: string;
}

export interface CaptainPublic {
  id: string;
  name: string;
  phone: string;
  rating: number;
  rides: number;
  vehicle: CaptainVehicle;
}

export interface Ride {
  id: string;
  kind: ServiceKind;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerRating: number;
  pickup: Place;
  drop: Place;
  vehicle: VehicleId;
  quote: FareQuote;
  payment: PaymentMethod;
  paymentStatus: 'pending' | 'paid';
  status: RideStatus;
  otp: string;
  captain?: CaptainPublic;
  captainLocation?: LatLng;
  parcel?: { type: string; note?: string };
  rating?: { stars: number; tags: string[] };
  bonus: number;
  createdAt: number;
  updatedAt: number;
  cancelReason?: string;
  /** Server-only fields (never sent to clients). */
  declinedBy?: string[];
  paymentOrderId?: string;
  paymentOrderMode?: 'razorpay' | 'demo';
}
