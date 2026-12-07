import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Navigate, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '@shared/ui/Icon';
import { Avatar, BackButton, Button, Logo, Modal, Page, RouteSummary, useToast } from '@shared/ui/kit';
import { MapView } from '@shared/ui/MapView';
import { Vehicle } from '@shared/ui/Vehicle';
import { Img3D } from '@shared/ui/Img3D';
import { rupees, vehicleById } from '@shared/lib/pricing';
import { addMinutesLabel, haversineKm } from '@shared/lib/geo';
import type { Ride } from '@shared/lib/types';
import { paymentLabel } from '../data';
import { useRide } from '../state/ride';

const REASONS_SEARCHING = ['Plan badal gaya', 'Bahut der lag rahi hai', 'Galat pickup / drop daala', 'Koi aur reason'];
const REASONS_ASSIGNED = ['Captain bahut door hai', 'Plan badal gaya', 'Galat pickup daala', 'Captain ne cancel karne ko kaha', 'Koi aur reason'];

function etaMin(ride: Ride, to: 'pickup' | 'drop') {
  const from = ride.captainLocation ?? ride.pickup;
  const target = to === 'pickup' ? ride.pickup : ride.drop;
  const km = haversineKm(from, target) * 1.3;
  return Math.max(1, Math.round((km / 24) * 60));
}

function Radar() {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', zIndex: 1 }}>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} style={{ position: 'absolute', width: 240, height: 240, borderRadius: '50%', background: 'var(--brand-500)' }} initial={{ scale: 0.3, opacity: 0.5 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ repeat: Infinity, duration: 2.4, delay: i * 0.8, ease: 'easeOut' }} />
      ))}
      <span style={{ position: 'absolute', width: 120, height: 120, borderRadius: '50%', background: 'rgba(237,233,254,.9)', border: '2px solid var(--brand-300)' }} />
      <motion.span animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} style={{ position: 'relative', width: 72, height: 72, borderRadius: '50%', background: 'var(--brand-600)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(109,40,217,.4)' }}>
        <Logo size={60} />
      </motion.span>
    </div>
  );
}

