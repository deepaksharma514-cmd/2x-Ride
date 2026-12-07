import { useState } from 'react';
import { motion } from 'framer-motion';
import { Icon } from '@shared/ui/Icon';
import { Button, Modal, Page, useToast } from '@shared/ui/kit';
import { MapView } from '@shared/ui/MapView';
import { rupees } from '@shared/lib/pricing';
import { addMinutesLabel, formatKm, haversineKm } from '@shared/lib/geo';
import { useCaptain } from '../state/captain';
import { mapsLink } from './Pickup';

export function Trip() {
  const toast = useToast();
  const { ride, location, action } = useCaptain();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!ride || ride.status !== 'started') return null; // RideRouter decides the screen; avoids racing it during page transitions

  const leftKm = haversineKm(location, ride.drop) * 1.3;
  const eta = Math.max(1, Math.round((leftKm / 24) * 60));

  const end = async () => {
    setBusy(true);
    try {
      await action('complete');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  return (
    <Page>
      <div className="map-area" style={{ height: 'min(420px, 50dvh)' }}>
        <MapView center={ride.drop} drop={ride.drop} captain={location} route="captain-drop" />
        <div className="map-overlay-top">
          <span className="row gap-8 grow t-sm t-strong" style={{ height: 46, borderRadius: 23, background: 'var(--success)', color: '#fff', justifyContent: 'center' }}>
            <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} style={{ width: 8, height: 8, borderRadius: 4, background: '#fff' }} />
            Ride chal rahi hai
          </span>
          <a href="tel:112" className="row gap-6" style={{ height: 46, padding: '0 16px', borderRadius: 23, background: 'var(--danger-solid)', color: '#fff', fontWeight: 800 }}><Icon name="sos" size={16} stroke={2.4} />SOS</a>
        </div>
      </div>
      <div className="sheet">
        <span className="sheet-handle" />
        <div className="scroll stack gap-14" style={{ padding: '6px 16px 12px' }}>
          <div className="grid-3">
            {[
              ['Drop ETA', addMinutesLabel(eta)],
              ['Baaki', formatKm(leftKm)],
              ['Fare', rupees(ride.quote.total)],
            ].map(([k, v], i) => (
              <div key={k} className="stack gap-4" style={{ borderRadius: 16, background: 'var(--brand-50)', padding: '10px 12px' }}>
                <span className="t-xs t-muted">{k}</span>
                <span className={`t-h3 ${i === 2 ? 't-brand' : ''}`}>{v}</span>
              </div>
            ))}
          </div>
          <div className="card bordered row gap-12">
            <span className="dot-drop" style={{ width: 12, height: 12 }} />
            <span className="stack grow gap-4" style={{ minWidth: 0 }}>
              <span className="t-body t-strong">{ride.drop.name}</span>
              <span className="t-sm t-muted ellipsis">Drop · {ride.customerName}</span>
            </span>
            <a href={mapsLink(ride.drop.lat, ride.drop.lng)} target="_blank" rel="noreferrer" className="btn btn-soft btn-sm">Navigate</a>
          </div>
        </div>
        <div style={{ padding: '8px 16px var(--safe-bottom)', background: '#fff' }}>
          <Button variant="danger" onClick={() => setConfirm(true)}>End ride</Button>
        </div>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Drop par pahunch gaye?">
        <p className="t-body t-muted">Ride end karne ke baad customer se {rupees(ride.quote.total)} ka payment liya jayega.</p>
        <Button variant="danger" loading={busy} onClick={end}>Haan, ride end karein</Button>
        <Button variant="outline" onClick={() => setConfirm(false)}>Abhi nahi</Button>
      </Modal>
    </Page>
  );
}
