import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { Button, Page, itemVariants, listVariants, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { Img3D } from '@shared/ui/Img3D';
import { COUPONS } from '@shared/lib/pricing';
import type { VehicleId } from '@shared/lib/types';
import { useRide } from '../state/ride';

const DEALS: { vehicle: VehicleId; name: string; deal: string; code: string; parcel?: boolean }[] = [
  { vehicle: 'bike', name: 'Bike', deal: 'Upto 50% off', code: '2XFIRST' },
  { vehicle: 'auto', name: 'Auto', deal: 'Upto 50% off', code: '2XFIRST' },
  { vehicle: 'cab', name: 'Cab', deal: '₹75 off', code: 'CABWEEKEND' },
  { vehicle: 'parcel', name: 'Parcel', deal: '₹40 off', code: 'PARCEL40', parcel: true },
];

export function Offers() {
  const nav = useNavigate();
  const toast = useToast();
  const { setDraft, draft } = useRide();

  const apply = (code: string, vehicle?: VehicleId, parcel?: boolean) => {
    setDraft({ coupon: code, ...(vehicle ? { vehicle, kind: parcel ? 'parcel' : 'ride' } : {}) });
    toast(`${code} save ho gaya, booking par lagega`, 'success');
    if (vehicle) nav(parcel ? '/parcel' : draft.drop ? '/choose' : '/search?field=drop');
  };

  const refer = async () => {
    const text = '2xRide par meri taraf se ₹100 off! Code: 2XFIRST — Har ride, 2x fast.';
    try {
      if (navigator.share) await navigator.share({ title: '2xRide', text });
      else {
        await navigator.clipboard.writeText(text);
        toast('Invite message copy ho gaya', 'success');
      }
    } catch {
      /* dismissed */
    }
  };

  return (
    <Page>
      <div className="scroll stack">
        <div className="shrink-0 center" style={{ background: 'var(--brand-700)', color: '#fff', padding: 'calc(var(--safe-top) + 26px) 20px 64px', position: 'relative', overflow: 'hidden' }}>
          <motion.div aria-hidden="true" style={{ position: 'absolute', left: 22, top: 'calc(var(--safe-top) + 132px)' }} animate={{ rotate: [-8, 6, -8], y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 3.2 }}><Img3D name="party_popper" size={60} /></motion.div>
          <motion.div aria-hidden="true" style={{ position: 'absolute', right: 22, top: 'calc(var(--safe-top) + 130px)' }} animate={{ rotate: [6, -6, 6], y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 2.8 }}><Img3D name="wrapped_gift" size={62} /></motion.div>
          <span className="pill pill-lime" style={{ position: 'relative', fontSize: 12, padding: '4px 12px' }}>LIMITED TIME</span>
          <motion.h1 className="t-h1" style={{ position: 'relative', fontSize: 34, marginTop: 10 }} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>Mega Ride Sale</motion.h1>
          <p className="t-sm" style={{ position: 'relative', color: 'var(--brand-200)', margin: '8px 0 14px' }}>Har ride par bachat — Bike, Auto, Cab &amp; Parcel</p>
          <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => apply('2XFIRST')} className="stack" style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', padding: '8px 18px', borderRadius: 12, border: '2px dashed var(--lime)', background: 'var(--brand-800)', color: '#fff', cursor: 'pointer' }}>
            <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: 2, color: 'var(--lime)' }}>2XFIRST</span>
            <span className="t-xs" style={{ color: 'var(--brand-200)', fontWeight: 600 }}>Tap karke save karein</span>
          </motion.button>
        </div>

        <div className="stack gap-12" style={{ padding: '0 16px 20px', marginTop: -40, position: 'relative' }}>
          <motion.div className="grid-2" variants={listVariants} initial="hidden" animate="show">
            {DEALS.map((d) => (
              <motion.button key={d.vehicle} type="button" variants={itemVariants} whileTap={{ scale: 0.96 }} onClick={() => apply(d.code, d.vehicle, d.parcel)} className="stack card shadow" style={{ height: 156, padding: 12, gap: 6, border: 0, position: 'relative', overflow: 'hidden', textAlign: 'left', cursor: 'pointer', alignItems: 'flex-start' }}>
                <span className="pill pill-brand">{d.deal}</span>
                <span className="row gap-4 t-h3" style={{ fontSize: 18 }}>{d.name}<Icon name="chevron" size={16} stroke={2.6} /></span>
                <span style={{ position: 'absolute', right: -6, bottom: -2 }}><Vehicle kind={d.vehicle} width={112} /></span>
              </motion.button>
            ))}
          </motion.div>

          <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={refer} className="row gap-14 card" style={{ background: 'var(--lime)', border: 0, textAlign: 'left', cursor: 'pointer', padding: 16 }}>
            <Img3D name="money_bag" size={58} />
            <span className="stack grow gap-4">
              <span className="t-h3" style={{ fontSize: 17 }}>Refer karein, ₹100 kamayein</span>
              <span className="t-sm t-semi" style={{ color: 'var(--ink-2)' }}>Dost ki pehli ride par dono ko reward</span>
            </span>
          </motion.button>

          <h2 className="t-h3" style={{ marginTop: 4 }}>Aapke coupons</h2>
          {COUPONS.map((c) => (
            <div key={c.code} className="row card bordered" style={{ padding: 0, overflow: 'hidden', alignItems: 'stretch' }}>
              <span className="shrink-0 stack" style={{ width: 78, alignItems: 'center', justifyContent: 'center', gap: 2, background: 'var(--brand-100)', color: 'var(--brand-600)', fontWeight: 800, fontSize: 13, borderRight: '2px dashed var(--brand-300)', textAlign: 'center', padding: 6 }}><Img3D name="ticket" size={30} />{c.title}</span>
              <span className="stack grow gap-4" style={{ padding: 12, minWidth: 0 }}>
                <span className="t-body t-strong">{c.code}</span>
                <span className="t-sm t-muted">{c.info}</span>
              </span>
              <span className="row" style={{ paddingRight: 12 }}>
                <Button size="sm" variant={draft.coupon === c.code ? 'outline' : 'primary'} className="btn-auto" onClick={() => apply(c.code)}>{draft.coupon === c.code ? 'Saved' : 'Apply'}</Button>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}
