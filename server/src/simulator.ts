import type { Store } from './store';
import type { Ride, User } from '../../shared/src/lib/types';
import { curvedPath, offsetKm } from '../../shared/src/lib/geo';

interface SimOptions {
  enabled: boolean;
  speed: number; // 1 = real demo speed, higher = faster (tests)
  emitRide: (ride: Ride) => void;
  emitLocation: (ride: Ride) => void;
  complete: (ride: Ride) => void;
  taken: (ride: Ride) => void;
}

const PLATES: Record<string, { model: string; plate: string }> = {
  bike: { model: 'Honda Shine', plate: 'UP16 AB 2041' },
  auto: { model: 'Bajaj RE Auto', plate: 'DL1R AC 7781' },
  erick: { model: 'Mahindra Treo', plate: 'UP16 ER 1290' },
  cab: { model: 'Maruti Dzire', plate: 'DL3C CK 4410' },
  prime: { model: 'Honda City', plate: 'DL8C PR 2202' },
  suv: { model: 'Toyota Innova', plate: 'HR26 XL 6060' },
  parcel: { model: 'TVS Jupiter', plate: 'UP16 PX 3321' },
  truck: { model: 'Tata Ace', plate: 'UP16 TR 9087' },
};

/**
 * Demo captain: if no real captain accepts a ride within a few seconds, a simulated
 * captain accepts it and drives the whole trip, so the customer app can be demoed alone.
 * Disable with SIMULATOR=false.
 */
export class Simulator {
  private timers = new Map<string, ReturnType<typeof setTimeout>[]>();
  private bot?: User;

  constructor(private store: Store, private o: SimOptions) {}

  private ms(n: number) {
    return Math.max(5, Math.round(n / this.o.speed));
  }

  private later(rideId: string, delay: number, fn: () => void) {
    const t = setTimeout(fn, this.ms(delay));
    this.timers.set(rideId, [...(this.timers.get(rideId) ?? []), t]);
  }

  stop(rideId: string) {
    (this.timers.get(rideId) ?? []).forEach(clearTimeout);
    this.timers.delete(rideId);
  }

  stopAll() {
    [...this.timers.keys()].forEach((id) => this.stop(id));
  }

  schedule(ride: Ride) {
    if (!this.o.enabled) return;
    this.later(ride.id, 12000, () => this.accept(ride.id));
  }

  private botCaptain(): User {
    if (!this.bot) {
      this.bot = this.store.createUser('0000000001', 'captain', 'Rahul Kumar');
      this.bot.rating = 4.9;
    }
    return this.bot;
  }

  get botId() {
    return this.bot?.id;
  }

  private current(id: string) {
    return this.store.rides.get(id);
  }

  private accept(id: string) {
    const ride = this.current(id);
    if (!ride || ride.status !== 'searching') return;
    const bot = this.botCaptain();
    const v = PLATES[ride.vehicle] ?? PLATES.bike;
    bot.vehicle = { type: ride.vehicle, model: v.model, color: 'Black', plate: v.plate };
    const start = offsetKm(ride.pickup, 1.2, 135);
    ride.captain = { id: bot.id, name: bot.name, phone: bot.phone, rating: bot.rating, rides: 2340, vehicle: bot.vehicle };
    ride.captainLocation = start;
    ride.status = 'accepted';
    this.o.emitRide(ride);
    this.o.taken(ride);
    this.drive(id, curvedPath(start, ride.pickup, 20), 'accepted', () => {
      const r = this.current(id);
      if (!r || r.status !== 'accepted') return;
      r.status = 'arrived';
      this.o.emitRide(r);
      this.later(id, 7000, () => this.start(id));
    });
  }

  private start(id: string) {
    const ride = this.current(id);
    if (!ride || ride.status !== 'arrived') return;
    ride.status = 'started';
    this.o.emitRide(ride);
    this.drive(id, curvedPath(ride.pickup, ride.drop, 30), 'started', () => {
      const r = this.current(id);
      if (!r || r.status !== 'started') return;
      this.o.complete(r);
      this.watchCash(id, 0);
    });
  }

  private drive(id: string, path: { lat: number; lng: number }[], status: Ride['status'], done: () => void) {
    path.forEach((p, i) => {
      this.later(id, 1000 * (i + 1), () => {
        const r = this.current(id);
        if (!r || r.status !== status) return;
        r.captainLocation = p;
        this.o.emitLocation(r);
        if (i === path.length - 1) done();
      });
    });
  }

  /** The demo captain confirms cash payments a moment after the customer picks cash. */
  private watchCash(id: string, tries: number) {
    if (tries > 180) return this.stop(id);
    this.later(id, 1000, () => {
      const r = this.current(id);
      if (!r || r.paymentStatus === 'paid') return this.stop(id);
      if (r.payment === 'cash') {
        this.later(id, 2500, () => {
          const x = this.current(id);
          if (x && x.paymentStatus === 'pending') {
            x.paymentStatus = 'paid';
            this.o.emitRide(x);
          }
          this.stop(id);
        });
        return;
      }
      this.watchCash(id, tries + 1);
    });
  }
}
