import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { Page, TopBar, itemVariants, listVariants, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { Img3D } from '@shared/ui/Img3D';
import { VEHICLES } from '@shared/lib/pricing';
import type { VehicleId } from '@shared/lib/types';
import { useRide } from '../state/ride';

const BG: Record<string, string> = { bike: '#EDE9FE', auto: '#DCFCE7', erick: '#F5F3FF', cab: '#E0E7FF', prime: '#F1F0F5', suv: '#FCE7F3', parcel: '#FEF3C7', truck: '#E0E7FF' };
const OFFER: Partial<Record<VehicleId, string>> = { bike: '50% off', auto: '50% off', erick: 'Eco' };

export function Services() {
  const nav = useNavigate();
  const toast = useToast();
  const { setDraft, draft } = useRide();
  const pick = (id: VehicleId, parcel: boolean) => {
    setDraft({ kind: parcel ? 'parcel' : 'ride', vehicle: id });
    nav(parcel ? '/parcel' : draft.drop ? '/choose' : '/search?field=drop');
  };
  const rides = VEHICLES.filter((v) => v.kind === 'ride');
  const deliver = VEHICLES.filter((v) => v.kind === 'parcel');
  return (
    <Page>
      <TopBar title="Sab services" back="/home" />
      <div className="scroll stack gap-14 pad">
        <h2 className="t-h3 t-muted">Ride · Everything in minutes</h2>
        <motion.div className="grid-2" variants={listVariants} initial="hidden" animate="show">
          {rides.map((v) => (
            <motion.button key={v.id} type="button" variants={itemVariants} whileTap={{ scale: 0.96 }} onClick={() => pick(v.id, false)} className="stack" style={{ height: 150, borderRadius: 22, background: BG[v.id], padding: 14, border: 0, position: 'relative', overflow: 'hidden', textAlign: 'left', cursor: 'pointer', alignItems: 'flex-start' }}>
              <span className="pill" style={{ background: OFFER[v.id] ? '#fff' : 'transparent', color: 'var(--success)', marginBottom: 6, visibility: OFFER[v.id] ? 'visible' : 'hidden' }}>{OFFER[v.id] ?? '·'}</span>
              <span className="t-sm t-semi" style={{ position: 'relative', zIndex: 1, color: 'var(--ink-2)' }}>{v.blurb}</span>
              <span className="row gap-4 t-h3" style={{ fontSize: 17, position: 'relative', zIndex: 1 }}>{v.name}<Icon name="chevron" size={16} stroke={2.6} /></span>
              <span style={{ position: 'absolute', right: -8, bottom: -4 }}><Vehicle kind={v.id} width={104} /></span>
            </motion.button>
          ))}
        </motion.div>

        <h2 className="t-h3 t-muted" style={{ marginTop: 6 }}>Deliver · Kuch bhi bhejiye</h2>
        {deliver.map((v) => (
          <motion.button key={v.id} type="button" whileTap={{ scale: 0.98 }} onClick={() => pick(v.id, true)} className="stack gap-4" style={{ minHeight: 124, borderRadius: 22, background: BG[v.id], padding: 16, border: 0, position: 'relative', overflow: 'hidden', textAlign: 'left', cursor: 'pointer', alignItems: 'flex-start', flexShrink: 0 }}>
            <span className={`pill ${v.tag ? 'pill-lime' : ''}`} style={v.tag ? undefined : { background: '#fff', color: 'var(--warn)' }}>{v.tag ?? v.seats}</span>
            <span className="t-h2">{v.name}</span>
            <span className="t-sm" style={{ maxWidth: '52%', color: 'var(--ink-2)' }}>{v.blurb} · {v.seats}</span>
            <span style={{ position: 'absolute', right: 4, bottom: 2 }}><Vehicle kind={v.id} width={140} /></span>
          </motion.button>
        ))}

        <h2 className="t-h3 t-muted" style={{ marginTop: 6 }}>Plan ahead</h2>
        <div className="grid-3">
          {[
            { name: 'Rental', sub: 'Ghante ke hisaab se', img: 'stopwatch' as const },
            { name: 'Outstation', sub: 'Shehar ke bahar', img: 'mountain' as const },
            { name: 'Schedule', sub: 'Baad ke liye', img: 'calendar' as const },
          ].map((p) => (
            <motion.button key={p.name} type="button" whileTap={{ scale: 0.95 }} onClick={() => toast(`${p.name} jald aa raha hai`)} className="stack card bordered" style={{ alignItems: 'center', gap: 6, padding: '14px 6px', cursor: 'pointer' }}>
              <Img3D name={p.img} size={46} />
              <span className="t-sm t-strong">{p.name}</span>
              <span className="t-xs t-muted center" style={{ fontWeight: 600 }}>{p.sub}</span>
            </motion.button>
          ))}
        </div>
      </div>
    </Page>
  );
}
