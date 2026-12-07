import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Icon } from '@shared/ui/Icon';
import { Avatar, Button, Modal, OtpInput, Page, useToast } from '@shared/ui/kit';
import { MapView } from '@shared/ui/MapView';
import { rupees, vehicleById } from '@shared/lib/pricing';
import { formatKm, haversineKm } from '@shared/lib/geo';
import { useCaptain } from '../state/captain';
import { LOCAL_MODE } from '@shared/lib/api';

export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

export function Pickup() {
  const toast = useToast();
  const { ride, location, action } = useCaptain();
  const [otp, setOtp] = useState('');
  const [otpErr, setOtpErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (!ride || !['accepted', 'arrived'].includes(ride.status)) return null; // RideRouter decides the screen; avoids racing it during page transitions
  const arrived = ride.status === 'arrived';
  const km = haversineKm(location, ride.pickup) * 1.3;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e: any) {
      if (arrived) {
        setOtpErr(e.message);
        setOtp('');
      } else toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <div className="map-area" style={{ height: 'min(340px, 40dvh)' }}>
        <MapView center={ride.pickup} pickup={ride.pickup} captain={location} route="captain-pickup" />
        <div className="map-overlay-top">
          <div className="row gap-12 grow" style={{ borderRadius: 20, background: 'var(--brand-900)', color: '#fff', padding: '10px 12px', boxShadow: 'var(--shadow-md)' }}>
            <span className="ic-tile" style={{ background: 'var(--lime)', width: 44, height: 44 }}><Icon name="navigate" size={24} color="var(--ink)" stroke={2.6} /></span>
            <span className="stack grow gap-4" style={{ minWidth: 0 }}>
              <span className="t-h2">{arrived ? 'Pickup par' : formatKm(km)}</span>
              <span className="t-sm ellipsis" style={{ color: 'var(--brand-300)' }}>{ride.pickup.name}</span>
            </span>
            <a href={mapsLink(ride.pickup.lat, ride.pickup.lng)} target="_blank" rel="noreferrer" className="pill" style={{ background: '#2E2650', color: 'var(--lime)', padding: '10px 12px', fontSize: 12 }}>Navigate</a>
          </div>
        </div>
      </div>

      <div className="sheet">
        <span className="sheet-handle" />
        <div className="scroll stack gap-14" style={{ padding: '6px 16px 12px' }}>
          <div className="row gap-12">
            <Avatar name={ride.customerName} size={50} />
            <span className="stack grow gap-4" style={{ minWidth: 0 }}>
              <span className="t-h3 ellipsis">{ride.customerName}</span>
              <span className="t-sm t-muted">★ {ride.customerRating.toFixed(1)} · {ride.payment.toUpperCase()} · {rupees(ride.quote.total)}</span>
            </span>
            <a href={`tel:+91${ride.customerPhone}`} aria-label="Rider ko call karein" className="icon-btn" style={{ background: 'var(--success-bg)' }}><Icon name="phone" size={20} color="var(--success)" /></a>
            <a href={`sms:+91${ride.customerPhone}`} aria-label="Rider ko message karein" className="icon-btn"><Icon name="chat" size={20} color="var(--brand-600)" /></a>
          </div>
          <div className="card tint row gap-10">
            <span className="dot-pick" />
            <span className="stack grow gap-4" style={{ minWidth: 0 }}>
              <span className="t-body t-strong">{ride.pickup.name}</span>
              <span className="t-sm t-muted ellipsis">{ride.pickup.address}</span>
            </span>
            <span className="pill pill-soft">{vehicleById(ride.vehicle).name}</span>
          </div>
          {ride.parcel && <span className="pill pill-warn" style={{ alignSelf: 'flex-start', fontSize: 12, padding: '6px 10px' }}>Parcel: {ride.parcel.type}{ride.parcel.note ? ` · ${ride.parcel.note}` : ''}</span>}
          <AnimatePresence>
            {arrived && (
              <motion.div className="stack gap-10" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                <span className="t-h3">Rider se 4-digit OTP poochhein</span>
                <OtpInput value={otp} onChange={(v) => { setOtp(v); setOtpErr(''); }} error={!!otpErr} label="Ride OTP digit" />
                {otpErr && <p className="input-error" role="alert">{otpErr}</p>}
                {LOCAL_MODE && ride.customerId.startsWith('demo_') && <span className="t-sm t-muted">Demo rider ka OTP: <b>1235</b></span>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="stack gap-8" style={{ padding: '8px 16px var(--safe-bottom)', background: '#fff' }}>
          {arrived ? (
            <Button variant="success" loading={busy} disabled={otp.length !== 4} onClick={() => run(() => action('start', { otp }))}>Verify OTP &amp; Start ride</Button>
          ) : (
            <Button loading={busy} onClick={() => run(() => action('arrive'))} icon="pin">Pickup par pahunch gaya</Button>
          )}
          <button type="button" className="t-sm t-strong t-danger" style={{ background: 'none', border: 0, padding: 10, cursor: 'pointer' }} onClick={() => setCancelOpen(true)}>Ride cancel karein</button>
        </div>
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Ride cancel karein?">
        <p className="t-body t-muted">Baar-baar cancel karne se aapki acceptance rating kam hoti hai. Ride kisi aur captain ko de di jayegi.</p>
        <Button variant="danger" loading={busy} onClick={() => run(async () => { await action('cancel'); setCancelOpen(false); toast('Ride cancel kar di'); })}>Haan, cancel karein</Button>
        <Button variant="outline" onClick={() => setCancelOpen(false)}>Nahi, ride continue karein</Button>
      </Modal>
    </Page>
  );
}
