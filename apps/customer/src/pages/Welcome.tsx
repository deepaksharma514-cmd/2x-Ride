import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Button, Logo, Page, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { Img3D } from '@shared/ui/Img3D';
import { Icon } from '@shared/ui/Icon';
import type { VehicleId } from '@shared/lib/types';

import { LOCAL_MODE as __L } from '@shared/lib/api';
const PARTNER_URL = __L ? '#' : (import.meta.env.VITE_PARTNER_URL as string) || `${location.protocol}//${location.hostname}:5174`;

const SERVICES: { kind: VehicleId; label: string }[] = [
  { kind: 'bike', label: 'Bike' },
  { kind: 'auto', label: 'Auto' },
  { kind: 'erick', label: 'E-Rick' },
  { kind: 'cab', label: 'Cab' },
  { kind: 'parcel', label: 'Parcel' },
];

const float = (delay: number, dist = 6, dur = 3) => ({ y: [0, -dist, 0], transition: { repeat: Infinity, duration: dur, ease: 'easeInOut' as const, delay } });

function Chip({ children, style, delay }: { children: React.ReactNode; style: Record<string, string | number>; delay: number }) {
  return (
    <motion.span
      className="row gap-6"
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1, ...float(delay, 5, 3.4) }}
      transition={{ delay: 0.6 + delay, type: 'spring', stiffness: 200 }}
      style={{ position: 'absolute', padding: '7px 11px 7px 7px', borderRadius: 16, background: 'rgba(255,255,255,.96)', color: 'var(--ink)', fontSize: 12, fontWeight: 800, boxShadow: '0 8px 20px rgba(17,8,40,.28)', whiteSpace: 'nowrap', zIndex: 3, ...style }}
    >
      {children}
    </motion.span>
  );
}

