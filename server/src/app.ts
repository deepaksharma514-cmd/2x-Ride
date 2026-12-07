import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { createServer, type Server as HttpServer } from 'node:http';
import { Server as IOServer } from 'socket.io';
import { Store, dayKey } from './store';
import { Payments, verifyWebhook } from './payments';
import { Simulator } from './simulator';
import { quoteFor, quotesFor, vehicleById, COUPONS } from '../../shared/src/lib/pricing';
import { roadDistanceKm } from '../../shared/src/lib/geo';
import type { CaptainPublic, LatLng, PaymentMethod, Place, Ride, Role, User, VehicleId } from '../../shared/src/lib/types';

export interface AppOptions {
  otpCode?: string;
  simulator?: boolean;
  simSpeed?: number;
  payments?: Payments;
}

type AuthedRequest = Request & { user: User };

const PHONE_RE = /^[6-9]\d{9}$/;
const VEHICLE_IDS: VehicleId[] = ['bike', 'auto', 'erick', 'cab', 'prime', 'suv', 'parcel', 'truck'];
const PAYMENT_METHODS: PaymentMethod[] = ['upi', 'card', 'wallet', 'cash'];
/** Which captain vehicles can serve which booking type. */
const COMPATIBLE: Record<VehicleId, VehicleId[]> = {
  bike: ['bike', 'parcel'], parcel: ['parcel', 'bike'], auto: ['auto'], erick: ['erick'],
  cab: ['cab', 'prime'], prime: ['prime'], suv: ['suv'], truck: ['truck'],
};
const IS_PROD = process.env.NODE_ENV === 'production';
/** Reserved account for the demo captain; fails phone validation so nobody can log in as it. */
export const BOT_PHONE = '0000000001';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
function parsePlace(p: any, label: string): Place {
  if (!p || !isNum(p.lat) || !isNum(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) {
    throw new HttpError(400, `${label} location sahi nahi hai`);
  }
  return { lat: p.lat, lng: p.lng, name: String(p.name ?? label).slice(0, 120), address: String(p.address ?? '').slice(0, 200) };
}

export function createApp(opts: AppOptions = {}) {
  const otpCode = opts.otpCode ?? process.env.OTP_CODE ?? '1235';
  const store = new Store();
  const payments = opts.payments ?? new Payments();
  const app = express();
  const httpServer: HttpServer = createServer(app);
  const io = new IOServer(httpServer, { cors: { origin: true, credentials: true } });

  app.use(cors({ origin: true }));

  // Razorpay webhook: marks a ride paid even if the app closed before /verify (set RAZORPAY_WEBHOOK_SECRET).
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const sig = String(req.headers['x-razorpay-signature'] ?? '');
    if (!secret || !verifyWebhook(req.body, sig, secret)) return res.status(400).json({ error: 'bad signature' });
    try {
      const evt = JSON.parse(req.body.toString());
      const pay = evt?.payload?.payment?.entity;
      if (evt?.event === 'payment.captured' && pay?.order_id) {
        const ride = [...store.rides.values()].find((r) => r.paymentOrderId === pay.order_id);
        if (ride && ride.paymentStatus !== 'paid' && pay.amount === ride.quote.total * 100) markPaid(ride, pay.method === 'card' ? 'card' : 'upi');
      }
    } catch {
      /* ignore malformed */
    }
    res.json({ ok: true });
  });

  app.use(express.json({ limit: '100kb' }));

  // ---------- helpers ----------
  const publicCaptain = (u: User): CaptainPublic => ({
    id: u.id,
    name: u.name,
    phone: u.phone,
    rating: u.rating,
    rides: 1200 + store.ridesFor(u.id).length,
    vehicle: u.vehicle ?? { type: 'bike', model: 'Honda Shine', color: 'Black', plate: 'UP16 AB 2041' },
  });

  /** Captains never see the ride OTP; the rider's phone is hidden until the ride is theirs. */
  const view = (ride: Ride, viewer?: User | { role: Role; id: string }): Ride => {
    if (!viewer || viewer.role === 'customer') {
      const { declinedBy: _d, paymentOrderId: _o, ...rest } = ride;
      return rest;
    }
    const { otp: _otp, declinedBy: _d, paymentOrderId: _o, ...rest } = ride;
    const mine = ride.captain?.id === viewer.id;
    return { ...rest, otp: '', customerPhone: mine ? ride.customerPhone : `${ride.customerPhone.slice(0, 2)}XXXXXX${ride.customerPhone.slice(-2)}` };
  };

  const emitRide = (ride: Ride) => {
    ride.updatedAt = Date.now();
    io.to(`user:${ride.customerId}`).emit('ride:update', view(ride));
    if (ride.captain) io.to(`user:${ride.captain.id}`).emit('ride:update', view(ride, { role: 'captain', id: ride.captain.id }));
  };

  const canServe = (captain: User | undefined, ride: Ride) => !!captain?.vehicle && (COMPATIBLE[ride.vehicle] ?? [ride.vehicle]).includes(captain.vehicle.type);

  const dispatch = (ride: Ride) => {
    store
      .onlineCaptains()
      .filter((id) => !store.activeRideFor(id) && !ride.declinedBy?.includes(id) && canServe(store.users.get(id), ride))
      .forEach((id) => io.to(`user:${id}`).emit('ride:request', view(ride, { role: 'captain', id })));
  };

  const simulatorBotId = () => simulator.botId;
  const simulator = new Simulator(store, {
    enabled: opts.simulator ?? process.env.SIMULATOR !== 'false',
    speed: opts.simSpeed ?? Number(process.env.SIM_SPEED ?? 1),
    emitRide,
    emitLocation: (ride) => io.to(`user:${ride.customerId}`).emit('ride:location', { rideId: ride.id, location: ride.captainLocation }),
    complete: (ride) => completeRide(ride),
    taken: (ride) => io.to('captains').emit('ride:taken', { rideId: ride.id, by: ride.captain?.id }),
  });

  function completeRide(ride: Ride) {
    ride.status = 'completed';
    if (ride.payment === 'cash' && ride.captain?.id !== simulatorBotId()) simulator.stop(ride.id);
    if (ride.captain) store.addEarning(ride.captain.id, ride.quote.total + ride.bonus);
    emitRide(ride);
  }

  const auth = (role?: Role) => (req: Request, _res: Response, next: NextFunction) => {
    const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
    const user = store.userByToken(token);
    if (!user) return next(new HttpError(401, 'Login zaroori hai'));
    if (role && user.role !== role) return next(new HttpError(403, 'Is action ki permission nahi hai'));
    (req as AuthedRequest).user = user;
    next();
  };

  const wrap = (fn: (req: AuthedRequest, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthedRequest, res)).catch(next);
  };

  const getRide = (id: string) => {
    const ride = store.rides.get(id);
    if (!ride) throw new HttpError(404, 'Ride nahi mili');
    return ride;
  };

  // ---------- config & auth ----------
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.get('/api/config', (_req, res) =>
    res.json({ paymentMode: payments.mode, razorpayKeyId: payments.publicKey ?? null, otpHint: process.env.NODE_ENV === 'production' ? null : otpCode, coupons: COUPONS }),
  );

  app.post('/api/auth/request-otp', wrap((req, res) => {
    const phone = String(req.body?.phone ?? '').replace(/\D/g, '');
    if (!PHONE_RE.test(phone)) throw new HttpError(400, 'Sahi 10-digit mobile number daaliye');
    // Plug an SMS provider (MSG91 / Twilio) here. For now the OTP is fixed.
    res.json({ ok: true, length: otpCode.length });
  }));

  app.post('/api/auth/verify', wrap((req, res) => {
    const phone = String(req.body?.phone ?? '').replace(/\D/g, '');
    const role: Role = req.body?.role === 'captain' ? 'captain' : 'customer';
    if (!PHONE_RE.test(phone)) throw new HttpError(400, 'Sahi 10-digit mobile number daaliye');
    if (phone === BOT_PHONE) throw new HttpError(403, 'Ye number reserved hai');
    if (String(req.body?.otp ?? '') !== otpCode) throw new HttpError(401, 'OTP galat hai, dobara try karein');
    const existing = store.findUserByPhone(phone, role);
    const user = existing ?? store.createUser(phone, role, req.body?.name);
    res.json({ token: store.issueToken(user.id), user, isNew: !existing });
  }));

  app.get('/api/me', auth(), wrap((req, res) => res.json({ user: req.user, activeRide: (() => { const r = store.activeRideFor(req.user.id, req.user.role); return r ? view(r, req.user) : null; })() })));

  app.put('/api/me', auth(), wrap((req, res) => {
    const { name, vehicle } = req.body ?? {};
    if (name !== undefined) {
      const n = String(name).trim();
      if (n.length < 2 || n.length > 40) throw new HttpError(400, 'Naam 2–40 letters ka hona chahiye');
      req.user.name = n;
    }
    if (vehicle !== undefined) {
      if (req.user.role !== 'captain') throw new HttpError(403, 'Sirf captain vehicle set kar sakte hain');
      if (!vehicle || typeof vehicle !== 'object' || !VEHICLE_IDS.includes(vehicle.type)) throw new HttpError(400, 'Vehicle type sahi nahi hai');
      const plate = String(vehicle.plate ?? '').toUpperCase().trim();
      if (plate.length < 6) throw new HttpError(400, 'Vehicle number sahi daaliye');
      req.user.vehicle = { type: vehicle.type, model: String(vehicle.model ?? '').trim() || vehicleById(vehicle.type).name, color: String(vehicle.color ?? 'Black'), plate };
    }
    res.json({ user: req.user });
  }));

  app.post('/api/captain/documents/:doc', auth('captain'), wrap((req, res) => {
    const docs = req.user.documents ?? {};
    if (!(req.params.doc in docs)) throw new HttpError(404, 'Document nahi mila');
    docs[req.params.doc] = 'review';
    req.user.documents = docs;
    res.json({ user: req.user });
  }));

  app.post('/api/wallet/add', auth('customer'), wrap((req, res) => {
    const amount = Number(req.body?.amount);
    if (!Number.isInteger(amount) || amount < 10 || amount > 10000) throw new HttpError(400, '₹10 se ₹10,000 tak add kar sakte hain');
    req.user.wallet += amount;
    res.json({ user: req.user });
  }));

  // ---------- rides ----------
  app.post('/api/rides/quote', auth('customer'), wrap((req, res) => {
    const pickup = parsePlace(req.body?.pickup, 'Pickup');
    const drop = parsePlace(req.body?.drop, 'Drop');
    const kind = req.body?.kind === 'parcel' ? 'parcel' : 'ride';
    res.json({ quotes: quotesFor(kind, pickup, drop, req.body?.coupon) });
  }));

  app.post('/api/rides', auth('customer'), wrap((req, res) => {
    if (store.activeRideFor(req.user.id, 'customer')) throw new HttpError(409, 'Aapki ek ride pehle se chal rahi hai');
    const pickup = parsePlace(req.body?.pickup, 'Pickup');
    const drop = parsePlace(req.body?.drop, 'Drop');
    const vehicle = req.body?.vehicle as VehicleId;
    if (!VEHICLE_IDS.includes(vehicle)) throw new HttpError(400, 'Vehicle chunein');
    const payment = (PAYMENT_METHODS.includes(req.body?.payment) ? req.body.payment : 'upi') as PaymentMethod;
    const spec = vehicleById(vehicle);
    if (roadDistanceKm(pickup, drop) < 0.3) throw new HttpError(400, 'Pickup aur drop bahut paas hain');
    const quote = quoteFor(vehicle, pickup, drop, req.body?.coupon);
    if (spec.maxKm && quote.distanceKm > spec.maxKm) throw new HttpError(400, `${spec.name} sirf ${spec.maxKm} km tak jaata hai`);
    if (payment === 'wallet' && req.user.wallet < quote.total) throw new HttpError(400, 'Wallet balance kam hai');
    const now = Date.now();
    const ride: Ride = {
      id: store.newId('ride'),
      kind: spec.kind,
      customerId: req.user.id,
      customerName: req.user.name,
      customerPhone: req.user.phone,
      customerRating: req.user.rating,
      pickup,
      drop,
      vehicle,
      quote,
      payment,
      paymentStatus: 'pending',
      status: 'searching',
      otp: store.newOtp(),
      bonus: quote.distanceKm > 15 ? 20 : 0,
      parcel: spec.kind === 'parcel' ? { type: String(req.body?.parcel?.type ?? 'Other').slice(0, 30), note: String(req.body?.parcel?.note ?? '').slice(0, 120) } : undefined,
      createdAt: now,
      updatedAt: now,
    };
    store.rides.set(ride.id, ride);
    dispatch(ride);
    simulator.schedule(ride);
    res.status(201).json({ ride });
  }));

  app.get('/api/rides', auth(), wrap((req, res) => res.json({ rides: store.ridesFor(req.user.id).map((r) => view(r, req.user)) })));

  app.get('/api/rides/:id', auth(), wrap((req, res) => {
    const ride = getRide(req.params.id);
    if (ride.customerId !== req.user.id && ride.captain?.id !== req.user.id && !(req.user.role === 'captain' && ride.status === 'searching')) {
      throw new HttpError(403, 'Ye ride aapki nahi hai');
    }
    res.json({ ride: view(ride, req.user) });
  }));

  app.post('/api/rides/:id/cancel', auth(), wrap((req, res) => {
    const ride = getRide(req.params.id);
    const isCustomer = ride.customerId === req.user.id;
    const isCaptain = ride.captain?.id === req.user.id;
    if (!isCustomer && !isCaptain) throw new HttpError(403, 'Ye ride aapki nahi hai');
    if (!['searching', 'accepted', 'arrived'].includes(ride.status)) throw new HttpError(409, 'Ride shuru hone ke baad cancel nahi ho sakti');
    simulator.stop(ride.id);
    if (isCaptain) {
      // Captain backed out: put the ride back in the queue for someone else.
      const old = ride.captain!.id;
      ride.declinedBy = [...(ride.declinedBy ?? []), old];
      ride.captain = undefined;
      ride.captainLocation = undefined;
      ride.status = 'searching';
      io.to(`user:${old}`).emit('ride:update', { ...view(ride, { role: 'captain', id: old }), status: 'cancelled', cancelReason: 'Aapne ride cancel ki' });
      emitRide(ride);
      dispatch(ride);
      simulator.schedule(ride);
    } else {
      ride.status = 'cancelled';
      ride.cancelReason = String(req.body?.reason ?? 'Customer ne cancel kiya').slice(0, 80);
      emitRide(ride);
      io.to('captains').emit('ride:taken', { rideId: ride.id });
    }
    res.json({ ride: view(ride, req.user) });
  }));

  app.post('/api/rides/:id/accept', auth('captain'), wrap((req, res) => {
    const ride = getRide(req.params.id);
    if (!req.user.vehicle) throw new HttpError(400, 'Pehle vehicle details bharein');
    if (ride.status !== 'searching') throw new HttpError(409, 'Ye ride kisi aur captain ne le li');
    if (!store.captains.get(req.user.id)?.online) throw new HttpError(409, 'Ride lene ke liye online hon');
    if (!canServe(req.user, ride)) throw new HttpError(403, 'Aapki gaadi is ride type ke liye nahi hai');
    const mine = store.activeRideFor(req.user.id, 'captain');
    if (mine) throw new HttpError(409, 'Pehle current ride poori karein');
    simulator.stop(ride.id);
    ride.captain = publicCaptain(req.user);
    ride.captainLocation = store.captains.get(req.user.id)?.location;
    ride.status = 'accepted';
    emitRide(ride);
    io.to('captains').emit('ride:taken', { rideId: ride.id, by: req.user.id });
    res.json({ ride: view(ride, req.user) });
  }));

  const captainRide = (req: AuthedRequest) => {
    const ride = getRide(req.params.id);
    if (ride.captain?.id !== req.user.id) throw new HttpError(403, 'Ye ride aapki nahi hai');
    return ride;
  };

  app.post('/api/rides/:id/arrive', auth('captain'), wrap((req, res) => {
    const ride = captainRide(req);
    if (ride.status !== 'accepted') throw new HttpError(409, 'Ride is stage mein nahi hai');
    ride.status = 'arrived';
    emitRide(ride);
    res.json({ ride: view(ride, req.user) });
  }));

  app.post('/api/rides/:id/start', auth('captain'), wrap((req, res) => {
    const ride = captainRide(req);
    if (ride.status !== 'arrived') throw new HttpError(409, 'Pehle pickup par pahunchein');
    if (String(req.body?.otp ?? '') !== ride.otp) throw new HttpError(400, 'Ride OTP galat hai');
    ride.status = 'started';
    emitRide(ride);
    res.json({ ride: view(ride, req.user) });
  }));

  app.post('/api/rides/:id/complete', auth('captain'), wrap((req, res) => {
    const ride = captainRide(req);
    if (ride.status !== 'started') throw new HttpError(409, 'Ride abhi shuru nahi hui');
    completeRide(ride);
    res.json({ ride: view(ride, req.user) });
  }));

  app.post('/api/rides/:id/cash-collected', auth('captain'), wrap((req, res) => {
    const ride = captainRide(req);
    if (ride.status !== 'completed') throw new HttpError(409, 'Ride abhi complete nahi hui');
    if (ride.payment !== 'cash') throw new HttpError(409, 'Rider online payment kar raha hai');
    if (ride.paymentStatus === 'paid') throw new HttpError(409, 'Payment ho chuka hai');
    ride.paymentStatus = 'paid';
    simulator.stop(ride.id);
    emitRide(ride);
    res.json({ ride: view(ride, req.user) });
  }));

  app.post('/api/rides/:id/rate', auth('customer'), wrap((req, res) => {
    const ride = getRide(req.params.id);
    if (ride.customerId !== req.user.id) throw new HttpError(403, 'Ye ride aapki nahi hai');
    if (ride.status !== 'completed') throw new HttpError(409, 'Ride complete hone ke baad rating dein');
    const stars = Number(req.body?.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new HttpError(400, 'Rating 1 se 5 ke beech dein');
    const tags = Array.isArray(req.body?.tags) ? req.body.tags.map(String).slice(0, 6) : [];
    ride.rating = { stars, tags };
    emitRide(ride);
    res.json({ ride: view(ride, req.user) });
  }));

  // ---------- payments ----------
  const payableRide = (req: AuthedRequest) => {
    const ride = getRide(req.body?.rideId);
    if (ride.customerId !== req.user.id) throw new HttpError(403, 'Ye ride aapki nahi hai');
    if (ride.status !== 'completed') throw new HttpError(409, 'Ride complete hone ke baad pay karein');
    if (ride.paymentStatus === 'paid') throw new HttpError(409, 'Payment ho chuka hai');
    return ride;
  };

  const markPaid = (ride: Ride, method: PaymentMethod) => {
    ride.payment = method;
    ride.paymentStatus = 'paid';
    simulator.stop(ride.id);
    emitRide(ride);
  };

  app.post('/api/payments/order', auth('customer'), wrap(async (req, res) => {
    const ride = payableRide(req);
    if (payments.mode === 'demo' && IS_PROD) throw new HttpError(503, 'Online payment abhi uplabdh nahi hai');
    // Reuse the pending order so retries never create a second charge.
    const order = ride.paymentOrderId && ride.paymentOrderMode === payments.mode
      ? { mode: payments.mode, orderId: ride.paymentOrderId, amount: ride.quote.total * 100, currency: 'INR' as const, keyId: payments.publicKey }
      : await payments.createOrder(ride.quote.total, ride.id);
    ride.paymentOrderId = order.orderId;
    ride.paymentOrderMode = order.mode;
    res.json({ order, prefill: { contact: req.user.phone, name: req.user.name } });
  }));

  app.post('/api/payments/verify', auth('customer'), wrap((req, res) => {
    const ride = payableRide(req);
    const method: PaymentMethod = req.body?.method === 'card' ? 'card' : 'upi';
    if (!ride.paymentOrderId || (payments.mode === 'razorpay' && req.body?.razorpay_order_id !== ride.paymentOrderId)) {
      throw new HttpError(400, 'Payment order is ride ka nahi hai');
    }
    if (payments.mode === 'demo') {
      if (IS_PROD || !req.body?.demo) throw new HttpError(400, 'Payment verify nahi hua');
    } else if (!payments.verify(req.body?.razorpay_order_id, req.body?.razorpay_payment_id, req.body?.razorpay_signature)) {
      throw new HttpError(400, 'Payment signature match nahi hua');
    }
    markPaid(ride, method);
    res.json({ ride: view(ride, req.user) });
  }));

  app.post('/api/payments/wallet', auth('customer'), wrap((req, res) => {
    const ride = payableRide(req);
    if (req.user.wallet < ride.quote.total) throw new HttpError(400, 'Wallet balance kam hai');
    req.user.wallet -= ride.quote.total;
    markPaid(ride, 'wallet');
    res.json({ ride: view(ride, req.user), user: req.user });
  }));

  app.post('/api/payments/cash', auth('customer'), wrap((req, res) => {
    const ride = payableRide(req);
    ride.payment = 'cash';
    emitRide(ride);
    res.json({ ride: view(ride, req.user) });
  }));

  // ---------- captain ----------
  app.get('/api/captain/stats', auth('captain'), wrap((req, res) => {
    const history = store.earnings.get(req.user.id) ?? [];
    const days = [...Array(7)].map((_, i) => {
      const d = new Date(Date.now() - (6 - i) * 86400000);
      const key = dayKey(d);
      const e = history.find((x) => x.date === key);
      return { date: key, label: d.toLocaleDateString('en-IN', { weekday: 'short' }), amount: e?.amount ?? 0, rides: e?.rides ?? 0 };
    });
    const today = days[6];
    const st = store.captains.get(req.user.id);
    const onlineMin = (history.find((x) => x.date === today.date)?.onlineMin ?? 0) + (st?.online && st.onlineSince ? Math.round((Date.now() - st.onlineSince) / 60000) : 0);
    const week = days.reduce((s, d) => s + d.amount, 0);
    const weekRides = days.reduce((s, d) => s + d.rides, 0);
    const cash = store.ridesFor(req.user.id).filter((r) => r.payment === 'cash' && r.paymentStatus === 'paid').reduce((s, r) => s + r.quote.total, 0);
    res.json({
      today: { amount: today.amount, rides: today.rides, onlineMin },
      week: { amount: week, rides: weekRides, perRide: weekRides ? Math.round(week / weekRides) : 0, days },
      month: { amount: Math.round(week * 4.2) },
      walletBalance: Math.max(0, week - cash),
      cashCollected: cash,
      incentive: { target: 18, done: Math.min(18, today.rides), bonus: 150 },
    });
  }));

  // ---------- errors ----------
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Server error, thodi der baad try karein' });
  });

  // ---------- sockets ----------
  io.use((socket, next) => {
    const user = store.userByToken(socket.handshake.auth?.token);
    if (!user) return next(new Error('unauthorized'));
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const user: User = socket.data.user;
    socket.join(`user:${user.id}`);
    if (user.role === 'captain') {
      socket.join('captains');
      socket.on('captain:online', (p: { online: boolean; location?: LatLng }) => {
        const st = store.captains.get(user.id) ?? { online: false };
        const wasOnline = st.online;
        const docsOk = !IS_PROD || (user.documents?.dl === 'verified' && user.documents?.rc === 'verified');
        st.online = !!p?.online && docsOk;
        if (p?.online && !docsOk) socket.emit('captain:blocked', { reason: 'Documents verify hone ke baad online ho payenge' });
        if (p?.location && isNum(p.location.lat) && isNum(p.location.lng)) st.location = p.location;
        if (st.online && !wasOnline) st.onlineSince = Date.now();
        if (!st.online && wasOnline && st.onlineSince) {
          const list = store.earnings.get(user.id) ?? [];
          const key = dayKey(new Date());
          const d = list.find((x) => x.date === key) ?? (list.push({ date: key, amount: 0, rides: 0, onlineMin: 0 }), list[list.length - 1]);
          d.onlineMin += Math.round((Date.now() - st.onlineSince) / 60000);
          store.earnings.set(user.id, list);
          st.onlineSince = undefined;
        }
        store.captains.set(user.id, st);
        if (st.online && !store.activeRideFor(user.id, 'captain')) {
          // Show requests that are already waiting.
          [...store.rides.values()]
            .filter((r) => r.status === 'searching' && !r.declinedBy?.includes(user.id) && canServe(user, r))
            .forEach((r) => socket.emit('ride:request', view(r, user)));
        }
      });
      socket.on('captain:location', (loc: LatLng) => {
        if (!loc || !isNum(loc.lat) || !isNum(loc.lng)) return;
        const st = store.captains.get(user.id) ?? { online: false };
        st.location = loc;
        store.captains.set(user.id, st);
        const ride = store.activeRideFor(user.id, 'captain');
        if (ride && ['accepted', 'arrived', 'started'].includes(ride.status)) {
          ride.captainLocation = loc;
          io.to(`user:${ride.customerId}`).emit('ride:location', { rideId: ride.id, location: loc });
        }
      });
      socket.on('disconnect', () => {
        const st = store.captains.get(user.id);
        if (st && io.sockets.adapter.rooms.get(`user:${user.id}`)?.size === undefined) st.online = false;
      });
    }
  });

  return { app, httpServer, io, store, simulator, payments };
}
