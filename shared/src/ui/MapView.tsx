import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { APIProvider, AdvancedMarker, Map as GMap, useMap as useGMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { GOOGLE_MAPS_KEY, GOOGLE_MAP_ID, STATIC_MAP } from '../lib/api';
import { StaticMap } from './StaticMap';
import { curvedPath } from '../lib/geo';
import type { LatLng } from '../lib/types';

export interface HeatZone { at: LatLng; radiusM: number; label?: string }

export interface MapViewProps {
  center: LatLng;
  pickup?: LatLng | null;
  drop?: LatLng | null;
  captain?: LatLng | null;
  me?: LatLng | null;
  heat?: HeatZone[];
  pickupLabel?: string;
  route?: 'pickup-drop' | 'captain-pickup' | 'captain-drop' | null;
  zoom?: number;
}

export const hasGoogleMaps = !!GOOGLE_MAPS_KEY;

/** Wrap the app once; loads the Google Maps JS API only when a key is configured. */
export function MapsProvider({ children }: { children: ReactNode }) {
  if (!GOOGLE_MAPS_KEY) return <>{children}</>;
  return (
    <APIProvider apiKey={GOOGLE_MAPS_KEY} language="en" region="IN" libraries={['places', 'routes', 'geocoding']}>
      {children}
    </APIProvider>
  );
}

const capSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M3 11l18-8-8 18-2-8z"/></svg>';

function routeEnds(p: MapViewProps): [LatLng, LatLng] | null {
  if (p.route === 'pickup-drop' && p.pickup && p.drop) return [p.pickup, p.drop];
  if (p.route === 'captain-pickup' && p.captain && p.pickup) return [p.captain, p.pickup];
  if (p.route === 'captain-drop' && p.captain && p.drop) return [p.captain, p.drop];
  return null;
}

function pointsOf(p: MapViewProps): LatLng[] {
  return [p.pickup, p.drop, p.captain, p.me].filter(Boolean) as LatLng[];
}

export function MapView(props: MapViewProps) {
  return (
    <div style={{ position: 'absolute', inset: 0, isolation: 'isolate', zIndex: 0 }}>
      {STATIC_MAP ? <StaticMap {...props} /> : hasGoogleMaps ? <GoogleMapImpl {...props} /> : <LeafletMapImpl {...props} />}
    </div>
  );
}

/* ------------------------------ Leaflet (no key) ------------------------------ */
const icon = (html: string, size: [number, number], anchor: [number, number]) => L.divIcon({ html, className: '', iconSize: size, iconAnchor: anchor });

function FitView({ pts, center, zoom }: { pts: LatLng[]; center: LatLng; zoom: number }) {
  const map = useMap();
  const key = JSON.stringify(pts.map((p) => [p.lat.toFixed(3), p.lng.toFixed(3)]));
  useEffect(() => {
    if (pts.length >= 2) map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])), { paddingTopLeft: [48, 104], paddingBottomRight: [48, 96], maxZoom: 16 });
    else map.setView([center.lat, center.lng], zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, center.lat, center.lng]);
  return null;
}

function LeafletMapImpl(p: MapViewProps) {
  const ends = routeEnds(p);
  const path = useMemo(() => (ends ? curvedPath(ends[0], ends[1]) : null), [ends?.[0].lat, ends?.[0].lng, ends?.[1].lat, ends?.[1].lng]);
  const pickupHtml = p.pickupLabel
    ? `<div class="mk"><div class="mk-label">${p.pickupLabel.replace(/</g, '&lt;')}</div><div class="mk-pick"></div></div>`
    : '<div class="mk-pick"></div>';
  return (
    <MapContainer
      center={[p.center.lat, p.center.lng]}
      zoom={p.zoom ?? 15}
      zoomControl={false}
      attributionControl
      style={{ width: '100%', height: '100%' }}
      className="map-fallback-grid"
    >
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" maxZoom={19} />
      <FitView pts={pointsOf(p)} center={p.center} zoom={p.zoom ?? 15} />
      {(p.heat ?? []).map((h, i) => (
        <Circle key={i} center={[h.at.lat, h.at.lng]} radius={h.radiusM} pathOptions={{ color: '#7C3AED', weight: 1, fillColor: '#7C3AED', fillOpacity: 0.18 }} />
      ))}
      {path && <Polyline positions={path.map((x) => [x.lat, x.lng])} pathOptions={{ color: '#6D28D9', weight: 6, opacity: 0.9, lineCap: 'round' }} />}
      {p.me && <Marker position={[p.me.lat, p.me.lng]} icon={icon('<div class="mk-me"></div>', [20, 20], [10, 10])} />}
      {p.pickup && <Marker position={[p.pickup.lat, p.pickup.lng]} icon={icon(pickupHtml, [22, 22], [11, 11])} />}
      {p.drop && <Marker position={[p.drop.lat, p.drop.lng]} icon={icon('<div class="mk-drop"></div>', [22, 22], [11, 11])} />}
      {p.captain && <Marker position={[p.captain.lat, p.captain.lng]} icon={icon(`<div class="mk-cap">${capSvg}</div>`, [40, 40], [20, 20])} zIndexOffset={1000} />}
    </MapContainer>
  );
}