export function Welcome() {
  const nav = useNavigate();
  const toast = useToast();
  return (
    <Page>
      <div className="scroll stack" style={{ background: 'var(--surface)' }}>
        {/* ---------- Hero scene ---------- */}
        <div className="shrink-0" style={{ position: 'relative', height: 'min(420px, 50dvh)', minHeight: 300, background: 'var(--brand-800)', overflow: 'hidden' }}>
          {/* sky glow + skyline */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '18%', width: 300, height: 300, marginLeft: -150, borderRadius: '50%', background: 'var(--brand-700)' }} />
          <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '28%', width: 190, height: 190, marginLeft: -95, borderRadius: '50%', background: '#5B21B6' }} />
          <svg aria-hidden="true" viewBox="0 0 390 120" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 84, width: '100%', height: 110, opacity: 0.55 }}>
            <path d="M0 120V70h22V48h18v22h14V30h26v40h12V56h20v64zM120 120V40h30v-14h16v14h12v80zM190 120V62h22V36h28v84zM250 120V54h18V20h30v34h14v66zM320 120V66h20V44h24v26h26v50z" fill="#3B0F80" />
          </svg>
          {/* road */}
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 96, background: '#1E1638' }} />
          <motion.div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 44, height: 5, backgroundImage: 'repeating-linear-gradient(90deg, #C5F82A 0 26px, transparent 26px 46px)', backgroundSize: '46px 5px' }} animate={{ backgroundPositionX: ['0px', '-46px'] }} transition={{ repeat: Infinity, duration: 0.5, ease: 'linear' }} />

          {/* brand bar */}
          <div className="row between" style={{ position: 'absolute', left: 20, right: 20, top: 'var(--safe-top)', zIndex: 4, paddingTop: 6 }}>
            <span className="row gap-10" style={{ color: '#fff' }}>
              <Logo size={44} ring="rgba(255,255,255,.25)" />
              <span className="t-h3">2xRide</span>
            </span>
            <button type="button" onClick={() => nav('/login')} className="t-sm t-strong" style={{ background: 'rgba(255,255,255,.14)', color: '#fff', border: 0, borderRadius: 18, height: 36, padding: '0 14px', cursor: 'pointer' }}>Login</button>
          </div>

          {/* vehicles */}
          <motion.div style={{ position: 'absolute', left: '50%', marginLeft: -92, bottom: 30, zIndex: 2 }} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 90 }}>
            <motion.div animate={float(0, 4, 2.2)}><Img3D name="oncoming_taxi" size={184} /></motion.div>
          </motion.div>
          <motion.div style={{ position: 'absolute', left: -8, bottom: 22, zIndex: 2 }} initial={{ x: -180 }} animate={{ x: 0 }} transition={{ delay: 0.35, type: 'spring', stiffness: 70 }}>
            <motion.div animate={float(0.3, 3, 1.6)}><Vehicle kind="auto" width={132} /></motion.div>
          </motion.div>
          <motion.div style={{ position: 'absolute', right: -6, bottom: 22, zIndex: 2 }} initial={{ x: 180 }} animate={{ x: 0 }} transition={{ delay: 0.45, type: 'spring', stiffness: 70 }}>
            <motion.div animate={float(0.5, 3, 1.4)}><Vehicle kind="bike" width={128} /></motion.div>
          </motion.div>
          <motion.div style={{ position: 'absolute', left: '50%', marginLeft: 48, top: '22%', zIndex: 2 }} initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.7, type: 'spring' }}>
            <motion.div animate={float(0.2, 8, 2.8)}><Img3D name="round_pushpin" size={58} /></motion.div>
          </motion.div>

          {/* floating info chips */}
          <Chip delay={0} style={{ left: 16, top: '26%' }}><Img3D name="stopwatch" size={22} />2 min mein pickup</Chip>
          <Chip delay={0.2} style={{ right: 14, top: '42%' }}><Img3D name="coin" size={22} />₹25 se shuru</Chip>
          <Chip delay={0.4} style={{ left: 22, top: '46%' }}><Img3D name="shield" size={22} />Verified captains</Chip>
        </div>

        {/* ---------- Content ---------- */}
        <div className="stack gap-16" style={{ marginTop: -26, position: 'relative', zIndex: 5, background: 'var(--surface)', borderRadius: '28px 28px 0 0', padding: '24px 20px calc(var(--safe-bottom) + 16px)', flex: 1 }}>
          <motion.div className="stack gap-8" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <h1 className="t-display" style={{ fontSize: 36, color: 'var(--ink)' }}>Har ride. <span style={{ color: 'var(--brand-600)' }}>2x fast.</span></h1>
            <p className="t-body t-muted">Bike, Auto, E-Rickshaw, Cab, Parcel aur Truck — ek app mein, seconds mein booking.</p>
          </motion.div>

          <motion.div className="row between" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.4 } } }}>
            {SERVICES.map((s) => (
              <motion.button
                key={s.kind}
                type="button"
                onClick={() => nav('/login')}
                variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
                whileTap={{ scale: 0.92 }}
                className="stack"
                style={{ width: 62, alignItems: 'center', gap: 4, border: 0, background: 'none', padding: 0, cursor: 'pointer' }}
              >
                <span style={{ width: 62, height: 56, borderRadius: 18, background: 'var(--brand-50)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Vehicle kind={s.kind} width={54} />
                </span>
                <span className="t-xs" style={{ color: 'var(--ink)' }}>{s.label}</span>
              </motion.button>
            ))}
          </motion.div>

          <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
            {[
              ['shieldCheck', 'SOS & live tracking'],
              ['wallet', 'UPI · Cash · Wallet'],
              ['star', '4.8★ rated'],
            ].map(([ic, t]) => (
              <span key={t} className="pill pill-soft" style={{ fontSize: 12, padding: '6px 10px', borderRadius: 14 }}>
                <Icon name={ic} size={14} stroke={2.4} />{t}
              </span>
            ))}
          </div>

          <div className="stack gap-12" style={{ marginTop: 'auto' }}>
            <Button iconRight="arrow" onClick={() => nav('/login')}>Ride book karein</Button>
            <a className="btn btn-outline" href={PARTNER_URL} onClick={(e) => { if (__L) { e.preventDefault(); toast('2xRide Captain app alag se install karein'); } }}>
              <Vehicle kind="bike" width={36} />Captain baniye · Kamaiye
            </a>
            <p className="t-xs t-muted center" style={{ fontWeight: 600 }}>Continue karke aap Terms &amp; Privacy accept karte hain</p>
          </div>
        </div>
      </div>
    </Page>
  );
}