export function LiveRide() {
  const nav = useNavigate();
  const toast = useToast();
  const { ride, cancel } = useRide();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ride?.status === 'completed') nav('/pay', { replace: true });
  }, [ride?.status, nav]);

  if (!ride || ride.status === 'cancelled') return <Navigate to="/home" replace />;
  if (ride.status === 'completed') return <Navigate to="/pay" replace />;

  const spec = vehicleById(ride.vehicle);
  const searching = ride.status === 'searching';
  const started = ride.status === 'started';
  const cap = ride.captain;

  const doCancel = async (reason: string) => {
    setBusy(true);
    try {
      await cancel(reason);
      nav('/home', { replace: true });
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      setCancelOpen(false);
    }
  };

  const share = async () => {
    const text = `Main 2xRide par ${spec.name} se ${ride.drop.name} ja raha/rahi hoon.${cap ? ` Captain: ${cap.name} (${cap.vehicle.plate}).` : ''}`;
    try {
      if (navigator.share) await navigator.share({ title: '2xRide trip', text });
      else {
        await navigator.clipboard.writeText(text);
        toast('Trip details copy ho gayi', 'success');
      }
    } catch {
      /* user dismissed */
    }
  };

  const title = searching
    ? 'Captain dhoondh rahe hain…'
    : ride.status === 'accepted'
      ? `Captain ${etaMin(ride, 'pickup')} min mein aa raha hai`
      : ride.status === 'arrived'
        ? 'Captain pickup par pahunch gaya'
        : `Drop tak approx ${etaMin(ride, 'drop')} min`;

  const actions: { label: string; icon: IconName; onClick: () => void }[] = cap
    ? [
        { label: 'Call', icon: 'phone', onClick: () => (window.location.href = `tel:+91${cap.phone}`) },
        { label: 'Chat', icon: 'chat', onClick: () => (window.location.href = `sms:+91${cap.phone}`) },
        { label: 'Share', icon: 'share', onClick: share },
        { label: 'Safety', icon: 'shieldCheck', onClick: () => setSafetyOpen(true) },
      ]
    : [];

  return (
    <Page>
      <div className="map-area" style={{ height: searching ? 'min(400px, 48dvh)' : 'min(320px, 38dvh)' }}>
        <MapView
          center={ride.pickup}
          pickup={ride.pickup}
          drop={searching || started ? ride.drop : null}
          captain={searching ? null : ride.captainLocation ?? null}
          route={searching ? null : started ? 'captain-drop' : 'captain-pickup'}
          zoom={15}
        />
        {searching && <Radar />}
        <div className="map-overlay-top">
          <BackButton to="/home" variant="white" />
          <div className="grow" />
          {!searching && (
            <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={() => setSafetyOpen(true)} className="row gap-6" style={{ height: 44, padding: '0 16px', borderRadius: 22, background: 'var(--danger-solid)', color: '#fff', border: 0, fontWeight: 800, boxShadow: '0 4px 14px rgba(225,29,72,.3)', cursor: 'pointer' }}>
              <Icon name="sos" size={16} stroke={2.4} />SOS
            </motion.button>
          )}
        </div>
      </div>

      <div className="sheet">
        <span className="sheet-handle" />
        <div className="scroll stack gap-14" style={{ padding: '6px 16px 12px' }}>
          <div className="row between gap-12" style={{ alignItems: 'flex-start' }}>
            <div className="stack gap-4 grow">
              <AnimatePresence mode="wait">
                <motion.h1 key={ride.status} className="t-h2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>{title}</motion.h1>
              </AnimatePresence>
              <span className="t-sm t-muted ellipsis">
                {searching ? 'Aapke paas ke best captain ko request bheji hai' : started ? `Drop: ${ride.drop.name} · ${addMinutesLabel(etaMin(ride, 'drop'))}` : `Pickup: ${ride.pickup.name}`}
              </span>
            </div>
            {!searching && !started && (
              <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="stack shrink-0" style={{ alignItems: 'center', padding: '6px 12px', borderRadius: 14, background: 'var(--brand-900)' }} aria-label={`Ride OTP ${ride.otp}`}>
                <span className="t-xs" style={{ color: 'var(--brand-300)' }}>OTP</span>
                <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: 3, color: 'var(--lime)' }}>{ride.otp}</span>
              </motion.div>
            )}
          </div>

          {searching && (
            <div className="progress" aria-hidden="true">
              <motion.div style={{ width: '40%' }} animate={{ x: ['-100%', '260%'] }} transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }} />
            </div>
          )}

          {cap && (
            <motion.div className="card bordered stack gap-14" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              <div className="row gap-12">
                <span style={{ position: 'relative' }} className="shrink-0">
                  <Avatar name={cap.name} size={54} />
                  <span className="pill" style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: -8, background: 'var(--success)', color: '#fff', fontSize: 10, padding: '1px 6px' }}>★ {cap.rating.toFixed(1)}</span>
                </span>
                <span className="stack grow gap-4">
                  <span className="t-h3">{cap.name}</span>
                  <span className="t-sm t-muted ellipsis">{cap.vehicle.model} · {cap.vehicle.color}</span>
                  <span className="plate" style={{ alignSelf: 'flex-start' }}>{cap.vehicle.plate}</span>
                </span>
                <Vehicle kind={ride.vehicle} width={80} />
              </div>
              <div className="grid-4" style={{ gap: 8 }}>
                {actions.map((a) => (
                  <motion.button key={a.label} type="button" whileTap={{ scale: 0.92 }} onClick={a.onClick} className="stack" style={{ height: 62, borderRadius: 16, background: 'var(--brand-50)', border: 0, alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>
                    <Icon name={a.icon} size={20} color="var(--brand-600)" />{a.label}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          <div className="card tint stack gap-12">
            <div className="row gap-12">
              <Vehicle kind={ride.vehicle} width={56} />
              <span className="stack grow gap-4">
                <span className="t-h3">{spec.name}{ride.kind === 'parcel' && ride.parcel ? ` · ${ride.parcel.type}` : ''}</span>
                <span className="t-sm t-muted">{paymentLabel(ride.payment)} · {ride.quote.distanceKm} km</span>
              </span>
              <span className="stack shrink-0" style={{ alignItems: 'flex-end' }}>
                <span className="row gap-6"><span className="t-price">{rupees(ride.quote.total)}</span>{ride.quote.discount > 0 && <span className="t-sm t-strike">{rupees(ride.quote.fare)}</span>}</span>
                {ride.quote.discount > 0 && <span className="t-xs t-success">{ride.quote.coupon} applied</span>}
              </span>
            </div>
            <div className="divider" />
            <RouteSummary from={ride.pickup.name} to={ride.drop.name} />
          </div>
        </div>
        {!started && (
          <div style={{ padding: '8px 16px var(--safe-bottom)', background: '#fff' }}>
            <Button variant="outline" onClick={() => setCancelOpen(true)}>Ride cancel karein</Button>
          </div>
        )}
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel kyun kar rahe hain?">
        <div className="stack gap-8">
          {(searching ? REASONS_SEARCHING : REASONS_ASSIGNED).map((r) => (
            <button key={r} type="button" className="option" style={{ padding: '14px 16px' }} disabled={busy} onClick={() => doCancel(r)}>
              <span className="t-body t-semi grow">{r}</span>
              <Icon name="chevron" size={18} color="var(--muted)" />
            </button>
          ))}
          <Button variant="primary" onClick={() => setCancelOpen(false)}>Ride continue karein</Button>
        </div>
      </Modal>

      <Modal open={safetyOpen} onClose={() => setSafetyOpen(false)} title="Safety centre">
        <div className="stack gap-10">
          <div className="row gap-12 card tint"><Img3D name="shield" size={48} /><span className="t-sm t-semi">Aapki ride live track ho rahi hai. Kisi bhi pareshani mein turant madad lein.</span></div>
          <a className="btn btn-danger" href="tel:112"><Icon name="phone" size={20} stroke={2.4} />Emergency 112 call karein</a>
          <Button variant="soft" icon="share" onClick={share}>Trip family ke saath share karein</Button>
          <a className="btn btn-outline" href="tel:+911800000000"><Icon name="help" size={20} />2xRide support (24x7)</a>
        </div>
      </Modal>
    </Page>
  );
}
