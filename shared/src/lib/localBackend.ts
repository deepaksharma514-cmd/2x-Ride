/**
 * In-browser demo backend ("local mode", VITE_LOCAL_BACKEND=1).
 * Mirrors the real server's API + socket events so the apps run with no server at all —
 * used for the shareable trial links. Data lives in this browser's localStorage.
 *  - Customer app: a demo captain accepts and drives every ride.
 *  - Captain app: demo riders send ride requests while you are online, and pay at the end.
 */
import { COUPONS, quoteFor, quotesFor, vehicleById } from './pricing';
import { curvedPath, haversineKm, offsetKm, roadDistanceKm } from './geo';
import { DEFAULT_LOCATION, PRESET_PLACES } from './places';
import type { LatLng, PaymentMethod, Ride, Role, User, VehicleId } from './types';

type Handler = (data: any) => void;
const OTP = '1235';
const PHONE_RE = /^[6-9]\d{9}$/;
const KEY = '2xride.localdb.v1';
const COMPATIBLE: Record<VehicleId, VehicleId[]> = { bike: ['bike', 'parcel'], parcel: ['parcel', 'bike'], auto: ['auto'], erick: ['erick'], cab: ['cab', 'prime'], prime: ['prime'], suv: ['suv'], truck: ['truck'] };
const BOT_PLATES: Record<string, [string, string]> = {
  bike: ['Honda Shine', 'UP16 AB 2041'], auto: ['Bajaj RE Auto', 'DL1R AC 7781'], erick: ['Mahindra Treo', 'UP16 ER 1290'], cab: ['Maruti Dzire', 'DL3C CK 4410'],
  prime: ['Honda City', 'DL8C PR 2202'], suv: ['Toyota Innova', 'HR26 XL 6060'], parcel: ['TVS Jupiter', 'UP16 PX 3321'], truck: ['Tata Ace', 'UP16 TR 9087'],
};
const RIDER_NAMES = ['Priya Verma', 'Aman Gupta', 'Neha Singh', 'Rohit Sharma', 'Sana Khan', 'Arjun Mehta'];

export class LocalError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

interface DB {
  users: Record<string, User>;
  tokens: Record<string, string>;
  rides: Record<string, Ride>;
  earnings: Record<string, { date: string; amount: number; rides: number; onlineMin: number }[]>;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

class Backend {
  db: DB;
  private sockets = new Map<string, Set<LocalSocket>>();
  private online = new Map<string, { online: boolean; location: LatLng; since?: number }>();
  private timers = new Map<string, ReturnType<typeof setTimeout>[]>();
  private genTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.db = this.load();
  }

