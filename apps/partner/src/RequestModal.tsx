import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, RouteSummary } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { rupees, vehicleById } from '@shared/lib/pricing';
import { formatKm, haversineKm } from '@shared/lib/geo';
import { useCaptain } from './state/captain';

const SECONDS = 15;
const R = 25;
const C = 2 * Math.PI * R;

export function RequestModal() {
  const { requests, accept, decline, location, online, ride } = useCaptain();
  const req = online && !ride ? requests[0] : undefined;
  const [left, setLeft] = useState(SECONDS);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!req) return;
    setLeft(SECONDS);
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [req?.id]);

  useEffect(() => {
    if (req && left <= 0) decline(req.id);
  }, [left, req, decline]);

  const pickupKm = req ? haversineKm(location, req.pickup) * 1.3 : 0;

  return (
    <AnimatePresence>
      {req && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ justifyContent: 'flex-end', padding: '0 12px var(--safe-bottom)' }}>
          <motion.div
            key={req.id}
            role="alertdialog"
            aria-modal="true"
            aria-label="Nayi ride request"
            className="stack gap-14"
            style={{ background: '#fff', borderRadius: 28, padding: '18px 16px 16px', boxShadow: '0 -10px 40px rgba(30,22,56,.35)', marginBottom: 6 }}
            initial={{ y: 400, scale: 0.96 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 400 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            <div className="row gap-8" style={{ alignSelf: 'center', padding: '6px 14px', borderRadius: 16, background: 'var(--brand-900)', color: '#fff' }}>
              <motion.span animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1 }} style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--lime)' }} />
              <span className="t-sm t-strong">Nayi {req.kind === 'parcel' ? 'parcel' : 'ride'} request!</span>
            </div>
            <div className="row gap-12">
              <span className="shrink-0" style={{ position: 'relative', width: 60, height: 60 }}>
                <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true">
                  <circle cx="30" cy="30" r={R} fill="none" stroke="var(--brand-100)" strokeWidth="6" />
                  <motion.circle cx="30" cy="30" r={R} fill="none" stroke={left <= 5 ? 'var(--danger-solid)' : 'var(--brand-600)'} strokeWidth="6" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - Math.max(0, left) / SECONDS) }} transition={{ duration: 1, ease: 'linear' }} transform="rotate(-90 30 30)" />
                </svg>
                <span className="row" style={{ position: 'absolute', inset: 0, justifyContent: 'center', fontSize: 17, fontWeight: 800, color: left <= 5 ? 'var(--danger)' : 'var(--brand-600)' }} aria-live="polite">{Math.max(0, left)}s</span>
              </span>
              <span className="stack grow gap-4">
                <span className="t-sm t-semi t-muted">{vehicleById(req.vehicle).name} · {req.payment.toUpperCase()}</span>
                <span style={{ fontSize: 32, lineHeight: 1, fontWeight: 800 }}>{rupees(req.quote.total)}</span>
                {req.bonus > 0 && <span className="t-xs t-success">+ {rupees(req.bonus)} long-trip bonus</span>}
              </span>
              <Vehicle kind={req.vehicle} width={80} />
            </div>
            <div className="grid-3">
              {[
                ['Pickup', formatKm(pickupKm)],
                ['Trip', `${req.quote.distanceKm} km`],
                ['Rider', `★ ${req.customerRating.toFixed(1)}`],
              ].map(([k, v]) => (
                <div key={k} className="stack" style={{ borderRadius: 14, background: 'var(--brand-50)', padding: '8px 10px' }}>
                  <span className="t-xs t-muted">{k}</span>
                  <span className="t-h3">{v}</span>
                </div>
              ))}
            </div>
            <RouteSummary from={`${req.pickup.name}, ${req.pickup.address}`} to={`${req.drop.name}, ${req.drop.address}`} />
            {req.parcel && <span className="pill pill-warn" style={{ alignSelf: 'flex-start' }}>Parcel: {req.parcel.type}{req.parcel.note ? ` · ${req.parcel.note}` : ''}</span>}
            <div className="row gap-10">
              <Button variant="outline" className="btn-auto" style={{ width: 112 }} onClick={() => decline(req.id)}>Decline</Button>
              <Button
                variant="success"
                className="grow"
                iconRight="arrow"
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  await accept(req.id);
                  setBusy(false);
                }}
              >
                Accept
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
