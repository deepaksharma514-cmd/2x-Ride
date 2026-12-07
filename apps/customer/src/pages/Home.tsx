import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { Button, Logo, Modal, Page, IconButton, itemVariants, listVariants, useToast } from '@shared/ui/kit';
import { MapView } from '@shared/ui/MapView';
import { Vehicle } from '@shared/ui/Vehicle';
import { useCurrentPlace } from '@shared/ui/places';
import { Banners, type BannerSlide } from '@shared/ui/Banners';
import { Img3D } from '@shared/ui/Img3D';
import { PRESET_PLACES } from '@shared/lib/places';
import type { VehicleId } from '@shared/lib/types';
import { vehicleById } from '@shared/lib/pricing';
import { useSession } from '@shared/ui/session';
import { HOME_SERVICES } from '../data';
import { isLive, useRide } from '../state/ride';

const STATUS_TEXT: Record<string, string> = {
  searching: 'Captain dhoondh rahe hain…',
  accepted: 'Captain aa raha hai',
  arrived: 'Captain pickup par hai',
  started: 'Ride chal rahi hai',
  completed: 'Payment baaki hai',
};

export function Home() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, api, setUser } = useSession();
  const [nameOpen, setNameOpen] = useState(user?.name === 'Rider');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const saveName = async () => {
    setSaving(true);
    try {
      const r = await api.put<{ user: import('@shared/lib/types').User }>('/api/me', { name });
      setUser(r.user);
      setNameOpen(false);
      toast(`Welcome ${r.user.name}!`, 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };
  const { draft, setDraft, ride, recent } = useRide();
  const { place } = useCurrentPlace();
  const pickup = draft.pickup ?? place;

  useEffect(() => {
    if (!draft.pickup || draft.pickup.name === 'Sector 18 Metro') setDraft({ pickup: place });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place]);

  const goService = (vehicle: (typeof HOME_SERVICES)[number]['vehicle'], parcel?: boolean) => {
    if (parcel) {
      setDraft({ kind: 'parcel', vehicle });
      nav('/parcel');
      return;
    }
    setDraft({ kind: 'ride', vehicle });
    nav(draft.drop ? '/choose' : '/search?field=drop');
  };

  const book = (vehicle: VehicleId, dropName?: string) => {
    const drop = dropName ? PRESET_PLACES.find((p) => p.name === dropName) : undefined;
    setDraft({ kind: 'ride', vehicle, ...(drop ? { drop } : {}) });
    nav(drop || draft.drop ? '/choose' : '/search?field=drop');
  };

  const slides: BannerSlide[] = [
    { id: 'first', kicker: 'NAYE USERS KE LIYE', title: 'Pehli ride par 50% off', sub: 'Code 2XFIRST · max ₹100', cta: 'Abhi book karein', bg: '#4C1D95', art: <Vehicle kind="bike" width={150} />, onClick: () => { setDraft({ coupon: '2XFIRST' }); book('bike'); } },
    { id: 'auto', kicker: 'AUTO', title: 'Auto ab ₹45 se shuru', sub: 'Meter ki jhanjhat nahi, fixed fare', cta: 'Auto book karein', bg: '#14532D', art: <Vehicle kind="auto" width={138} />, onClick: () => book('auto') },
    { id: 'erick', kicker: 'ECO RIDE', title: 'E-Rickshaw, kam kiraya', sub: 'Chhoti doori ke liye best', cta: 'Try karein', bg: '#0C4A6E', art: <Vehicle kind="erick" width={138} />, onClick: () => book('erick') },
    { id: 'parcel', kicker: '2X PARCEL', title: 'Same-day delivery', sub: 'Documents, khana, kapde — sab kuch', cta: 'Parcel bhejein', bg: '#FEF3C7', fg: '#1E1638', accent: '#6D28D9', art: <Vehicle kind="parcel" width={140} />, onClick: () => { setDraft({ kind: 'parcel', vehicle: 'parcel' }); nav('/parcel'); } },
    { id: 'airport', kicker: 'AIRPORT', title: 'Flight pakadni hai?', sub: 'Cab Prime · on-time pickup', cta: 'Airport cab', bg: '#1E3A8A', art: <span style={{ position: 'relative', display: 'block', width: 170, height: 118 }}><span style={{ position: 'absolute', right: 0, top: -6 }}><Img3D name="airplane" size={70} /></span><span style={{ position: 'absolute', left: 0, bottom: 0 }}><Vehicle kind="prime" width={150} /></span></span>, onClick: () => book('prime', 'IGI Airport Terminal 3') },
  ];

  const recentList = recent.length ? recent.slice(0, 3) : PRESET_PLACES.slice(1, 4);
  const pending = ride && (isLive(ride) || (ride.status === 'completed' && ride.paymentStatus === 'pending'));

  return (
    <Page>
      <div className="map-area" style={{ height: 'min(290px, 36dvh)' }}>
        <MapView center={pickup} pickup={pickup} pickupLabel="Pickup point" zoom={15} />
        <div className="map-overlay-top">
          <button type="button" onClick={() => nav('/profile')} aria-label="Profile" style={{ border: 0, padding: 0, background: 'none', borderRadius: '50%', boxShadow: 'var(--shadow-md)', cursor: 'pointer' }}>
            <Logo size={46} />
          </button>
          <button type="button" onClick={() => nav('/search?field=pickup')} className="grow row gap-10" style={{ height: 46, borderRadius: 23, background: '#fff', boxShadow: 'var(--shadow-md)', border: 0, padding: '0 14px', cursor: 'pointer', textAlign: 'left' }}>
            <span className="dot-pick" style={{ borderRadius: 5 }} />
            <span className="t-sm t-strong ellipsis grow">{pickup.name}</span>
            <Icon name="down" size={16} color="var(--muted)" />
          </button>
          <IconButton icon="bell" label="Notifications" variant="white" badge onClick={() => toast(`Namaste ${user?.name ?? ''}! Pehli ride par 50% off — code 2XFIRST`)} />
        </div>
      </div>

      <div className="sheet">
        <span className="sheet-handle" />
        <div className="scroll stack gap-16" style={{ padding: '6px 16px 20px' }}>
          {pending && ride && (
            <motion.button type="button" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} onClick={() => nav(ride.status === 'completed' ? '/pay' : '/ride')} className="row gap-12 card dark" style={{ border: 0, cursor: 'pointer', textAlign: 'left', width: '100%' }}>
              <span className="ic-tile" style={{ background: 'var(--brand-700)' }}><Vehicle kind={ride.vehicle} width={34} /></span>
              <span className="stack grow">
                <span className="t-h3">{STATUS_TEXT[ride.status]}</span>
                <span className="t-sm ellipsis" style={{ color: 'var(--brand-200)' }}>{vehicleById(ride.vehicle).name} · {ride.drop.name}</span>
              </span>
              <span className="pill pill-lime">Dekhein</span>
            </motion.button>
          )}

          <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => nav('/search?field=drop')} className="row gap-12" style={{ height: 58, borderRadius: 29, background: '#fff', border: '2px solid var(--brand-100)', boxShadow: '0 6px 18px rgba(109,40,217,0.10)', padding: '0 8px 0 18px', cursor: 'pointer', flexShrink: 0 }}>
            <Icon name="search" size={22} stroke={2.4} />
            <span className="grow t-h3" style={{ fontSize: 17, textAlign: 'left' }}>Kahan jaana hai?</span>
            <span className="row gap-6 t-sm t-strong t-brand" style={{ height: 40, padding: '0 12px', borderRadius: 20, background: 'var(--brand-50)' }}>
              <Icon name="clock" size={15} stroke={2.2} />Now
            </span>
          </motion.button>

          <Banners slides={slides} />

          <section className="stack gap-10">
            <div className="row between">
              <h2 className="t-h3" style={{ fontSize: 18 }}>Har ride, ek app mein</h2>
              <button type="button" className="t-sm t-strong t-brand" style={{ background: 'none', border: 0, padding: '8px 0', cursor: 'pointer' }} onClick={() => nav('/services')}>Sab dekhein</button>
            </div>
            <motion.div className="grid-4" variants={listVariants} initial="hidden" animate="show" style={{ paddingTop: 6 }}>
              {HOME_SERVICES.map((s) => (
                <motion.button
                  key={s.vehicle}
                  type="button"
                  variants={itemVariants}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => goService(s.vehicle, s.parcel)}
                  className="stack"
                  style={{ height: 92, borderRadius: 18, background: 'var(--brand-50)', border: 0, alignItems: 'center', justifyContent: 'center', gap: 2, position: 'relative', cursor: 'pointer', padding: 0 }}
                >
                  {s.tag && <span className="pill pill-lime" style={{ position: 'absolute', top: -7, left: '50%', transform: 'translateX(-50%)', fontSize: 9, padding: '2px 7px' }}>{s.tag}</span>}
                  <Vehicle kind={s.vehicle} width={60} />
                  <span className="t-xs" style={{ fontSize: 12, color: 'var(--ink)' }}>{s.label}</span>
                </motion.button>
              ))}
            </motion.div>
          </section>

          <section className="stack">
            <h2 className="t-h3" style={{ marginBottom: 2 }}>{recent.length ? 'Recent places' : 'Popular places'}</h2>
            {recentList.map((p) => (
              <button
                key={p.name}
                type="button"
                className="list-row"
                onClick={() => {
                  setDraft({ drop: p, kind: 'ride' });
                  nav('/choose');
                }}
              >
                <span className="ic-circle"><Icon name="history" size={18} color="var(--brand-600)" /></span>
                <span className="stack grow gap-4">
                  <span className="t-body t-strong ellipsis">{p.name}</span>
                  <span className="t-sm t-muted ellipsis">{p.address}</span>
                </span>
                <Icon name="chevron" size={18} color="var(--muted)" />
              </button>
            ))}
          </section>

          <div className="grid-2">
            {[
              { img: 'shield' as const, t: 'Safe rides', d: 'SOS, live share, verified captains' },
              { img: 'wrapped_gift' as const, t: 'Refer & earn', d: 'Har dost par ₹100', to: '/offers' },
            ].map((c) => (
              <motion.button key={c.t} type="button" whileTap={{ scale: 0.97 }} onClick={() => (c.to ? nav(c.to) : toast('Har ride mein SOS button, live trip sharing aur verified captains'))} className="card bordered stack gap-6" style={{ textAlign: 'left', cursor: 'pointer', alignItems: 'flex-start' }}>
                <Img3D name={c.img} size={44} />
                <span className="t-h3">{c.t}</span>
                <span className="t-sm t-muted">{c.d}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      <Modal open={nameOpen} onClose={() => setNameOpen(false)} title="Aapka naam kya hai?">
        <p className="t-sm t-muted">Captain aapko isi naam se pehchanega.</p>
        <div className="input-wrap">
          <input aria-label="Aapka naam" placeholder="Jaise: Aman Sharma" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim().length > 1 && saveName()} />
        </div>
        <Button onClick={saveName} loading={saving} disabled={name.trim().length < 2}>Continue</Button>
      </Modal>
    </Page>
  );
}
