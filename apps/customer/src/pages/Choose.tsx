import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Navigate, useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { BackButton, Button, Modal, Page, itemVariants, listVariants, useToast } from '@shared/ui/kit';
import { MapView } from '@shared/ui/MapView';
import { Vehicle } from '@shared/ui/Vehicle';
import { useSession } from '@shared/ui/session';
import { COUPONS, rupees, vehicleById } from '@shared/lib/pricing';
import { addMinutesLabel, formatMin } from '@shared/lib/geo';
import type { FareQuote } from '@shared/lib/types';
import { PAYMENT_OPTIONS, paymentLabel } from '../data';
import { isLive, useRide } from '../state/ride';

export function Choose() {
  const nav = useNavigate();
  const toast = useToast();
  const { api, user } = useSession();
  const { draft, setDraft, book, ride } = useRide();
  const [quotes, setQuotes] = useState<FareQuote[] | null>(null);
  const [err, setErr] = useState('');
  const [booking, setBooking] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const kind = draft.kind;

  useEffect(() => {
    if (!draft.pickup || !draft.drop) return;
    let live = true;
    setQuotes(null);
    setErr('');
    api
      .post<{ quotes: FareQuote[] }>('/api/rides/quote', { pickup: draft.pickup, drop: draft.drop, kind, coupon: draft.coupon || undefined })
      .then((r) => {
        if (!live) return;
        setQuotes(r.quotes);
        if (!draft.vehicle || !r.quotes.some((q) => q.vehicle === draft.vehicle)) setDraft({ vehicle: r.quotes[0]?.vehicle ?? null });
      })
      .catch((e) => live && setErr(e.message));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.pickup?.lat, draft.pickup?.lng, draft.drop?.lat, draft.drop?.lng, draft.coupon, kind, retry]);

  const selected = useMemo(() => quotes?.find((q) => q.vehicle === draft.vehicle) ?? quotes?.[0], [quotes, draft.vehicle]);

  if (isLive(ride)) return <Navigate to="/ride" replace />;
  if (!draft.pickup || !draft.drop) return <Navigate to="/search?field=drop" replace />;

  const doBook = async () => {
    if (!selected) return;
    if (draft.payment === 'wallet' && (user?.wallet ?? 0) < selected.total) {
      toast('Wallet balance kam hai, doosra payment chunein', 'error');
      setPayOpen(true);
      return;
    }
    setBooking(true);
    try {
      await book(selected.vehicle);
      nav('/ride', { replace: true });
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBooking(false);
    }
  };

  const couponValid = selected && draft.coupon && selected.discount > 0;

  return (
    <Page>
      <div className="map-area" style={{ height: 'min(250px, 30dvh)' }}>
        <MapView center={draft.pickup} pickup={draft.pickup} drop={draft.drop} route="pickup-drop" />
        <div className="map-overlay-top">
          <BackButton variant="white" />
          <button type="button" onClick={() => nav('/search?field=drop')} className="grow row gap-8" style={{ height: 44, borderRadius: 22, background: '#fff', boxShadow: 'var(--shadow-md)', border: 0, padding: '0 14px', cursor: 'pointer', overflow: 'hidden' }}>
            <span className="dot-pick" />
            <span className="t-sm t-strong ellipsis" style={{ maxWidth: '38%' }}>{draft.pickup.name}</span>
            <Icon name="arrow" size={14} color="var(--muted)" stroke={2.4} />
            <span className="dot-drop" />
            <span className="t-sm t-strong ellipsis grow" style={{ textAlign: 'left' }}>{draft.drop.name}</span>
          </button>
        </div>
      </div>

      <div className="sheet">
        <span className="sheet-handle" />
        <div className="row between" style={{ padding: '4px 16px 8px', gap: 12 }}>
          <h1 className="t-h2">{kind === 'parcel' ? 'Delivery chunein' : 'Ride chunein'}</h1>
          {selected && <span className="t-sm t-semi t-muted shrink-0">{selected.distanceKm} km · {formatMin(selected.durationMin)}</span>}
        </div>

        <div className="scroll" style={{ padding: '4px 16px 8px' }}>
          {err && (
            <div className="empty">
              <Icon name="info" size={32} color="var(--danger)" />
              <span>{err}</span>
              <Button size="sm" variant="soft" className="btn-auto" onClick={() => setRetry((n) => n + 1)}>Dobara try karein</Button>
            </div>
          )}
          {!quotes && !err && [0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 66, marginBottom: 8, borderRadius: 18 }} />)}
          {quotes && (
            <motion.div className="stack gap-8" variants={listVariants} initial="hidden" animate="show" role="radiogroup" aria-label="Vehicle">
              {quotes.map((q) => {
                const spec = vehicleById(q.vehicle);
                const on = q.vehicle === selected?.vehicle;
                return (
                  <motion.button key={q.vehicle} type="button" role="radio" aria-checked={on} variants={itemVariants} whileTap={{ scale: 0.98 }} className={`option ${on ? 'selected' : ''}`} onClick={() => setDraft({ vehicle: q.vehicle })}>
                    <span className="shrink-0" style={{ width: 72, display: 'flex', justifyContent: 'center' }}>
                      <motion.span animate={on ? { x: [0, 4, 0] } : { x: 0 }} transition={on ? { repeat: Infinity, duration: 1.2 } : {}}>
                        <Vehicle kind={q.vehicle} width={68} />
                      </motion.span>
                    </span>
                    <span className="stack grow gap-4">
                      <span className="row gap-6" style={{ flexWrap: 'wrap' }}>
                        <span className="t-h3">{spec.name}</span>
                        {spec.tag && <span className="pill pill-lime" style={{ fontSize: 10 }}>{spec.tag}</span>}
                      </span>
                      <span className="t-sm t-muted ellipsis">{spec.etaMin} min door · {spec.seats}</span>
                    </span>
                    <span className="stack shrink-0" style={{ alignItems: 'flex-end', gap: 2 }}>
                      <span className="t-price">{rupees(q.total)}</span>
                      {q.discount > 0 && <span className="t-sm t-strike">{rupees(q.fare)}</span>}
                    </span>
                  </motion.button>
                );
              })}
            </motion.div>
          )}
        </div>

        <div className="stack gap-10" style={{ padding: '10px 16px var(--safe-bottom)', borderTop: '1px solid var(--line)', background: '#fff' }}>
          <div className="row gap-10">
            <button type="button" className="chip grow" style={{ height: 44, borderRadius: 22, justifyContent: 'center' }} onClick={() => setPayOpen(true)}>
              <Icon name={PAYMENT_OPTIONS.find((p) => p.id === draft.payment)?.icon ?? 'card'} size={18} color="var(--success)" />
              {paymentLabel(draft.payment)}
              <Icon name="down" size={14} color="var(--muted)" />
            </button>
            <button type="button" className="chip" onClick={() => setCouponOpen(true)} style={{ height: 44, borderRadius: 22, borderStyle: 'dashed', borderColor: couponValid ? 'var(--success-solid)' : 'var(--brand-300)', background: couponValid ? 'var(--success-bg)' : '#fff', color: couponValid ? 'var(--success)' : 'var(--brand-600)', maxWidth: '50%' }}>
              <Icon name="tag" size={16} />
              <span className="ellipsis">{couponValid ? `${draft.coupon} applied` : 'Coupon lagayein'}</span>
            </button>
          </div>
          <Button onClick={doBook} loading={booking} disabled={!selected}>
            {selected ? `Book ${vehicleById(selected.vehicle).name} · ${rupees(selected.total)}` : 'Fare nikal rahe hain…'}
          </Button>
          {selected && <span className="t-xs t-muted center" style={{ fontWeight: 600 }}>Drop approx {addMinutesLabel(selected.durationMin + vehicleById(selected.vehicle).etaMin)} tak</span>}
        </div>
      </div>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Payment method">
        <div className="stack gap-8">
          {PAYMENT_OPTIONS.map((p) => {
            const on = draft.payment === p.id;
            return (
              <button key={p.id} type="button" className={`option ${on ? 'selected' : ''}`} style={{ padding: '10px 12px' }} onClick={() => { setDraft({ payment: p.id }); setPayOpen(false); }}>
                <span className="ic-tile" style={{ background: p.bg }}><Icon name={p.icon} size={20} color={p.fg} /></span>
                <span className="stack grow gap-4">
                  <span className="t-body t-strong">{p.name}</span>
                  <span className="t-sm t-muted">{p.id === 'wallet' ? `Balance ${rupees(user?.wallet ?? 0)}` : p.sub}</span>
                </span>
                <span className={`radio ${on ? 'on' : ''}`} />
              </button>
            );
          })}
        </div>
      </Modal>

      <Modal open={couponOpen} onClose={() => setCouponOpen(false)} title="Coupons">
        <div className="stack gap-10">
          {COUPONS.map((c) => {
            const ok = selected ? c.appliesTo.includes(selected.vehicle) : false;
            return (
              <div key={c.code} className="row card bordered gap-12" style={{ padding: 12, opacity: ok ? 1 : 0.55 }}>
                <span className="pill pill-soft" style={{ fontSize: 13, padding: '8px 10px' }}>{c.title}</span>
                <span className="stack grow gap-4">
                  <span className="t-body t-strong">{c.code}</span>
                  <span className="t-sm t-muted">{c.info}</span>
                </span>
                {draft.coupon === c.code ? (
                  <Button size="sm" variant="outline" className="btn-auto" onClick={() => { setDraft({ coupon: '' }); setCouponOpen(false); }}>Hatayein</Button>
                ) : (
                  <Button size="sm" className="btn-auto" disabled={!ok} onClick={() => { setDraft({ coupon: c.code }); setCouponOpen(false); toast(`${c.code} lag gaya`, 'success'); }}>Apply</Button>
                )}
              </div>
            );
          })}
        </div>
      </Modal>
    </Page>
  );
}
