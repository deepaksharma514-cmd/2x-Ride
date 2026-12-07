import type { Place } from './types';

/** Default location when GPS is unavailable (Sector 18, Noida). */
export const DEFAULT_LOCATION: Place = {
  name: 'Sector 18 Metro',
  address: 'Sector 18, Noida, Uttar Pradesh',
  lat: 28.5708,
  lng: 77.3261,
};

/** Offline place list, used for search when Google Places is not configured. */
export const PRESET_PLACES: Place[] = [
  DEFAULT_LOCATION,
  { name: 'DLF Mall of India', address: 'Sector 18, Noida, Uttar Pradesh', lat: 28.5672, lng: 77.3211 },
  { name: 'Cyber Hub', address: 'DLF Cyber City, Gurugram, Haryana', lat: 28.4955, lng: 77.0888 },
  { name: 'New Delhi Railway Station', address: 'Ajmeri Gate, Paharganj, New Delhi', lat: 28.6431, lng: 77.2197 },
  { name: 'IGI Airport Terminal 3', address: 'New Delhi, Delhi 110037', lat: 28.5562, lng: 77.1 },
  { name: 'Connaught Place', address: 'Rajiv Chowk, New Delhi', lat: 28.6315, lng: 77.2167 },
  { name: 'India Gate', address: 'Rajpath, New Delhi', lat: 28.6129, lng: 77.2295 },
  { name: 'Akshardham Temple', address: 'Noida Mor, New Delhi', lat: 28.6127, lng: 77.2773 },
  { name: 'Sector 62 Noida', address: 'Sector 62, Noida, Uttar Pradesh', lat: 28.6208, lng: 77.3633 },
  { name: 'Indirapuram', address: 'Indirapuram, Ghaziabad, Uttar Pradesh', lat: 28.6411, lng: 77.3712 },
  { name: 'Vaishali Metro', address: 'Sector 4, Vaishali, Ghaziabad', lat: 28.6497, lng: 77.3397 },
  { name: 'Botanical Garden Metro', address: 'Sector 38, Noida, Uttar Pradesh', lat: 28.5641, lng: 77.3343 },
  { name: 'Lajpat Nagar Market', address: 'Lajpat Nagar II, New Delhi', lat: 28.5677, lng: 77.2433 },
  { name: 'Saket Select Citywalk', address: 'Saket District Centre, New Delhi', lat: 28.5286, lng: 77.2193 },
  { name: 'Hauz Khas Village', address: 'Hauz Khas, New Delhi', lat: 28.5535, lng: 77.1946 },
  { name: 'Greater Noida Pari Chowk', address: 'Knowledge Park, Greater Noida', lat: 28.4664, lng: 77.5131 },
];

export function searchPresetPlaces(q: string): Place[] {
  const s = q.trim().toLowerCase();
  if (!s) return PRESET_PLACES.slice(1, 7);
  return PRESET_PLACES.filter((p) => `${p.name} ${p.address}`.toLowerCase().includes(s)).slice(0, 8);
}
