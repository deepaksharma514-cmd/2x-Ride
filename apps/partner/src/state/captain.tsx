import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSession } from '@shared/ui/session';
import { useToast } from '@shared/ui/kit';
import { DEFAULT_LOCATION } from '@shared/lib/places';
import { haversineKm, lerp, offsetKm } from '@shared/lib/geo';
import { storage } from '@shared/lib/api';
import type { LatLng, Ride } from '@shared/lib/types';

interface CaptainCtx {
  online: boolean;
  setOnline: (v: boolean) => void;
  location: LatLng;
  gps: boolean;
  requests: Ride[];
  ride: Ride | null;
  setRide: (r: Ride | null) => void;
  accept: (id: string) => Promise<void>;
  decline: (id: string) => void;
  action: (path: 'arrive' | 'start' | 'complete' | 'cash-collected' | 'cancel', body?: unknown) => Promise<Ride>;
}

const Ctx = createContext<CaptainCtx | null>(null);
const onlineStore = storage<boolean>('2xride.captain.online');

export function CaptainProvider({ children }: { children: ReactNode }) {
  const { api, socket, token, user } = useSession();
  const toast = useToast();
  const [online, setOnlineState] = useState<boolean>(() => onlineStore.get() ?? false);
  const [location, setLocation] = useState<LatLng>(() => offsetKm(DEFAULT_LOCATION, 0.9, 200));
  const [gps, setGps] = useState(false);
  const [requests, setRequests] = useState<Ride[]>([]);
  const [ride, setRideState] = useState<Ride | null>(null);
  const rideRef = useRef<Ride | null>(null);
  const locRef = useRef(location);
  locRef.current = location;

  const setRide = useCallback((r: Ride | null) => {
    rideRef.current = r;
    setRideState(r);
  }, []);

  const setOnline = useCallback((v: boolean) => {
    onlineStore.set(v);
    setOnlineState(v);
    if (!v) setRequests([]);
  }, []);

  // Restore active ride after reload.
  useEffect(() => {
    if (!token) return setRide(null);
    api.get<{ activeRide: Ride | null }>('/api/me').then((r) => setRide(r.activeRide)).catch(() => {});
  }, [token, api, setRide]);

  // GPS (real device) — falls back to a simulated position on desktop.
  useEffect(() => {
    if (!online || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGps(true);
        setLocation({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => setGps(false),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [online]);

  // Demo driving when there is no live GPS: move towards pickup / drop.
  useEffect(() => {
    if (gps || !ride || !['accepted', 'started'].includes(ride.status)) return;
    const t = setInterval(() => {
      const r = rideRef.current;
      if (!r) return;
      const target = r.status === 'started' ? r.drop : r.pickup;
      const cur = locRef.current;
      const km = haversineKm(cur, target);
      if (km < 0.03) return;
      const step = Math.min(1, (r.status === 'started' ? 0.35 : 0.12) / km);
      setLocation(lerp(cur, target, step));
    }, 1200);
    return () => clearInterval(t);
  }, [gps, ride?.id, ride?.status]);

  // Tell the server about online state + position.
  useEffect(() => {
    if (!socket) return;
    const sync = () => socket.emit('captain:online', { online, location: locRef.current });
    sync();
    socket.on('connect', sync);
    return () => {
      socket.off('connect', sync);
    };
  }, [socket, online]);

  useEffect(() => {
    if (socket && online) socket.emit('captain:location', location);
  }, [socket, online, location]);

  useEffect(() => {
    if (!socket) return;
    const onRequest = (r: Ride) => {
      if (!online || rideRef.current) return;
      setRequests((list) => (list.some((x) => x.id === r.id) ? list : [...list, r]));
      navigator.vibrate?.([200, 100, 200]);
    };
    const onTaken = ({ rideId, by }: { rideId: string; by?: string }) => {
      setRequests((list) => list.filter((x) => x.id !== rideId));
      if (by && by !== user?.id) return;
    };
    const onUpdate = (r: Ride) => {
      const cur = rideRef.current;
      if (!cur || cur.id !== r.id) return;
      if (r.status === 'cancelled') {
        toast(r.cancelReason ? `Ride cancel: ${r.cancelReason}` : 'Customer ne ride cancel ki', 'error');
        setRide(null);
        return;
      }
      if (cur.paymentStatus !== 'paid' && r.paymentStatus === 'paid') toast(`${r.payment.toUpperCase()} se payment mil gaya`, 'success');
      setRide(r);
    };
    const onBlocked = ({ reason }: { reason: string }) => {
      toast(reason, 'error');
      setOnline(false);
    };
    socket.on('captain:blocked', onBlocked);
    socket.on('ride:request', onRequest);
    socket.on('ride:taken', onTaken);
    socket.on('ride:update', onUpdate);
    return () => {
      socket.off('captain:blocked', onBlocked);
      socket.off('ride:request', onRequest);
      socket.off('ride:taken', onTaken);
      socket.off('ride:update', onUpdate);
    };
  }, [socket, online, toast, setRide, setOnline, user?.id]);

  const accept = useCallback(async (id: string) => {
    try {
      const r = await api.post<{ ride: Ride }>(`/api/rides/${id}/accept`);
      setRequests([]);
      setRide(r.ride);
    } catch (e: any) {
      setRequests((list) => list.filter((x) => x.id !== id));
      toast(e.message, 'error');
    }
  }, [api, setRide, toast]);

  const decline = useCallback((id: string) => setRequests((list) => list.filter((x) => x.id !== id)), []);

  const action = useCallback(async (path: 'arrive' | 'start' | 'complete' | 'cash-collected' | 'cancel', body?: unknown) => {
    const cur = rideRef.current;
    if (!cur) throw new Error('Koi active ride nahi');
    const r = await api.post<{ ride: Ride }>(`/api/rides/${cur.id}/${path}`, body);
    if (path === 'cancel') setRide(null);
    else setRide(r.ride);
    return r.ride;
  }, [api, setRide]);

  const value = useMemo(() => ({ online, setOnline, location, gps, requests, ride, setRide, accept, decline, action }), [online, setOnline, location, gps, requests, ride, setRide, accept, decline, action]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCaptain() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCaptain outside CaptainProvider');
  return v;
}
