import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { hasGoogleMaps } from './MapView';
import { DEFAULT_LOCATION, PRESET_PLACES, searchPresetPlaces } from '../lib/places';
import { haversineKm } from '../lib/geo';
import type { LatLng, Place } from '../lib/types';

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  resolve: () => Promise<Place>;
}

function usePresetPlaces(query: string) {
  const results: PlaceResult[] = searchPresetPlaces(query).map((p) => ({ id: p.name, name: p.name, address: p.address, resolve: async () => p }));
  return { results, loading: false };
}

function useGooglePlaces(query: string, near?: LatLng) {
  const lib = useMapsLibrary('places') as any;
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [loading, setLoading] = useState(false);
  const token = useRef<any>(null);
  useEffect(() => {
    if (!lib) return;
    const q = query.trim();
    if (!q) {
      setResults(presetFallback());
      return;
    }
    let live = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        token.current ??= new lib.AutocompleteSessionToken();
        const { suggestions } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: q,
          includedRegionCodes: ['in'],
          sessionToken: token.current,
          ...(near ? { origin: near, locationBias: { center: near, radius: 30000 } } : {}),
        });
        if (!live) return;
        setResults(
          suggestions
            .map((s: any) => s.placePrediction)
            .filter(Boolean)
            .map((p: any) => ({
              id: p.placeId,
              name: p.mainText?.text ?? p.text?.text ?? 'Place',
              address: p.secondaryText?.text ?? '',
              resolve: async () => {
                const place = p.toPlace();
                await place.fetchFields({ fields: ['location', 'displayName', 'formattedAddress'] });
                token.current = null;
                return { name: place.displayName ?? p.mainText?.text, address: place.formattedAddress ?? '', lat: place.location.lat(), lng: place.location.lng() };
              },
            })),
        );
      } catch {
        if (live) setResults(searchPresetPlaces(q).map((p) => ({ id: p.name, name: p.name, address: p.address, resolve: async () => p })));
      } finally {
        if (live) setLoading(false);
      }
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [lib, query, near?.lat, near?.lng]);
  return { results, loading };
}

function presetFallback(): PlaceResult[] {
  return searchPresetPlaces('').map((p) => ({ id: p.name, name: p.name, address: p.address, resolve: async () => p }));
}

/** Search places: Google Places (New) when a Maps key is set, otherwise an offline list. */
export const usePlaceSearch: (query: string, near?: LatLng) => { results: PlaceResult[]; loading: boolean } = hasGoogleMaps ? useGooglePlaces : usePresetPlaces;

function nearestPreset(p: LatLng): Place {
  let best = PRESET_PLACES[0];
  let d = Infinity;
  for (const x of PRESET_PLACES) {
    const k = haversineKm(p, x);
    if (k < d) {
      d = k;
      best = x;
    }
  }
  return d < 1.5 ? { ...best, lat: p.lat, lng: p.lng } : { name: 'Current location', address: `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`, lat: p.lat, lng: p.lng };
}

async function reverseGeocode(p: LatLng): Promise<Place> {
  if (hasGoogleMaps && (window as any).google?.maps?.Geocoder) {
    try {
      const { results } = await new google.maps.Geocoder().geocode({ location: p });
      const r = results[0];
      if (r) {
        const first = r.address_components[0]?.long_name ?? 'Current location';
        return { name: first, address: r.formatted_address, lat: p.lat, lng: p.lng };
      }
    } catch {
      /* fall through */
    }
  }
  return nearestPreset(p);
}

/** Current GPS position (falls back to Sector 18, Noida). */
export function useCurrentPlace() {
  const [place, setPlace] = useState<Place>(DEFAULT_LOCATION);
  const [status, setStatus] = useState<'locating' | 'gps' | 'default'>('locating');
  useEffect(() => {
    if (!navigator.geolocation) {
      setStatus('default');
      return;
    }
    let live = true;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const p = await reverseGeocode({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        if (live) {
          setPlace(p);
          setStatus('gps');
        }
      },
      () => live && setStatus('default'),
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 },
    );
    return () => {
      live = false;
    };
  }, []);
  return { place, status };
}
