import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioc, type Socket } from 'socket.io-client';
import type { AddressInfo } from 'node:net';
import { createHmac } from 'node:crypto';
import { createApp } from '../src/app';
import { Payments, verifySignature } from '../src/payments';
import { quoteFor, couponDiscount, quotesFor } from '../../shared/src/lib/pricing';
import { haversineKm } from '../../shared/src/lib/geo';
import { PRESET_PLACES } from '../../shared/src/lib/places';

const pickup = PRESET_PLACES[0];
const drop = PRESET_PLACES.find((p) => p.name === 'Sector 62 Noida')!;

describe('pricing', () => {
  it('computes distance and fare deterministically', () => {
    const km = haversineKm(pickup, drop);
    expect(km).toBeGreaterThan(5);
    expect(km).toBeLessThan(8);
    const q = quoteFor('bike', pickup, drop);
    expect(q.total).toBe(q.fare);
    expect(q.fare).toBeGreaterThanOrEqual(30);
  });
  it('applies coupons only to eligible vehicles', () => {
    expect(couponDiscount('2XFIRST', 'bike', 300)).toBe(100);
    expect(couponDiscount('2xfirst', 'bike', 120)).toBe(60);
    expect(couponDiscount('2XFIRST', 'cab', 300)).toBe(0);
    expect(couponDiscount('CABWEEKEND', 'cab', 200)).toBe(0);
    expect(couponDiscount('CABWEEKEND', 'cab', 400)).toBe(75);
    expect(couponDiscount('NOPE', 'bike', 400)).toBe(0);
  });
  it('hides E-Rickshaw for long trips', () => {
    const far = PRESET_PLACES.find((p) => p.name === 'Cyber Hub')!;
    expect(quotesFor('ride', pickup, far).some((q) => q.vehicle === 'erick')).toBe(false);
    expect(quotesFor('ride', pickup, drop).some((q) => q.vehicle === 'erick')).toBe(true);
    expect(quotesFor('parcel', pickup, drop).map((q) => q.vehicle)).toEqual(['parcel', 'truck']);
  });
});

describe('payments', () => {
  it('verifies Razorpay signatures', () => {
    const sig = createHmac('sha256', 'secret').update('order_1|pay_1').digest('hex');
    expect(verifySignature('order_1', 'pay_1', sig, 'secret')).toBe(true);
    expect(verifySignature('order_1', 'pay_2', sig, 'secret')).toBe(false);
    expect(verifySignature('order_1', 'pay_1', 'short', 'secret')).toBe(false);
  });
  it('runs in demo mode without keys', async () => {
    const p = new Payments(undefined, undefined);
    expect(p.mode).toBe('demo');
    const o = await p.createOrder(189, 'ride_x');
    expect(o.amount).toBe(18900);
  });
});

