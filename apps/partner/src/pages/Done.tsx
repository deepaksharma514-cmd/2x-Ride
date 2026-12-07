import { useState } from 'react';
import { Img3D } from '@shared/ui/Img3D';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AnimatedCheck, Button, Page, useToast } from '@shared/ui/kit';
import { rupees } from '@shared/lib/pricing';
import { useCaptain } from '../state/captain';

export function Done() {
  const nav = useNavigate();
  const toast = useToast();
  const { ride, setRide, action } = useCaptain();
  const [busy, setBusy] = useState(false);
  if (!ride || ride.status !== 'completed') return null; // RideRouter decides the screen; avoids racing it during page transitions

  const paid = ride.paymentStatus === 'paid';
  const cash = ride.payment === 'cash';
  const free = paid || !cash; // online payments settle with the rider directly
  const earn = ride.quote.total + ride.bonus;

  const collectCash = async () => {
    setBusy(true);
    try {
      await action('cash-collected');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <div className="scroll stack gap-18" style={{ padding: 'calc(var(--safe-top) + 30px) 20px 24px', gap: 18 }}>
        <div className="stack gap-8" style={{ alignItems: 'center', textAlign: 'center' }}>
          <AnimatedCheck size={76} />
          <h1 className="t-h1">Ride complete!</h1>
          <span className="t-sm t-muted">{ride.quote.distanceKm} km · {ride.customerName} · {ride.drop.name}</span>
        </div>

        <motion.div className="card dark stack gap-6" style={{ alignItems: 'center', padding: 20 }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <AnimatePresence mode="wait">
            <motion.span key={String(paid)} className="t-sm t-strong" style={{ color: 'var(--brand-300)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {paid ? `Rider ne ${ride.payment.toUpperCase()} se pay kiya` : cash ? 'Rider se cash lein' : 'Rider online pay karega · aapke wallet mein aayega'}
            </motion.span>
          </AnimatePresence>
          <span style={{ fontSize: 44, fontWeight: 800, color: 'var(--lime)' }}>{rupees(ride.quote.total)}</span>
          <span className={`pill ${paid ? 'pill-success' : 'pill-warn'}`} style={{ fontSize: 12, padding: '4px 10px' }}>{paid ? 'Payment received' : 'Payment pending'}</span>
        </motion.div>

        <div className="card stack gap-10 t-sm">
          <div className="row gap-10"><Img3D name="money_bag" size={40} /><h2 className="t-h3">Aapki kamai</h2></div>
          <div className="row between"><span className="t-muted">Trip fare</span><span className="t-semi">{rupees(ride.quote.total)}</span></div>
          {ride.bonus > 0 && <div className="row between"><span className="t-muted">Long-trip bonus</span><span className="t-strong t-success">+ {rupees(ride.bonus)}</span></div>}
          <div className="row between"><span className="t-muted">Platform fee</span><span className="t-semi">− {rupees(0)}</span></div>
          <div className="divider" />
          <div className="row between"><span className="t-h3">Total kamai</span><span className="t-h2 t-brand">{rupees(earn)}</span></div>
        </div>

        <div style={{ flex: 1 }} />
        {!paid && cash && (
          <Button variant="success" loading={busy} onClick={collectCash} icon="cash">
            {rupees(ride.quote.total)} cash mil gaya
          </Button>
        )}
        <Button
          onClick={() => {
            setRide(null);
            nav('/home', { replace: true });
          }}
          disabled={!free}
        >
          {free ? 'Agli ride dhoondhein' : 'Pehle cash confirm karein'}
        </Button>
      </div>
    </Page>
  );
}
