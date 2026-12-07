import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { Button, Page, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { Img3D } from '@shared/ui/Img3D';
import { useSession } from '@shared/ui/session';
import { useCurrentPlace } from '@shared/ui/places';
import { quoteFor, rupees, vehicleById } from '@shared/lib/pricing';
import type { VehicleId } from '@shared/lib/types';
import { PARCEL_IMG, PARCEL_TYPES } from '../data';
import { isLive, useRide } from '../state/ride';

export function Parcel() {
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useSession();
  const { draft, setDraft, book, ride } = useRide();
  const { place } = useCurrentPlace();
  const [busy, setBusy] = useState(false);
  const pickup = draft.pickup ?? place;
  const mode: VehicleId = draft.vehicle === 'truck' ? 'truck' : 'parcel';

  useEffect(() => {
    if (draft.kind !== 'parcel') setDraft({ kind: 'parcel', vehicle: mode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const quote = draft.drop ? quoteFor(mode, pickup, draft.drop, draft.coupon) : null;

  const send = async () => {
    if (isLive(ride)) return nav('/ride');
    if (!draft.drop) return nav('/search?field=drop&next=/parcel');
    setBusy(true);
    try {
      setDraft({ pickup, kind: 'parcel', vehicle: mode });
      await book(mode);
      nav('/ride');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <div className="scroll stack">
        <div className="shrink-0 center" style={{ height: 250, background: 'var(--brand-100)', borderRadius: '0 0 36px 36px', position: 'relative', overflow: 'hidden', paddingTop: 'calc(var(--safe-top) + 18px)' }}>
          <div aria-hidden="true" style={{ position: 'absolute', left: -40, right: -40, bottom: -80, height: 160, borderRadius: '50%', background: 'var(--brand-200)' }} />
          <p className="t-sm t-semi t-muted" style={{ position: 'relative' }}>Kuch bhi. Kabhi bhi. Kahin bhi.</p>
          <h1 style={{ position: 'relative', fontSize: 38, fontWeight: 800, fontStyle: 'italic', letterSpacing: -1, color: 'var(--brand-700)' }}>2x PARCEL</h1>
          <motion.div style={{ position: 'absolute', left: 12, bottom: 26 }} animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2 }}><Vehicle kind="parcel" width={100} /></motion.div>
          <motion.div style={{ position: 'absolute', left: '50%', marginLeft: -66, bottom: 22 }} initial={{ x: -260 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 70 }}><Vehicle kind="bike" width={132} /></motion.div>
          <motion.div style={{ position: 'absolute', right: 6, bottom: 26 }} initial={{ x: 200 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 70, delay: 0.15 }}><Vehicle kind="truck" width={104} /></motion.div>
        </div>

        <div className="stack gap-12" style={{ padding: '0 16px 20px', marginTop: -14, position: 'relative' }}>
          <div className="card shadow stack gap-10">
            <div className="row gap-12" style={{ alignItems: 'flex-start' }}>
              <Icon name="pin" size={22} color="var(--success-solid)" />
              <span className="stack grow gap-4">
                <span className="t-h3">Pickup</span>
                <span className="t-sm t-muted">{pickup.name}, {pickup.address}</span>
              </span>
              <button type="button" aria-label="Pickup badlein" className="icon-btn" style={{ width: 40, height: 40 }} onClick={() => nav('/search?field=pickup&next=/parcel')}>
                <Icon name="edit" size={18} />
              </button>
            </div>
            <div className="divider-dash" style={{ marginLeft: 34 }} />
            <span className="t-sm t-strong" style={{ marginLeft: 34 }}>Sender: {user?.name} · {user?.phone}</span>
          </div>

          <motion.button type="button" whileTap={{ scale: 0.98 }} className="card shadow stack gap-10" style={{ border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => nav('/search?field=drop&next=/parcel')}>
            <span className="row gap-12"><span className="dot-drop" style={{ width: 14, height: 14, margin: '0 4px' }} /><span className="t-h3">Drop to</span></span>
            <span className="row gap-10" style={{ height: 50, borderRadius: 25, border: '2px solid var(--brand-600)', padding: '0 16px' }}>
              <Icon name="search" size={18} stroke={2.4} />
              <span className={`t-body t-semi ellipsis ${draft.drop ? '' : 't-muted'}`}>{draft.drop ? draft.drop.name : 'Drop address search karein'}</span>
            </span>
          </motion.button>

          <div className="card stack gap-10">
            <h2 className="t-h3">Kya bhej rahe hain?</h2>
            <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
              {PARCEL_TYPES.map((t) => (
                <button key={t} type="button" aria-pressed={draft.parcelType === t} className={`chip ${draft.parcelType === t ? 'active' : ''}`} style={{ paddingLeft: 6, height: 40, borderRadius: 20 }} onClick={() => setDraft({ parcelType: t })}>
                  <span style={{ width: 28, height: 28, borderRadius: 14, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Img3D name={PARCEL_IMG[t] ?? 'package'} size={22} /></span>{t}
                </button>
              ))}
            </div>
            <div className="input-wrap" style={{ height: 48 }}>
              <input aria-label="Delivery note" placeholder="Receiver ke liye note (optional)" value={draft.parcelNote} maxLength={120} onChange={(e) => setDraft({ parcelNote: e.target.value })} style={{ fontSize: 14, fontWeight: 600 }} />
            </div>
          </div>

          <div className="grid-2" role="radiogroup" aria-label="Delivery vehicle">
            {(['parcel', 'truck'] as VehicleId[]).map((v) => {
              const spec = vehicleById(v);
              const on = mode === v;
              const q = draft.drop ? quoteFor(v, pickup, draft.drop) : null;
              return (
                <motion.button key={v} type="button" role="radio" aria-checked={on} whileTap={{ scale: 0.96 }} onClick={() => setDraft({ vehicle: v })} className={`option stack ${on ? 'selected' : ''}`} style={{ alignItems: 'center', padding: 10, gap: 2 }}>
                  <Vehicle kind={v} width={78} />
                  <span className="t-h3">{spec.name}</span>
                  <span className="t-sm t-muted">{spec.seats} · {q ? rupees(q.total) : `${rupees(spec.minFare)} se`}</span>
                </motion.button>
              );
            })}
          </div>

          <Button onClick={send} loading={busy} iconRight={draft.drop ? 'arrow' : undefined}>
            {draft.drop && quote ? `Parcel book karein · ${rupees(quote.total)}` : 'Drop location chunein'}
          </Button>
          <p className="t-sm t-muted center">Mana kiye gaye items (sharaab, hathiyaar, drugs) nahi bhej sakte.</p>
        </div>
      </div>
    </Page>
  );
}