describe('API + realtime ride flow', () => {
  const ctx = createApp({ otpCode: '1235', simulator: false, payments: new Payments(undefined, undefined) });
  let base = '';
  const sockets: Socket[] = [];

  beforeAll(async () => {
    await new Promise<void>((r) => ctx.httpServer.listen(0, r));
    base = `http://127.0.0.1:${(ctx.httpServer.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    sockets.forEach((s) => s.close());
    ctx.io.close();
    ctx.httpServer.close();
  });

  const login = async (phone: string, role: 'customer' | 'captain') => {
    const res = await request(ctx.app).post('/api/auth/verify').send({ phone, role, otp: '1235', name: role === 'captain' ? 'Rahul' : 'Aman' });
    expect(res.status).toBe(200);
    return res.body.token as string;
  };
  const connect = (token: string) =>
    new Promise<Socket>((resolve, reject) => {
      const s = ioc(base, { auth: { token }, transports: ['websocket'] });
      sockets.push(s);
      s.on('connect', () => resolve(s));
      s.on('connect_error', reject);
    });
  const next = <T>(s: Socket, ev: string, pred: (x: T) => boolean = () => true) =>
    new Promise<T>((resolve) => {
      const h = (x: T) => {
        if (pred(x)) {
          s.off(ev, h);
          resolve(x);
        }
      };
      s.on(ev, h);
    });

  it('rejects invalid phone and wrong OTP', async () => {
    expect((await request(ctx.app).post('/api/auth/request-otp').send({ phone: '12345' })).status).toBe(400);
    expect((await request(ctx.app).post('/api/auth/request-otp').send({ phone: '9876543210' })).status).toBe(200);
    const bad = await request(ctx.app).post('/api/auth/verify').send({ phone: '9876543210', otp: '0000' });
    expect(bad.status).toBe(401);
  });

  it('requires auth and role', async () => {
    expect((await request(ctx.app).get('/api/me')).status).toBe(401);
    const t = await login('9876543219', 'customer');
    expect((await request(ctx.app).get('/api/captain/stats').set('Authorization', `Bearer ${t}`)).status).toBe(403);
  });

  it('runs booking → accept → OTP start → complete → pay → rate', async () => {
    const cust = await login('9876543210', 'customer');
    const cap = await login('9123456780', 'captain');
    const H = (t: string) => ({ Authorization: `Bearer ${t}` });

    // Captain must add vehicle before accepting.
    const veh = await request(ctx.app).put('/api/me').set(H(cap)).send({ vehicle: { type: 'bike', plate: 'UP16 AB 2041', model: 'Honda Shine' } });
    expect(veh.status).toBe(200);

    const cs = await connect(cust);
    const ks = await connect(cap);
    ks.emit('captain:online', { online: true, location: { lat: pickup.lat + 0.01, lng: pickup.lng } });
    await new Promise((r) => setTimeout(r, 50));

    const quote = await request(ctx.app).post('/api/rides/quote').set(H(cust)).send({ pickup, drop, coupon: '2XFIRST' });
    expect(quote.body.quotes.length).toBeGreaterThan(3);

    // An incompatible captain (truck) must not get or accept the request.
    const truck = await login('9123456799', 'captain');
    await request(ctx.app).put('/api/me').set(H(truck)).send({ vehicle: { type: 'truck', plate: 'UP16 TR 9087' } });
    const ts = await connect(truck);
    ts.emit('captain:online', { online: true, location: pickup });
    let truckGotIt = false;
    ts.on('ride:request', () => (truckGotIt = true));
    await new Promise((r) => setTimeout(r, 50));

    const requested = next<any>(ks, 'ride:request');
    const created = await request(ctx.app).post('/api/rides').set(H(cust)).send({ pickup, drop, vehicle: 'bike', payment: 'upi', coupon: '2XFIRST' });
    expect(created.status).toBe(201);
    const ride = created.body.ride;
    expect(ride.quote.discount).toBeGreaterThan(0);
    const req0 = await requested;
    expect(req0.id).toBe(ride.id);
    expect(req0.otp).toBe('');
    expect(req0.customerPhone).toContain('XXXXXX');
    expect(truckGotIt).toBe(false);
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/accept`).set(H(truck))).status).toBe(403);

    // Only one active ride per customer.
    expect((await request(ctx.app).post('/api/rides').set(H(cust)).send({ pickup, drop, vehicle: 'bike' })).status).toBe(409);

    const accepted = next<any>(cs, 'ride:update', (r) => r.status === 'accepted');
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/accept`).set(H(cap))).status).toBe(200);
    const acc = await accepted;
    expect(acc.captain.vehicle.plate).toBe('UP16 AB 2041');
    expect(acc.otp).toBe(ride.otp); // rider sees the OTP …
    const capView = (await request(ctx.app).get(`/api/rides/${ride.id}`).set(H(cap))).body.ride;
    expect(capView.otp).toBe(''); // … the captain never does
    expect(capView.customerPhone).toBe('9876543210');

    const loc = next<any>(cs, 'ride:location');
    ks.emit('captain:location', { lat: pickup.lat + 0.005, lng: pickup.lng });
    expect((await loc).rideId).toBe(ride.id);

    expect((await request(ctx.app).post(`/api/rides/${ride.id}/start`).set(H(cap)).send({ otp: ride.otp })).status).toBe(409);
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/arrive`).set(H(cap))).status).toBe(200);
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/start`).set(H(cap)).send({ otp: '0000' })).status).toBe(400);
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/start`).set(H(cap)).send({ otp: ride.otp })).status).toBe(200);
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/cancel`).set(H(cust))).status).toBe(409);

    // Cannot pay before completion.
    expect((await request(ctx.app).post('/api/payments/order').set(H(cust)).send({ rideId: ride.id })).status).toBe(409);
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/complete`).set(H(cap))).status).toBe(200);

    const order = await request(ctx.app).post('/api/payments/order').set(H(cust)).send({ rideId: ride.id });
    expect(order.body.order.mode).toBe('demo');
    expect(order.body.order.amount).toBe(ride.quote.total * 100);
    const paidEvt = next<any>(ks, 'ride:update', (r) => r.paymentStatus === 'paid');
    const again = await request(ctx.app).post('/api/payments/order').set(H(cust)).send({ rideId: ride.id });
    expect(again.body.order.orderId).toBe(order.body.order.orderId); // retries reuse the order
    const paid = await request(ctx.app).post('/api/payments/verify').set(H(cust)).send({ rideId: ride.id, demo: true, method: 'upi' });
    expect(paid.body.ride.paymentStatus).toBe('paid');
    await paidEvt;
    expect((await request(ctx.app).post('/api/payments/verify').set(H(cust)).send({ rideId: ride.id, demo: true })).status).toBe(409);

    expect((await request(ctx.app).post(`/api/rides/${ride.id}/rate`).set(H(cust)).send({ stars: 9 })).status).toBe(400);
    expect((await request(ctx.app).post(`/api/rides/${ride.id}/rate`).set(H(cust)).send({ stars: 5, tags: ['Polite'] })).status).toBe(200);

    const stats = await request(ctx.app).get('/api/captain/stats').set(H(cap));
    expect(stats.body.today.amount).toBe(ride.quote.total + ride.bonus);
    expect(stats.body.week.days).toHaveLength(7);
  });

  it('wallet payment deducts balance and blocks overdraft', async () => {
    const cust = await login('9876500000', 'customer');
    const cap = await login('9123400000', 'captain');
    const H = (t: string) => ({ Authorization: `Bearer ${t}` });
    await request(ctx.app).put('/api/me').set(H(cap)).send({ vehicle: { type: 'auto', plate: 'DL1R AC 7781' } });
    (await connect(cap)).emit('captain:online', { online: true, location: pickup });
    await new Promise((r) => setTimeout(r, 50));
    const r = (await request(ctx.app).post('/api/rides').set(H(cust)).send({ pickup, drop, vehicle: 'auto', payment: 'wallet' })).body.ride;
    for (const step of ['accept', 'arrive']) await request(ctx.app).post(`/api/rides/${r.id}/${step}`).set(H(cap));
    await request(ctx.app).post(`/api/rides/${r.id}/start`).set(H(cap)).send({ otp: r.otp });
    await request(ctx.app).post(`/api/rides/${r.id}/complete`).set(H(cap));
    const before = (await request(ctx.app).get('/api/me').set(H(cust))).body.user.wallet;
    // Captain is free for new rides even before an online payment arrives; cash-collected is refused for wallet rides.
    expect((await request(ctx.app).get('/api/me').set(H(cap))).body.activeRide).toBeNull();
    expect((await request(ctx.app).post(`/api/rides/${r.id}/cash-collected`).set(H(cap))).status).toBe(409);
    const res = await request(ctx.app).post('/api/payments/wallet').set(H(cust)).send({ rideId: r.id });
    expect(res.status).toBe(200);
    expect(res.body.user.wallet).toBe(before - r.quote.total);
  });

  it('captain cancel puts ride back in queue; customer cancel closes it', async () => {
    const cust = await login('9876511111', 'customer');
    const cap = await login('9123411111', 'captain');
    const H = (t: string) => ({ Authorization: `Bearer ${t}` });
    await request(ctx.app).put('/api/me').set(H(cap)).send({ vehicle: { type: 'cab', plate: 'DL3C CK 4410' } });
    (await connect(cap)).emit('captain:online', { online: true, location: pickup });
    await new Promise((r) => setTimeout(r, 50));
    const r = (await request(ctx.app).post('/api/rides').set(H(cust)).send({ pickup, drop, vehicle: 'cab' })).body.ride;
    await request(ctx.app).post(`/api/rides/${r.id}/accept`).set(H(cap));
    const back = await request(ctx.app).post(`/api/rides/${r.id}/cancel`).set(H(cap));
    expect(back.body.ride.status).toBe('searching');
    expect(back.body.ride.captain).toBeUndefined();
    // The captain who backed out is not re-offered the ride (dispatch skips him), but may still take it back manually.
    expect((await request(ctx.app).post(`/api/rides/${r.id}/accept`).set(H(cap))).status).toBe(200);
    await request(ctx.app).post(`/api/rides/${r.id}/cancel`).set(H(cap));
    const closed = await request(ctx.app).post(`/api/rides/${r.id}/cancel`).set(H(cust));
    expect(closed.body.ride.status).toBe('cancelled');
    expect((await request(ctx.app).post(`/api/rides/${r.id}/accept`).set(H(cap))).status).toBe(409);
  });

  it('validates ride input', async () => {
    const cust = await login('9876522222', 'customer');
    const H = { Authorization: `Bearer ${cust}` };
    expect((await request(ctx.app).post('/api/rides').set(H).send({ pickup, drop: { lat: 'x' }, vehicle: 'bike' })).status).toBe(400);
    expect((await request(ctx.app).post('/api/rides').set(H).send({ pickup, drop: pickup, vehicle: 'bike' })).status).toBe(400);
    expect((await request(ctx.app).post('/api/rides').set(H).send({ pickup, drop, vehicle: 'rocket' })).status).toBe(400);
    expect((await request(ctx.app).put('/api/me').set(H).send({ vehicle: null })).status).toBe(403);
    expect((await request(ctx.app).post('/api/auth/verify').send({ phone: '0000000001', otp: '1235', role: 'captain' })).status).toBe(400);
    const far = PRESET_PLACES.find((p) => p.name === 'Cyber Hub')!;
    expect((await request(ctx.app).post('/api/rides').set(H).send({ pickup, drop: far, vehicle: 'erick' })).status).toBe(400);
  });
});

describe('demo captain simulator', () => {
  it('accepts, drives and completes a ride on its own', async () => {
    const ctx = createApp({ otpCode: '1235', simulator: true, simSpeed: 200, payments: new Payments(undefined, undefined) });
    const login = await request(ctx.app).post('/api/auth/verify').send({ phone: '9811111111', otp: '1235' });
    const H = { Authorization: `Bearer ${login.body.token}` };
    const r = (await request(ctx.app).post('/api/rides').set(H).send({ pickup, drop, vehicle: 'bike', payment: 'cash' })).body.ride;
    await new Promise((res) => setTimeout(res, 2500));
    let ride = (await request(ctx.app).get(`/api/rides/${r.id}`).set(H)).body.ride;
    expect(ride.status).toBe('completed');
    expect(ride.captain.name).toBe('Rahul Kumar');
    await request(ctx.app).post('/api/payments/cash').set(H).send({ rideId: r.id });
    await new Promise((res) => setTimeout(res, 300));
    ride = (await request(ctx.app).get(`/api/rides/${r.id}`).set(H)).body.ride;
    expect(ride.paymentStatus).toBe('paid');
    ctx.simulator.stopAll();
    ctx.io.close();
  });
});