  private load(): DB {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      /* storage blocked */
    }
    return { users: {}, tokens: {}, rides: {}, earnings: {} };
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.db));
    } catch {
      /* ignore */
    }
  }

  // ---------------- sockets ----------------
  attach(s: LocalSocket) {
    const set = this.sockets.get(s.user.id) ?? new Set();
    set.add(s);
    this.sockets.set(s.user.id, set);
  }
  detach(s: LocalSocket) {
    this.sockets.get(s.user.id)?.delete(s);
    if (s.user.role === 'captain' && !this.sockets.get(s.user.id)?.size) this.setOnline(s.user, false);
  }
  send(userId: string, ev: string, data: unknown) {
    this.sockets.get(userId)?.forEach((s) => s.deliver(ev, data));
  }
  view(r: Ride, viewer: User | undefined): Ride {
    if (!viewer || viewer.role === 'customer') return structuredClone(r);
    const mine = r.captain?.id === viewer.id;
    return { ...structuredClone(r), otp: '', customerPhone: mine ? r.customerPhone : `${r.customerPhone.slice(0, 2)}XXXXXX${r.customerPhone.slice(-2)}` };
  }
  emitRide(r: Ride) {
    r.updatedAt = Date.now();
    this.save();
    this.send(r.customerId, 'ride:update', this.view(r, undefined));
    if (r.captain) this.send(r.captain.id, 'ride:update', this.view(r, this.db.users[r.captain.id]));
  }
  clientEvent(user: User, ev: string, p: any) {
    if (ev === 'captain:online') this.setOnline(user, !!p?.online, p?.location);
    if (ev === 'captain:location' && p) {
      const st = this.online.get(user.id);
      if (st) st.location = p;
      const r = this.active(user.id, 'captain');
      if (r && ['accepted', 'arrived', 'started'].includes(r.status)) {
        r.captainLocation = p;
        this.send(r.customerId, 'ride:location', { rideId: r.id, location: p });
      }
    }
  }

  // ---------------- helpers ----------------
  later(id: string, ms: number, fn: () => void) {
    const t = setTimeout(fn, ms);
    this.timers.set(id, [...(this.timers.get(id) ?? []), t]);
  }
  stop(id: string) {
    (this.timers.get(id) ?? []).forEach(clearTimeout);
    this.timers.delete(id);
  }
  active(userId: string, role: Role) {
    const rides = Object.values(this.db.rides);
    const live = rides.find((r) => (role === 'customer' ? r.customerId === userId : r.captain?.id === userId) && !['completed', 'cancelled'].includes(r.status));
    if (live) return live;
    return rides.find((r) => r.status === 'completed' && r.paymentStatus === 'pending' && (role === 'customer' ? r.customerId === userId : r.captain?.id === userId && r.payment === 'cash'));
  }
  createUser(phone: string, role: Role, name?: string): User {
    const u: User = { id: rid(role === 'captain' ? 'cap' : 'usr'), role, phone, name: name || (role === 'captain' ? 'Captain' : 'Rider'), wallet: role === 'customer' ? 240 : 0, rating: role === 'captain' ? 4.9 : 4.8 };
    if (role === 'captain') {
      u.documents = { dl: 'verified', rc: 'verified', aadhaar: 'review', pan: 'pending', selfie: 'pending', bank: 'pending' };
      this.db.earnings[u.id] = [1180, 1460, 980, 1720, 1310, 1890].map((amount, i) => ({ date: dayKey(new Date(Date.now() - (6 - i) * 86400000)), amount, rides: Math.round(amount / 95), onlineMin: 300 + i * 25 }));
    }
    this.db.users[u.id] = u;
    return u;
  }
  addEarning(capId: string, amount: number) {
    const list = (this.db.earnings[capId] ??= []);
    const k = dayKey(new Date());
    let d = list.find((x) => x.date === k);
    if (!d) list.push((d = { date: k, amount: 0, rides: 0, onlineMin: 0 }));
    d.amount += amount;
    d.rides += 1;
  }
  complete(r: Ride) {
    r.status = 'completed';
    if (r.captain) this.addEarning(r.captain.id, r.quote.total + r.bonus);
    this.emitRide(r);
  }

  // ---------------- demo captain (customer app) ----------------
  bot(): User {
    let b = Object.values(this.db.users).find((u) => u.phone === '0000000001');
    if (!b) {
      b = this.createUser('0000000001', 'captain', 'Rahul Kumar');
      b.phone = '9810012345';
      b.rating = 4.9;
    }
    return b;
  }
  scheduleBot(r: Ride) {
    this.later(r.id, 5500, () => {
      const ride = this.db.rides[r.id];
      if (!ride || ride.status !== 'searching') return;
      const b = this.bot();
      const [model, plate] = BOT_PLATES[ride.vehicle];
      b.vehicle = { type: ride.vehicle, model, color: 'Black', plate };
      const start = offsetKm(ride.pickup, 1.1, 135);
      ride.captain = { id: b.id, name: b.name, phone: b.phone, rating: b.rating, rides: 2340, vehicle: b.vehicle };
      ride.captainLocation = start;
      ride.status = 'accepted';
      this.emitRide(ride);
      this.drive(ride.id, curvedPath(start, ride.pickup, 16), 'accepted', () => {
        const x = this.db.rides[r.id];
        if (!x || x.status !== 'accepted') return;
        x.status = 'arrived';
        this.emitRide(x);
        this.later(r.id, 6000, () => {
          const y = this.db.rides[r.id];
          if (!y || y.status !== 'arrived') return;
          y.status = 'started';
          this.emitRide(y);
          this.drive(r.id, curvedPath(y.pickup, y.drop, 24), 'started', () => {
            const z = this.db.rides[r.id];
            if (!z || z.status !== 'started') return;
            this.complete(z);
            this.watchCash(z.id, 0);
          });
        });
      });
    });
  }
  drive(id: string, path: LatLng[], status: Ride['status'], done: () => void) {
    path.forEach((p, i) =>
      this.later(id, 1000 * (i + 1), () => {
        const r = this.db.rides[id];
        if (!r || r.status !== status) return;
        r.captainLocation = p;
        this.send(r.customerId, 'ride:location', { rideId: id, location: p });
        if (i === path.length - 1) done();
      }),
    );
  }
  watchCash(id: string, n: number) {
    if (n > 200) return;
    this.later(id, 1000, () => {
      const r = this.db.rides[id];
      if (!r || r.paymentStatus === 'paid') return this.stop(id);
      if (r.payment === 'cash') {
        this.later(id, 2500, () => {
          const x = this.db.rides[id];
          if (x && x.paymentStatus === 'pending') {
            x.paymentStatus = 'paid';
            this.emitRide(x);
          }
          this.stop(id);
        });
      } else this.watchCash(id, n + 1);
    });
  }

  // ---------------- demo riders (captain app) ----------------
  setOnline(user: User, on: boolean, loc?: LatLng) {
    const st = this.online.get(user.id) ?? { online: false, location: loc ?? DEFAULT_LOCATION };
    if (loc) st.location = loc;
    if (on && !st.online) st.since = Date.now();
    if (!on && st.online && st.since) {
      const list = (this.db.earnings[user.id] ??= []);
      const k = dayKey(new Date());
      let d = list.find((x) => x.date === k);
      if (!d) list.push((d = { date: k, amount: 0, rides: 0, onlineMin: 0 }));
      d.onlineMin += Math.round((Date.now() - st.since) / 60000);
      st.since = undefined;
      this.save();
    }
    st.online = on;
    this.online.set(user.id, st);
    if (this.genTimer) clearInterval(this.genTimer);
    this.genTimer = null;
    if (on) {
      setTimeout(() => this.generate(user.id), 4000);
      this.genTimer = setInterval(() => this.generate(user.id), 16000);
    }
  }
  generate(capId: string) {
    const st = this.online.get(capId);
    const cap = this.db.users[capId];
    if (!st?.online || !cap?.vehicle || this.active(capId, 'captain')) return;
    if (Object.values(this.db.rides).some((r) => r.status === 'searching' && r.customerId.startsWith('demo_'))) return;
    const pickupPt = offsetKm(st.location, 0.6 + Math.random(), Math.random() * 360);
    const near = PRESET_PLACES.reduce((a, b) => (haversineKm(pickupPt, a) < haversineKm(pickupPt, b) ? a : b));
    const pickup = { name: haversineKm(pickupPt, near) < 1.5 ? near.name : 'Market Road', address: near.address, ...pickupPt };
    const maxKm = vehicleById(cap.vehicle.type === 'parcel' ? 'parcel' : cap.vehicle.type).maxKm ?? 25;
    const drops = PRESET_PLACES.filter((p) => { const k = roadDistanceKm(pickup, p); return k > 2 && k < maxKm; });
    const drop = drops.length ? pick(drops) : { ...PRESET_PLACES[8] };
    const vehicle = cap.vehicle.type;
    const spec = vehicleById(vehicle);
    const q = quoteFor(vehicle, pickup, drop);
    const name = pick(RIDER_NAMES);
    const now = Date.now();
    const r: Ride = {
      id: rid('ride'), kind: spec.kind, customerId: `demo_${name}`, customerName: name, customerPhone: '98' + String(Math.floor(10000000 + Math.random() * 89999999)), customerRating: 4.6 + Math.round(Math.random() * 4) / 10,
      pickup, drop, vehicle, quote: q, payment: pick<PaymentMethod>(['upi', 'cash', 'upi']), paymentStatus: 'pending', status: 'searching', otp: '1235',
      bonus: q.distanceKm > 15 ? 20 : 0, parcel: spec.kind === 'parcel' ? { type: pick(['Documents', 'Khana', 'Kapde']) } : undefined, createdAt: now, updatedAt: now,
    };
    this.db.rides[r.id] = r;
    this.save();
    this.send(capId, 'ride:request', this.view(r, cap));
    // Request disappears if not accepted.
    this.later(r.id, 17000, () => {
      const x = this.db.rides[r.id];
      if (x && x.status === 'searching') {
        delete this.db.rides[r.id];
        this.send(capId, 'ride:taken', { rideId: r.id });
        this.save();
      }
    });
  }
  demoRiderPays(r: Ride) {
    if (!r.customerId.startsWith('demo_') || r.payment === 'cash') return;
    this.later(r.id, 3000, () => {
      const x = this.db.rides[r.id];
      if (x && x.paymentStatus === 'pending') {
        x.paymentStatus = 'paid';
        x.rating = { stars: 5, tags: ['Polite'] };
        this.emitRide(x);
      }
    });
  }

  // ---------------- HTTP-like API ----------------
  async handle(method: string, path: string, body: any, token: string | null): Promise<any> {
    await wait(120 + Math.random() * 180);
    const user = token ? this.db.users[this.db.tokens[token]] : undefined;
    const need = (role?: Role) => {
      if (!user) throw new LocalError(401, 'Login zaroori hai');
      if (role && user.role !== role) throw new LocalError(403, 'Is action ki permission nahi hai');
      return user;
    };
    const ride = (id: string) => {
      const r = this.db.rides[id];
      if (!r) throw new LocalError(404, 'Ride nahi mili');
      return r;
    };
    const out = (r: Ride) => ({ ride: this.view(r, user) });
    const m = path.match(/^\/api\/rides\/([^/]+)\/([a-z-]+)$/);
    const key = `${method} ${m ? `/api/rides/:id/${m[2]}` : path.startsWith('/api/rides/') && method === 'GET' ? '/api/rides/:id' : path.startsWith('/api/captain/documents/') ? '/api/captain/documents/:doc' : path}`;

    switch (key) {
      case 'GET /api/config':
        return { paymentMode: 'demo', razorpayKeyId: null, otpHint: OTP, coupons: COUPONS };
      case 'POST /api/auth/request-otp': {
        if (!PHONE_RE.test(String(body?.phone ?? ''))) throw new LocalError(400, 'Sahi 10-digit mobile number daaliye');
        return { ok: true };
      }
      case 'POST /api/auth/verify': {
        const phone = String(body?.phone ?? '');
        const role: Role = body?.role === 'captain' ? 'captain' : 'customer';
        if (!PHONE_RE.test(phone)) throw new LocalError(400, 'Sahi 10-digit mobile number daaliye');
        if (String(body?.otp) !== OTP) throw new LocalError(401, 'OTP galat hai, dobara try karein');
        const existing = Object.values(this.db.users).find((u) => u.phone === phone && u.role === role);
        const u = existing ?? this.createUser(phone, role);
        const t = rid('tok');
        this.db.tokens[t] = u.id;
        this.save();
        return { token: t, user: u, isNew: !existing };
      }
      case 'GET /api/me': {
        const u = need();
        const a = this.active(u.id, u.role);
        return { user: u, activeRide: a ? this.view(a, u) : null };
      }
      case 'PUT /api/me': {
        const u = need();
        if (body?.name !== undefined) {
          const n = String(body.name).trim();
          if (n.length < 2 || n.length > 40) throw new LocalError(400, 'Naam 2–40 letters ka hona chahiye');
          u.name = n;
        }
        if (body?.vehicle !== undefined) {
          if (u.role !== 'captain') throw new LocalError(403, 'Sirf captain vehicle set kar sakte hain');
          const v = body.vehicle;
          if (!v || !COMPATIBLE[v.type as VehicleId]) throw new LocalError(400, 'Vehicle type sahi nahi hai');
          const plate = String(v.plate ?? '').toUpperCase().trim();
          if (plate.length < 6) throw new LocalError(400, 'Vehicle number sahi daaliye');
          u.vehicle = { type: v.type, model: String(v.model ?? '').trim() || vehicleById(v.type).name, color: String(v.color ?? 'Black'), plate };
        }
        this.save();
        return { user: u };
      }
      case 'POST /api/captain/documents/:doc': {
        const u = need('captain');
        const doc = path.split('/').pop()!;
        if (!u.documents || !(doc in u.documents)) throw new LocalError(404, 'Document nahi mila');
        u.documents[doc] = 'review';
        this.save();
        return { user: u };
      }
      case 'POST /api/wallet/add': {
        const u = need('customer');
        const a = Number(body?.amount);
        if (!Number.isInteger(a) || a < 10 || a > 10000) throw new LocalError(400, '₹10 se ₹10,000 tak add kar sakte hain');
        u.wallet += a;
        this.save();
        return { user: u };
      }
      case 'POST /api/rides/quote':
        need('customer');
        return { quotes: quotesFor(body?.kind === 'parcel' ? 'parcel' : 'ride', body.pickup, body.drop, body?.coupon) };
      case 'POST /api/rides': {
        const u = need('customer');
        if (this.active(u.id, 'customer')) throw new LocalError(409, 'Aapki ek ride pehle se chal rahi hai');
        const { pickup, drop } = body ?? {};
        const vehicle = body?.vehicle as VehicleId;
        if (!pickup || !drop) throw new LocalError(400, 'Pickup aur drop chunein');
        if (!COMPATIBLE[vehicle]) throw new LocalError(400, 'Vehicle chunein');
        if (roadDistanceKm(pickup, drop) < 0.3) throw new LocalError(400, 'Pickup aur drop bahut paas hain');
        const spec = vehicleById(vehicle);
        const q = quoteFor(vehicle, pickup, drop, body?.coupon);
        if (spec.maxKm && q.distanceKm > spec.maxKm) throw new LocalError(400, `${spec.name} sirf ${spec.maxKm} km tak jaata hai`);
        const payment: PaymentMethod = ['upi', 'card', 'wallet', 'cash'].includes(body?.payment) ? body.payment : 'upi';
        if (payment === 'wallet' && u.wallet < q.total) throw new LocalError(400, 'Wallet balance kam hai');
        const now = Date.now();
        const r: Ride = {
          id: rid('ride'), kind: spec.kind, customerId: u.id, customerName: u.name, customerPhone: u.phone, customerRating: u.rating, pickup, drop, vehicle, quote: q, payment,
          paymentStatus: 'pending', status: 'searching', otp: String(1000 + Math.floor(Math.random() * 9000)), bonus: q.distanceKm > 15 ? 20 : 0,
          parcel: spec.kind === 'parcel' ? { type: String(body?.parcel?.type ?? 'Other'), note: String(body?.parcel?.note ?? '') } : undefined, createdAt: now, updatedAt: now,
        };
        this.db.rides[r.id] = r;
        this.save();
        this.scheduleBot(r);
        return out(r);
      }
      case 'GET /api/rides': {
        const u = need();
        return { rides: Object.values(this.db.rides).filter((r) => r.customerId === u.id || r.captain?.id === u.id).sort((a, b) => b.createdAt - a.createdAt).map((r) => this.view(r, u)) };
      }
      case 'GET /api/rides/:id':
        need();
        return out(ride(path.split('/').pop()!));
      case 'POST /api/rides/:id/cancel': {
        const u = need();
        const r = ride(m![1]);
        if (!['searching', 'accepted', 'arrived'].includes(r.status)) throw new LocalError(409, 'Ride shuru hone ke baad cancel nahi ho sakti');
        this.stop(r.id);
        if (r.captain?.id === u.id) {
          r.status = 'cancelled';
          r.cancelReason = 'Aapne ride cancel ki';
          this.emitRide(r);
        } else {
          r.status = 'cancelled';
          r.cancelReason = String(body?.reason ?? 'Customer ne cancel kiya');
          this.emitRide(r);
        }
        return out(r);
      }
      case 'POST /api/rides/:id/accept': {
        const u = need('captain');
        const r = ride(m![1]);
        if (r.status !== 'searching') throw new LocalError(409, 'Ye ride kisi aur captain ne le li');
        if (!u.vehicle) throw new LocalError(400, 'Pehle vehicle details bharein');
        this.stop(r.id);
        r.captain = { id: u.id, name: u.name, phone: u.phone, rating: u.rating, rides: 1200, vehicle: u.vehicle };
        r.captainLocation = this.online.get(u.id)?.location;
        r.status = 'accepted';
        this.emitRide(r);
        return out(r);
      }
      case 'POST /api/rides/:id/arrive': {
        const u = need('captain');
        const r = ride(m![1]);
        if (r.captain?.id !== u.id || r.status !== 'accepted') throw new LocalError(409, 'Ride is stage mein nahi hai');
        r.status = 'arrived';
        this.emitRide(r);
        return out(r);
      }
      case 'POST /api/rides/:id/start': {
        const u = need('captain');
        const r = ride(m![1]);
        if (r.captain?.id !== u.id || r.status !== 'arrived') throw new LocalError(409, 'Pehle pickup par pahunchein');
        if (String(body?.otp) !== r.otp) throw new LocalError(400, 'Ride OTP galat hai (demo rider ka OTP 1235 hai)');
        r.status = 'started';
        this.emitRide(r);
        return out(r);
      }
      case 'POST /api/rides/:id/complete': {
        const u = need('captain');
        const r = ride(m![1]);
        if (r.captain?.id !== u.id || r.status !== 'started') throw new LocalError(409, 'Ride abhi shuru nahi hui');
        this.complete(r);
        this.demoRiderPays(r);
        return out(r);
      }
      case 'POST /api/rides/:id/cash-collected': {
        const u = need('captain');
        const r = ride(m![1]);
        if (r.captain?.id !== u.id || r.status !== 'completed') throw new LocalError(409, 'Ride abhi complete nahi hui');
        if (r.payment !== 'cash') throw new LocalError(409, 'Rider online payment kar raha hai');
        r.paymentStatus = 'paid';
        this.emitRide(r);
        return out(r);
      }
      case 'POST /api/rides/:id/rate': {
        need('customer');
        const r = ride(m![1]);
        const stars = Number(body?.stars);
        if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new LocalError(400, 'Rating 1 se 5 ke beech dein');
        r.rating = { stars, tags: Array.isArray(body?.tags) ? body.tags.slice(0, 6) : [] };
        this.save();
        return out(r);
      }
      case 'POST /api/payments/order':
      case 'POST /api/payments/verify':
      case 'POST /api/payments/wallet':
      case 'POST /api/payments/cash': {
        const u = need('customer');
        const r = ride(body?.rideId);
        if (r.customerId !== u.id) throw new LocalError(403, 'Ye ride aapki nahi hai');
        if (r.status !== 'completed') throw new LocalError(409, 'Ride complete hone ke baad pay karein');
        if (r.paymentStatus === 'paid') throw new LocalError(409, 'Payment ho chuka hai');
        if (path.endsWith('order')) return { order: { mode: 'demo', orderId: `demo_${r.id}`, amount: r.quote.total * 100, currency: 'INR' }, prefill: { contact: u.phone, name: u.name } };
        if (path.endsWith('cash')) {
          r.payment = 'cash';
          this.emitRide(r);
          return out(r);
        }
        if (path.endsWith('wallet')) {
          if (u.wallet < r.quote.total) throw new LocalError(400, 'Wallet balance kam hai');
          u.wallet -= r.quote.total;
          r.payment = 'wallet';
        } else r.payment = body?.method === 'card' ? 'card' : 'upi';
        r.paymentStatus = 'paid';
        this.stop(r.id);
        this.emitRide(r);
        return { ...out(r), user: u };
      }
      case 'GET /api/captain/stats': {
        const u = need('captain');
        const hist = this.db.earnings[u.id] ?? [];
        const days = [...Array(7)].map((_, i) => {
          const d = new Date(Date.now() - (6 - i) * 86400000);
          const e = hist.find((x) => x.date === dayKey(d));
          return { date: dayKey(d), label: d.toLocaleDateString('en-IN', { weekday: 'short' }), amount: e?.amount ?? 0, rides: e?.rides ?? 0 };
        });
        const st = this.online.get(u.id);
        const today = days[6];
        const onlineMin = (hist.find((x) => x.date === today.date)?.onlineMin ?? 0) + (st?.online && st.since ? Math.round((Date.now() - st.since) / 60000) : 0);
        const week = days.reduce((s, d) => s + d.amount, 0);
        const wr = days.reduce((s, d) => s + d.rides, 0);
        const cash = Object.values(this.db.rides).filter((r) => r.captain?.id === u.id && r.payment === 'cash' && r.paymentStatus === 'paid').reduce((s, r) => s + r.quote.total, 0);
        return {
          today: { amount: today.amount, rides: today.rides, onlineMin },
          week: { amount: week, rides: wr, perRide: wr ? Math.round(week / wr) : 0, days },
          month: { amount: Math.round(week * 4.2) },
          walletBalance: Math.max(0, week - cash),
          cashCollected: cash,
          incentive: { target: 18, done: Math.min(18, today.rides), bonus: 150 },
        };
      }
    }
    throw new LocalError(404, 'Not found');
  }
}

let backend: Backend | null = null;
export const localBackend = () => (backend ??= new Backend());

/** Minimal socket.io-compatible client bound to the local backend. */
export class LocalSocket {
  private h = new Map<string, Set<Handler>>();
  connected = false;
  constructor(public user: User) {
    localBackend().attach(this);
    setTimeout(() => {
      this.connected = true;
      this.deliver('connect', undefined);
    }, 30);
  }
  on(ev: string, fn: Handler) {
    if (!this.h.has(ev)) this.h.set(ev, new Set());
    this.h.get(ev)!.add(fn);
    return this;
  }
  off(ev: string, fn?: Handler) {
    if (fn) this.h.get(ev)?.delete(fn);
    else this.h.delete(ev);
    return this;
  }
  emit(ev: string, data?: unknown) {
    setTimeout(() => localBackend().clientEvent(this.user, ev, data), 0);
    return this;
  }
  deliver(ev: string, data: unknown) {
    setTimeout(() => this.h.get(ev)?.forEach((fn) => fn(data)), 0);
  }
  close() {
    this.connected = false;
    localBackend().detach(this);
  }
}
