import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Navigate, useNavigate } from 'react-router-dom';
import { Img3D } from '@shared/ui/Img3D';
import { Icon } from '@shared/ui/Icon';
import { AnimatedCheck, Button, Modal, Page, Stars, useToast } from '@shared/ui/kit';
import { useSession } from '@shared/ui/session';
import { rupees, vehicleById } from '@shared/lib/pricing';
import type { PaymentMethod, Ride, User } from '@shared/lib/types';
import { PAYMENT_OPTIONS, paymentLabel } from '../data';
import { useRide } from '../state/ride';
import { payWithRazorpay, type OrderResponse } from '../payments';

const TAGS = ['Safe driving', 'Polite', 'On time', 'Clean vehicle', 'Good route'];

export function Pay() {
  const nav = useNavigate();
  const toast = useToast();
  const { api, user, setUser } = useSession();
  const { ride, setRide } = useRide();
  const [method, setMethod] = useState<PaymentMethod>(ride?.payment ?? 'upi');
  const [stars, setStars] = useState(5);
  const [tags, setTags] = useState<string[]>(['Safe driving']);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<OrderResponse | null>(null);
  const [demoStep, setDemoStep] = useState<'form' | 'processing'>('form');
  const [rated, setRated] = useState(false);

  const paid = ride?.paymentStatus === 'paid';
  const [changing, setChanging] = useState(false);
  const cashWaiting = ride?.payment === 'cash' && !paid && !changing && method === 'cash';

  useEffect(() => {
    if (paid && !rated && ride) {
      setRated(true);
      api.post(`/api/rides/${ride.id}/rate`, { stars, tags }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid]);

  if (!ride) return <Navigate to="/home" replace />;
  if (ride.status !== 'completed') return <Navigate to="/ride" replace />;

  const spec = vehicleById(ride.vehicle);
  const total = ride.quote.total;

  const finish = () => {
    setRide(null);
    nav('/home', { replace: true });
  };

  const pay = async () => {
    setBusy(true);
    try {
      if (method === 'wallet') {
        const r = await api.post<{ ride: Ride; user: User }>('/api/payments/wallet', { rideId: ride.id });
        setUser(r.user);
        setRide(r.ride);
      } else if (method === 'cash') {
        const r = await api.post<{ ride: Ride }>('/api/payments/cash', { rideId: ride.id });
        setRide(r.ride);
        setChanging(false);
      } else {
        const order = await api.post<OrderResponse>('/api/payments/order', { rideId: ride.id });
        if (order.order.mode === 'demo') {
          setDemoStep('form');
          setDemo(order);
        } else if (user) {
          setRide(await payWithRazorpay(api, ride, user, order, method));
        }
      }
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmDemo = async () => {
    setDemoStep('processing');
    await new Promise((r) => setTimeout(r, 1300));
    try {
      const r = await api.post<{ ride: Ride }>('/api/payments/verify', { rideId: ride.id, demo: true, method });
      setDemo(null);
      setRide(r.ride);
    } catch (e: any) {
      toast(e.message, 'error');
      setDemoStep('form');
    }
  };

  if (paid) {
    return (
      <Page>
        <div className="scroll stack gap-20" style={{ padding: 'calc(var(--safe-top) + 40px) 20px 24px', alignItems: 'center', textAlign: 'center' }}>
          <div style={{ position: 'relative', width: 220, display: 'flex', justifyContent: 'center' }}>
            <motion.span style={{ position: 'absolute', left: 0, top: 10 }} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25, type: 'spring' }}><Img3D name="party_popper" size={56} /></motion.span>
            <AnimatedCheck size={88} />
            <motion.span style={{ position: 'absolute', right: 0, top: 10, transform: 'scaleX(-1)' }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.35, type: 'spring' }}><Img3D name="sparkles" size={52} /></motion.span>
          </div>
          <motion.div className="stack gap-8" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <h1 className="t-h1">Payment ho gaya!</h1>
            <p className="t-body t-muted">{rupees(total)} · {paymentLabel(ride.payment)} · Shukriya 2xRide chunne ke liye</p>
          </motion.div>
          <motion.div className="card shadow stack gap-10" style={{ width: '100%', textAlign: 'left' }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
            <div className="row between t-sm"><span className="t-muted">Ride</span><span className="t-strong">{spec.name}</span></div>
            <div className="row between t-sm gap-12"><span className="t-muted shrink-0">Route</span><span className="t-strong ellipsis">{ride.pickup.name} → {ride.drop.name}</span></div>
            <div className="row between t-sm"><span className="t-muted">Captain</span><span className="t-strong">{ride.captain?.name}</span></div>
            <div className="row between t-sm"><span className="t-muted">Rating di</span><span className="row" style={{ gap: 1 }}>{Array.from({ length: stars }, (_, i) => <Icon key={i} name="star" size={14} stroke={1.5} color="#F59E0B" fill="#F59E0B" />)}</span></div>
            <div className="divider" />
            <div className="row between"><span className="t-h3">Total paid</span><span className="t-h2 t-brand">{rupees(total)}</span></div>
          </motion.div>
          <div style={{ flex: 1 }} />
          <Button onClick={finish} iconRight="arrow">Home par jaayein</Button>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="row gap-14 shrink-0" style={{ background: 'var(--brand-700)', color: '#fff', padding: 'calc(var(--safe-top) + 8px) 20px 52px' }}>
        <AnimatedCheck size={54} />
        <div className="stack gap-4 grow">
          <h1 className="t-h2">Aap pahunch gaye!</h1>
          <span className="t-sm ellipsis" style={{ color: 'var(--brand-200)' }}>{ride.drop.name} · {ride.quote.distanceKm} km</span>
        </div>
      </div>
      <div className="scroll stack gap-12" style={{ marginTop: -36, padding: '0 16px 12px', position: 'relative' }}>
        <div className="card shadow stack gap-10 t-sm">
          <div className="row between"><span className="t-muted">Ride fare · {spec.name}</span><span className="t-semi">{rupees(ride.quote.fare)}</span></div>
          {ride.quote.discount > 0 && <div className="row between"><span className="t-muted">Coupon {ride.quote.coupon}</span><span className="t-strong t-success">− {rupees(ride.quote.discount)}</span></div>}
          <div className="row between"><span className="t-muted">Taxes &amp; platform fee</span><span className="t-semi">{rupees(0)}</span></div>
          <div className="divider-dash" />
          <div className="row between"><span className="t-h3">Total</span><span style={{ fontSize: 26, fontWeight: 800, color: 'var(--brand-600)' }}>{rupees(total)}</span></div>
        </div>

        <div className="card stack gap-8">
          <h2 className="t-h3">Payment method</h2>
          {PAYMENT_OPTIONS.map((p) => {
            const on = method === p.id;
            const low = p.id === 'wallet' && (user?.wallet ?? 0) < total;
            return (
              <button key={p.id} type="button" className={`option ${on ? 'selected' : ''}`} style={{ padding: '8px 12px 8px 8px' }} onClick={() => setMethod(p.id)} disabled={low}>
                <span className="ic-tile" style={{ background: p.bg, width: 38, height: 38 }}><Icon name={p.icon} size={18} color={p.fg} /></span>
                <span className="stack grow gap-4">
                  <span className="t-body t-strong">{p.name}</span>
                  <span className={`t-sm ${low ? 't-danger' : 't-muted'}`}>{p.id === 'wallet' ? `Balance ${rupees(user?.wallet ?? 0)}${low ? ' · kam hai' : ''}` : p.sub}</span>
                </span>
                <span className={`radio ${on ? 'on' : ''}`} />
              </button>
            );
          })}
        </div>

        <div className="card stack gap-10" style={{ alignItems: 'center' }}>
          <h2 className="t-h3 center">{ride.captain?.name ?? 'Captain'} ke saath ride kaisi rahi?</h2>
          <Stars value={stars} onChange={setStars} />
          <div className="row gap-6" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {TAGS.map((t) => {
              const on = tags.includes(t);
              return (
                <button key={t} type="button" className={`chip ${on ? 'active' : ''}`} style={{ height: 34, fontSize: 12 }} onClick={() => setTags((x) => (on ? x.filter((y) => y !== t) : [...x, t]))} aria-pressed={on}>
                  {t}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div style={{ padding: '10px 16px var(--safe-bottom)', background: '#fff', borderTop: '1px solid var(--line)' }}>
        <AnimatePresence mode="wait">
          {cashWaiting ? (
            <motion.div key="cash" className="row gap-12 card tint" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <span className="spinner" style={{ width: 22, height: 22, borderRadius: '50%', border: '3px solid var(--brand-600)', borderRightColor: 'transparent', animation: 'spin .8s linear infinite' }} />
              <span className="t-body t-semi grow">Captain ko {rupees(total)} cash dein. Captain confirm karega…</span>
              <button type="button" className="btn btn-outline btn-sm btn-auto" onClick={() => { setChanging(true); setMethod('upi'); }}>Badlein</button>
            </motion.div>
          ) : (
            <motion.div key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Button onClick={pay} loading={busy}>{method === 'cash' ? `Cash ${rupees(total)} dunga` : `Pay ${rupees(total)} via ${paymentLabel(method)}`}</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Modal open={!!demo} onClose={() => demoStep === 'form' && setDemo(null)} title="2xRide Secure Pay">
        <div className="stack gap-14">
          <div className="row gap-8"><span className="pill pill-warn">DEMO MODE</span><span className="t-sm t-muted">Razorpay keys lagane par asli checkout khulega</span></div>
          <div className="card tint row between"><span className="t-body t-semi">Amount</span><span className="t-h2 t-brand">{rupees(total)}</span></div>
          {method === 'upi' ? (
            <div className="field">
              <label className="field-label" htmlFor="vpa">UPI ID</label>
              <div className="input-wrap"><input id="vpa" defaultValue={`${user?.phone ?? 'user'}@ybl`} /></div>
            </div>
          ) : (
            <div className="field">
              <label className="field-label" htmlFor="card">Card number</label>
              <div className="input-wrap"><input id="card" defaultValue="4111 1111 1111 1111" inputMode="numeric" /></div>
            </div>
          )}
          <AnimatePresence mode="wait">
            {demoStep === 'processing' ? (
              <motion.div key="p" className="row gap-12 card tint" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span className="spinner" style={{ width: 22, height: 22, borderRadius: '50%', border: '3px solid var(--brand-600)', borderRightColor: 'transparent', animation: 'spin .8s linear infinite' }} />
                <span className="t-body t-semi">Payment process ho raha hai…</span>
              </motion.div>
            ) : (
              <motion.div key="f" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Button onClick={confirmDemo} icon="shieldCheck">Pay {rupees(total)}</Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Modal>
    </Page>
  );
}
