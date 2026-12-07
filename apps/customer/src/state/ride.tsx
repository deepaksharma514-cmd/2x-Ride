import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSession } from '@shared/ui/session';
import { useToast } from '@shared/ui/kit';
import { storage } from '@shared/lib/api';
import type { LatLng, PaymentMethod, Place, Ride, ServiceKind, VehicleId } from '@shared/lib/types';

export interface Draft {
  kind: ServiceKind;
  pickup: Place | null;
  drop: Place | null;
  vehicle: VehicleId | null;
  payment: PaymentMethod;
  coupon: string;
  parcelType: string;
  parcelNote: string;
}

interface RideCtx {
  ride: Ride | null;
  draft: Draft;
  setDraft: (p: Partial<Draft>) => void;
  book: (vehicle: VehicleId) => Promise<Ride>;
  cancel: (reason?: string) => Promise<void>;
  setRide: (r: Ride | null) => void;
  recent: Place[];
  addRecent: (p: Place) => void;
}

const Ctx = createContext<RideCtx | null>(null);
const recentStore = storage<Place[]>('2xride.customer.recent');
const draftStore = storage<Draft>('2xride.customer.draft');

const emptyDraft: Draft = { kind: 'ride', pickup: null, drop: null, vehicle: null, payment: 'upi', coupon: '', parcelType: 'Documents', parcelNote: '' };

export function RideProvider({ children }: { children: ReactNode }) {
  const { api, socket, token } = useSession();
  const toast = useToast();
  const [ride, setRideState] = useState<Ride | null>(null);
  const rideRef = useRef<Ride | null>(null);
  const setRide = useCallback((r: Ride | null) => {
    rideRef.current = r;
    setRideState(r);
  }, []);
  const [draft, setDraftState] = useState<Draft>(() => ({ ...emptyDraft, ...(draftStore.get() ?? {}) }));
  const [recent, setRecent] = useState<Place[]>(() => recentStore.get() ?? []);

  const setDraft = useCallback((p: Partial<Draft>) => {
    setDraftState((d) => {
      const n = { ...d, ...p };
      draftStore.set(n);
      return n;
    });
  }, []);

  const addRecent = useCallback((p: Place) => {
    setRecent((list) => {
      const n = [p, ...list.filter((x) => x.name !== p.name)].slice(0, 5);
      recentStore.set(n);
      return n;
    });
  }, []);

  // Restore an in-progress ride after reload.
  useEffect(() => {
    if (!token) {
      setRide(null);
      return;
    }
    api.get<{ activeRide: Ride | null }>('/api/me').then((r) => setRide(r.activeRide)).catch(() => {});
  }, [token, api, setRide]);

  useEffect(() => {
    if (!socket) return;
    const onUpdate = (r: Ride) => {
      const cur = rideRef.current;
      if (cur && cur.id !== r.id) return;
      if (cur && cur.status !== r.status) {
        if (r.status === 'accepted') toast(`${r.captain?.name ?? 'Captain'} ne ride accept ki`, 'success');
        if (r.status === 'arrived') toast('Captain pickup par pahunch gaya', 'success');
        if (r.status === 'started') toast('Ride shuru ho gayi. Safe journey!');
        if (r.status === 'cancelled') toast('Ride cancel ho gayi', 'error');
        if (cur.status !== 'searching' && r.status === 'searching') toast('Captain ne cancel kiya, naya captain dhoondh rahe hain');
      }
      if (cur && cur.paymentStatus !== 'paid' && r.paymentStatus === 'paid' && r.payment === 'cash') toast('Captain ne cash payment confirm kiya', 'success');
      rideRef.current = r;
      setRide(r);
    };
    const onLoc = ({ rideId, location }: { rideId: string; location: LatLng }) =>
    {
      const cur = rideRef.current;
      if (cur && cur.id === rideId) setRide({ ...cur, captainLocation: location });
    }
    socket.on('ride:update', onUpdate);
    socket.on('ride:location', onLoc);
    return () => {
      socket.off('ride:update', onUpdate);
      socket.off('ride:location', onLoc);
    };
  }, [socket, toast, setRide]);

  const book = useCallback(async (vehicle: VehicleId) => {
    if (!draft.pickup || !draft.drop) throw new Error('Pickup aur drop chunein');
    const r = await api.post<{ ride: Ride }>('/api/rides', {
      pickup: draft.pickup,
      drop: draft.drop,
      vehicle,
      payment: draft.payment,
      coupon: draft.coupon || undefined,
      parcel: draft.kind === 'parcel' ? { type: draft.parcelType, note: draft.parcelNote } : undefined,
    });
    setRide(r.ride);
    addRecent(draft.drop);
    return r.ride;
  }, [api, draft, addRecent, setRide]);

  const cancel = useCallback(async (reason?: string) => {
    if (!ride) return;
    const r = await api.post<{ ride: Ride }>(`/api/rides/${ride.id}/cancel`, { reason });
    setRide(r.ride.status === 'cancelled' ? null : r.ride);
  }, [api, ride, setRide]);

  const value = useMemo(() => ({ ride, draft, setDraft, book, cancel, setRide, recent, addRecent }), [ride, draft, setDraft, book, cancel, setRide, recent, addRecent]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRide() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useRide outside RideProvider');
  return v;
}

export const isLive = (r: Ride | null) => !!r && ['searching', 'accepted', 'arrived', 'started'].includes(r.status);
