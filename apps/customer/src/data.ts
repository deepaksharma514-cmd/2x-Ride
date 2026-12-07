import type { PaymentMethod, VehicleId } from '@shared/lib/types';
import type { IconName } from '@shared/ui/Icon';
import type { Img3DName } from '@shared/ui/Img3D';

export interface ServiceTile {
  vehicle: VehicleId;
  label: string;
  tag?: string;
  parcel?: boolean;
}

export const HOME_SERVICES: ServiceTile[] = [
  { vehicle: 'bike', label: 'Bike', tag: 'FAST' },
  { vehicle: 'auto', label: 'Auto' },
  { vehicle: 'erick', label: 'E-Rickshaw' },
  { vehicle: 'cab', label: 'Cab' },
  { vehicle: 'suv', label: 'Cab XL' },
  { vehicle: 'prime', label: 'Prime', tag: 'AC' },
  { vehicle: 'parcel', label: 'Parcel', parcel: true },
  { vehicle: 'truck', label: 'Truck', tag: 'NEW', parcel: true },
];

export const PAYMENT_OPTIONS: { id: PaymentMethod; name: string; sub: string; icon: IconName; bg: string; fg: string }[] = [
  { id: 'upi', name: 'UPI', sub: 'GPay · PhonePe · Paytm', icon: 'upi', bg: 'var(--success-bg)', fg: 'var(--success)' },
  { id: 'card', name: 'Card', sub: 'Debit / Credit card', icon: 'card', bg: '#E0E7FF', fg: '#3730A3' },
  { id: 'wallet', name: '2x Wallet', sub: 'Instant, no OTP', icon: 'wallet', bg: 'var(--brand-900)', fg: 'var(--lime)' },
  { id: 'cash', name: 'Cash', sub: 'Captain ko seedha dein', icon: 'cash', bg: 'var(--warn-bg)', fg: 'var(--warn)' },
];

export const paymentLabel = (m: PaymentMethod) => PAYMENT_OPTIONS.find((p) => p.id === m)?.name ?? m;

export const PARCEL_TYPES = ['Documents', 'Khana', 'Kapde', 'Electronics', 'Dawai', 'Other'];
export const PARCEL_IMG: Record<string, Img3DName> = { Documents: 'page_facing_up', Khana: 'pizza', Kapde: 't-shirt', Electronics: 'laptop', Dawai: 'pill', Other: 'package' };
