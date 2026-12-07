import type { FareQuote, LatLng, ServiceKind, VehicleId } from './types';
import { roadDistanceKm } from './geo';

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  kind: ServiceKind;
  seats: string;
  base: number;
  perKm: number;
  perMin: number;
  minFare: number;
  etaMin: number;
  avgKmph: number;
  maxKm?: number;
  tag?: string;
  blurb: string;
}

export const VEHICLES: VehicleSpec[] = [
  { id: 'bike', name: 'Bike', kind: 'ride', seats: '1 seat', base: 20, perKm: 6, perMin: 0.5, minFare: 30, etaMin: 2, avgKmph: 30, tag: 'FASTEST', blurb: 'Sabse sasta aur fast' },
  { id: 'auto', name: 'Auto', kind: 'ride', seats: '3 seats', base: 30, perKm: 10, perMin: 1, minFare: 45, etaMin: 4, avgKmph: 24, blurb: '3 log tak' },
  { id: 'erick', name: 'E-Rickshaw', kind: 'ride', seats: '4 seats', base: 15, perKm: 6, perMin: 0.5, minFare: 25, etaMin: 6, avgKmph: 16, maxKm: 10, tag: 'ECO', blurb: 'Chhoti doori, eco ride' },
  { id: 'cab', name: 'Cab Economy', kind: 'ride', seats: '4 seats · AC', base: 50, perKm: 14, perMin: 1.5, minFare: 90, etaMin: 5, avgKmph: 28, blurb: '4 seats · AC' },
  { id: 'prime', name: 'Cab Prime', kind: 'ride', seats: 'Sedan · AC', base: 70, perKm: 18, perMin: 2, minFare: 120, etaMin: 7, avgKmph: 28, tag: 'PREMIUM', blurb: 'Top rated captains' },
  { id: 'suv', name: 'Cab XL', kind: 'ride', seats: '6 seats · SUV', base: 90, perKm: 22, perMin: 2, minFare: 150, etaMin: 9, avgKmph: 28, blurb: '6 seats · SUV' },
  { id: 'parcel', name: 'Bike Parcel', kind: 'parcel', seats: '10 kg tak', base: 30, perKm: 7, perMin: 0, minFare: 49, etaMin: 4, avgKmph: 30, blurb: 'Documents, khana, kapde' },
  { id: 'truck', name: '2x Truck', kind: 'parcel', seats: '500 kg tak', base: 150, perKm: 25, perMin: 0, minFare: 299, etaMin: 15, avgKmph: 22, tag: 'NEW', blurb: 'Shifting aur bada saman' },
];

export const vehicleById = (id: VehicleId): VehicleSpec => {
  const v = VEHICLES.find((x) => x.id === id);
  if (!v) throw new Error(`Unknown vehicle ${id}`);
  return v;
};

export const vehiclesFor = (kind: ServiceKind) => VEHICLES.filter((v) => v.kind === kind);

export interface Coupon {
  code: string;
  title: string;
  info: string;
  appliesTo: VehicleId[];
  percent?: number;
  flat?: number;
  maxDiscount: number;
  minFare: number;
}

export const COUPONS: Coupon[] = [
  { code: '2XFIRST', title: '50% off', info: 'Bike, Auto, E-Rickshaw par · max ₹100', appliesTo: ['bike', 'auto', 'erick'], percent: 50, maxDiscount: 100, minFare: 0 },
  { code: 'CABWEEKEND', title: '₹75 off', info: 'Cab rides par · min ₹300', appliesTo: ['cab', 'prime', 'suv'], flat: 75, maxDiscount: 75, minFare: 300 },
  { code: 'PARCEL40', title: '₹40 off', info: 'Parcel & Truck par · min ₹150', appliesTo: ['parcel', 'truck'], flat: 40, maxDiscount: 40, minFare: 150 },
];

export function couponDiscount(code: string | undefined, vehicle: VehicleId, fare: number): number {
  if (!code) return 0;
  const c = COUPONS.find((x) => x.code === code.trim().toUpperCase());
  if (!c || !c.appliesTo.includes(vehicle) || fare < c.minFare) return 0;
  const raw = c.percent ? (fare * c.percent) / 100 : c.flat ?? 0;
  return Math.round(Math.min(raw, c.maxDiscount, fare));
}

export function quoteFor(vehicle: VehicleId, from: LatLng, to: LatLng, coupon?: string): FareQuote {
  const spec = vehicleById(vehicle);
  const distanceKm = Math.max(0.5, roadDistanceKm(from, to));
  const durationMin = Math.max(3, Math.round((distanceKm / spec.avgKmph) * 60));
  const fare = Math.round(Math.max(spec.minFare, spec.base + spec.perKm * distanceKm + spec.perMin * durationMin));
  const discount = couponDiscount(coupon, vehicle, fare);
  return {
    vehicle,
    distanceKm: Math.round(distanceKm * 10) / 10,
    durationMin,
    fare,
    discount,
    total: fare - discount,
    coupon: discount > 0 ? coupon?.trim().toUpperCase() : undefined,
  };
}

export function quotesFor(kind: ServiceKind, from: LatLng, to: LatLng, coupon?: string): FareQuote[] {
  const km = roadDistanceKm(from, to);
  return vehiclesFor(kind)
    .filter((v) => !v.maxKm || km <= v.maxKm)
    .map((v) => quoteFor(v.id, from, to, coupon));
}

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