/* ------------------------------ Google Maps ------------------------------ */
function GoogleRoute({ from, to }: { from: LatLng; to: LatLng }) {
  const map = useGMap();
  const routes = useMapsLibrary('routes');
  useEffect(() => {
    if (!map || !routes) return;
    const line = new google.maps.Polyline({ map, strokeColor: '#6D28D9', strokeWeight: 6, strokeOpacity: 0.9 });
    let cancelled = false;
    new routes.DirectionsService()
      .route({ origin: from, destination: to, travelMode: google.maps.TravelMode.DRIVING })
      .then((r) => {
        if (!cancelled) line.setPath(r.routes[0]?.overview_path ?? curvedPath(from, to));
      })
      .catch(() => !cancelled && line.setPath(curvedPath(from, to)));
    return () => {
      cancelled = true;
      line.setMap(null);
    };
  }, [map, routes, from.lat, from.lng, to.lat, to.lng]);
  return null;
}

function GoogleFit({ pts, center, zoom }: { pts: LatLng[]; center: LatLng; zoom: number }) {
  const map = useGMap();
  const key = JSON.stringify(pts.map((p) => [p.lat.toFixed(3), p.lng.toFixed(3)]));
  useEffect(() => {
    if (!map) return;
    if (pts.length >= 2) {
      const b = new google.maps.LatLngBounds();
      pts.forEach((p) => b.extend(p));
      map.fitBounds(b, { top: 104, bottom: 96, left: 48, right: 48 });
    } else {
      map.setCenter(center);
      map.setZoom(zoom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key, center.lat, center.lng]);
  return null;
}

function GoogleHeat({ heat }: { heat: HeatZone[] }) {
  const map = useGMap();
  useEffect(() => {
    if (!map) return;
    const circles = heat.map((h) => new google.maps.Circle({ map, center: h.at, radius: h.radiusM, strokeColor: '#7C3AED', strokeWeight: 1, fillColor: '#7C3AED', fillOpacity: 0.18 }));
    return () => circles.forEach((c) => c.setMap(null));
  }, [map, heat]);
  return null;
}

function GoogleMapImpl(p: MapViewProps) {
  const ends = routeEnds(p);
  const [ready, setReady] = useState(false);
  return (
    <GMap
      defaultCenter={p.center}
      defaultZoom={p.zoom ?? 15}
      mapId={GOOGLE_MAP_ID}
      disableDefaultUI
      gestureHandling="greedy"
      clickableIcons={false}
      style={{ width: '100%', height: '100%' }}
      onTilesLoaded={() => setReady(true)}
    >
      {ready && <GoogleFit pts={pointsOf(p)} center={p.center} zoom={p.zoom ?? 15} />}
      {p.heat && <GoogleHeat heat={p.heat} />}
      {ends && <GoogleRoute from={ends[0]} to={ends[1]} />}
      {p.me && <AdvancedMarker position={p.me}><div className="mk-me" style={{ transform: 'translateY(50%)' }} /></AdvancedMarker>}
      {p.pickup && (
        <AdvancedMarker position={p.pickup}>
          <div className="mk" style={{ transform: 'translateY(50%)' }}>{p.pickupLabel && <div className="mk-label">{p.pickupLabel}</div>}<div className="mk-pick" /></div>
        </AdvancedMarker>
      )}
      {p.drop && <AdvancedMarker position={p.drop}><div className="mk-drop" style={{ transform: 'translateY(50%)' }} /></AdvancedMarker>}
      {p.captain && (
        <AdvancedMarker position={p.captain} zIndex={1000}>
          <div className="mk-cap" style={{ transform: 'translateY(50%)' }} dangerouslySetInnerHTML={{ __html: capSvg }} />
        </AdvancedMarker>
      )}
    </GMap>
  );
}
