import type { LatLng } from './types';

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

/** Straight-line distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Rough road distance: straight line × 1.3 detour factor. */
export const roadDistanceKm = (a: LatLng, b: LatLng) => haversineKm(a, b) * 1.3;

export const lerp = (a: LatLng, b: LatLng, t: number): LatLng => ({
  lat: a.lat + (b.lat - a.lat) * t,
  lng: a.lng + (b.lng - a.lng) * t,
});

/** A gently curved path between two points, used when real directions are unavailable. */
export function curvedPath(a: LatLng, b: LatLng, steps = 32): LatLng[] {
  const mid = lerp(a, b, 0.5);
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const ctrl = { lat: mid.lat + dx * 0.18, lng: mid.lng - dy * 0.18 };
  const pts: LatLng[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push({
      lat: u * u * a.lat + 2 * u * t * ctrl.lat + t * t * b.lat,
      lng: u * u * a.lng + 2 * u * t * ctrl.lng + t * t * b.lng,
    });
  }
  return pts;
}

/** Point a given distance (km) and bearing (deg) away. */
export function offsetKm(p: LatLng, km: number, bearingDeg: number): LatLng {
  const br = rad(bearingDeg);
  return {
    lat: p.lat + (km / 111) * Math.cos(br),
    lng: p.lng + (km / (111 * Math.cos(rad(p.lat)))) * Math.sin(br),
  };
}

export const formatKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);

export const formatMin = (min: number) => (min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`);

export function addMinutesLabel(min: number, from = new Date()): string {
  const d = new Date(from.getTime() + min * 60000);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}
