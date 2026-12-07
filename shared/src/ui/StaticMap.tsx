import { useEffect, useMemo, useRef, useState } from 'react';
import { curvedPath } from '../lib/geo';
import { PRESET_PLACES } from '../lib/places';
import type { LatLng } from '../lib/types';
import type { MapViewProps } from './MapView';

/**
 * Self-drawn vector city map (no network). Used by the offline trial build, where
 * map tiles and Google Maps cannot load. Same props as MapView.
 */
const hash = (a: number, b: number) => {
  let h = (Math.floor(a) * 73856093) ^ (Math.floor(b) * 19349663);
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

export function StaticMap(p: MapViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 300 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 390, h: el.clientHeight || 300 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pts = [p.pickup, p.drop, p.captain, p.me].filter(Boolean) as LatLng[];
  const ptsKey = pts.map((x) => `${x.lat.toFixed(3)},${x.lng.toFixed(3)}`).join('|');
  const { w, h } = size;
  const PT = 104, PB = 96, PX = 48;

  // View: fit points (frozen per point set, so the moving captain doesn't shake the map).
  const view = useMemo(() => {
    const ref0 = pts.length ? pts : [p.center];
    const lat0 = ref0.reduce((s, x) => s + x.lat, 0) / ref0.length;
    const cos = Math.cos((lat0 * Math.PI) / 180);
    let k = 22000;
    let cLat = p.center.lat, cLng = p.center.lng;
    if (pts.length >= 2) {
      const lats = pts.map((x) => x.lat), lngs = pts.map((x) => x.lng);
      const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
      k = Math.min(25000, (w - 2 * PX) / Math.max(1e-6, (d - c) * cos), (h - PT - PB) / Math.max(1e-6, b - a));
      cLat = (a + b) / 2 + ((PT - PB) / 2) / k; // shift so the box sits between top bar and sheet
      cLng = (c + d) / 2;
    } else if (pts.length === 1) {
      cLat = pts[0].lat + ((PT - PB) / 2) / k;
      cLng = pts[0].lng;
    }
    return { k, cos, cLat, cLng };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ptsKey.replace(/\|?[^|]*$/, p.captain ? '' : ptsKey.slice(-1)), p.center.lat, p.center.lng, w, h, !!p.captain, !!p.drop]);

  const X = (lng: number) => w / 2 + (lng - view.cLng) * view.cos * view.k;
  const Y = (lat: number) => h / 2 - (lat - view.cLat) * view.k;
  const toLng = (x: number) => view.cLng + (x - w / 2) / (view.cos * view.k);
  const toLat = (y: number) => view.cLat - (y - h / 2) / view.k;

  const city = useMemo(() => {
    let sp = 0.0035;
    while (sp * view.k < 34) sp *= 3;
    const lngA = toLng(-20), lngB = toLng(w + 20), latA = toLat(h + 20), latB = toLat(-20);
    const blocks: JSX.Element[] = [];
    const minor: string[] = [];
    const major: string[] = [];
    for (let gx = Math.floor(lngA / sp); gx <= Math.ceil(lngB / sp); gx++) {
      const x = X(gx * sp);
      (hash(gx, 7) < 0.25 ? major : minor).push(`M${x.toFixed(1)} -20V${h + 20}`);
      for (let gy = Math.floor(latA / sp); gy <= Math.ceil(latB / sp); gy++) {
        const r = hash(gx, gy);
        const x1 = X(gx * sp) + 4, x2 = X((gx + 1) * sp) - 4, y1 = Y((gy + 1) * sp) + 4, y2 = Y(gy * sp) - 4;
        const fill = r < 0.1 ? '#D6EFD2' : r < 0.14 ? '#CFE3FB' : r < 0.55 ? '#E6E3EE' : '#EDEBF3';
        blocks.push(<rect key={`${gx}:${gy}`} x={x1} y={y1} width={Math.max(0, x2 - x1)} height={Math.max(0, y2 - y1)} rx={5} fill={fill} />);
      }
    }
    for (let gy = Math.floor(latA / sp); gy <= Math.ceil(latB / sp); gy++) {
      const y = Y(gy * sp);
      (hash(3, gy) < 0.25 ? major : minor).push(`M-20 ${y.toFixed(1)}H${w + 20}`);
    }
    // Place names: keep clear of markers, the route ends and each other.
    const marks = [p.pickup, p.drop, p.captain, p.me].filter(Boolean).map((q) => [X(q!.lng), Y(q!.lat)]);
    const placed: number[][] = [];
    const labels = PRESET_PLACES.filter((pl) => {
      const x = X(pl.lng), y = Y(pl.lat) - 14;
      if (x < 50 || x > w - 50 || y < 110 || y > h - 60) return false;
      if (marks.some(([mx, my]) => Math.abs(mx - x) < 70 && Math.abs(my - y) < 34)) return false;
      if (placed.some(([px, py]) => Math.abs(px - x) < 110 && Math.abs(py - y) < 22)) return false;
      placed.push([x, y]);
      return true;
    }).slice(0, 3);
    return { blocks, minor: minor.join(''), major: major.join(''), labels };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, w, h]);

  const ends = p.route === 'pickup-drop' ? [p.pickup, p.drop] : p.route === 'captain-pickup' ? [p.captain, p.pickup] : p.route === 'captain-drop' ? [p.captain, p.drop] : null;
  const route = ends && ends[0] && ends[1] ? curvedPath(ends[0], ends[1], 28).map((q) => `${X(q.lng).toFixed(1)},${Y(q.lat).toFixed(1)}`).join(' ') : null;
  const at = (q: LatLng): React.CSSProperties => ({ position: 'absolute', left: X(q.lng), top: Y(q.lat), transform: 'translate(-50%,-50%)' });

  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#F1F0F5' }} aria-label="Map" role="img">
      <svg width={w} height={h} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
        {city.blocks}
        <path d={city.minor} stroke="#FFFFFF" strokeWidth={5} fill="none" />
        <path d={city.major} stroke="#DCD8E6" strokeWidth={13} fill="none" />
        <path d={city.major} stroke="#FFFFFF" strokeWidth={10} fill="none" />
        {(p.heat ?? []).map((z, i) => (
          <circle key={i} cx={X(z.at.lng)} cy={Y(z.at.lat)} r={(z.radiusM / 111000) * view.k} fill="#7C3AED" fillOpacity={0.18} stroke="#7C3AED" strokeOpacity={0.5} />
        ))}
        {city.labels.map((l) => (
          <text key={l.name} x={X(l.lng)} y={Y(l.lat) - 14} textAnchor="middle" fontSize={11} fontWeight={700} fill="#8A8698" style={{ paintOrder: 'stroke', stroke: '#F1F0F5', strokeWidth: 3 }}>{l.name}</text>
        ))}
        {route && (
          <>
            <polyline points={route} fill="none" stroke="#FFFFFF" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={route} fill="none" stroke="#6D28D9" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
      {p.me && <div style={at(p.me)}><div className="mk-me" /></div>}
      {p.pickup && (
        <div style={at(p.pickup)}>
          <div className="mk">{p.pickupLabel && <div className="mk-label">{p.pickupLabel}</div>}<div className="mk-pick" /></div>
        </div>
      )}
      {p.drop && <div style={at(p.drop)}><div className="mk-drop" /></div>}
      {p.captain && (
        <div style={{ ...at(p.captain), transition: 'left 1s linear, top 1s linear', zIndex: 2 }}>
          <div className="mk-cap"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" /></svg></div>
        </div>
      )}
      <span style={{ position: 'absolute', right: 6, bottom: 30, fontSize: 10, color: '#6B6880', fontWeight: 600 }}>Demo map</span>
    </div>
  );
}
