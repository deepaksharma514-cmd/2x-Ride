import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { BackButton, Page, itemVariants, listVariants, useToast } from '@shared/ui/kit';
import { useCurrentPlace, usePlaceSearch, type PlaceResult } from '@shared/ui/places';
import { PRESET_PLACES } from '@shared/lib/places';
import { haversineKm, formatKm } from '@shared/lib/geo';
import type { Place } from '@shared/lib/types';
import { useRide } from '../state/ride';

const SAVED = [
  { label: 'Home', icon: 'home' as const, place: PRESET_PLACES.find((p) => p.name === 'Indirapuram')! },
  { label: 'Office', icon: 'office' as const, place: PRESET_PLACES.find((p) => p.name === 'Cyber Hub')! },
];

export function Search() {
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const next = params.get('next') || '/choose';
  const { draft, setDraft } = useRide();
  const { place: here } = useCurrentPlace();
  const [field, setField] = useState<'pickup' | 'drop'>(params.get('field') === 'pickup' ? 'pickup' : 'drop');
  const [pickupText, setPickupText] = useState(draft.pickup?.name ?? here.name);
  const [dropText, setDropText] = useState(draft.drop?.name ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const pickupRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLInputElement>(null);
  const query = field === 'pickup' ? (pickupText === draft.pickup?.name ? '' : pickupText) : dropText === draft.drop?.name ? '' : dropText;
  const { results, loading } = usePlaceSearch(query, draft.pickup ?? here);

  useEffect(() => {
    (field === 'pickup' ? pickupRef : dropRef).current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (p: Place) => {
    if (field === 'pickup') {
      setDraft({ pickup: p });
      setPickupText(p.name);
      if (draft.drop) return nav(next);
      setField('drop');
      dropRef.current?.focus();
      return;
    }
    const pickup = draft.pickup ?? here;
    if (haversineKm(pickup, p) < 0.25) {
      toast('Drop location pickup ke bahut paas hai', 'error');
      return;
    }
    setDraft({ drop: p, pickup });
    setDropText(p.name);
    nav(next);
  };

  const resolve = async (r: PlaceResult) => {
    setBusy(r.id);
    try {
      choose(await r.resolve());
    } catch {
      toast('Location load nahi hui, dobara try karein', 'error');
    } finally {
      setBusy(null);
    }
  };

  const swap = () => {
    if (!draft.drop) return;
    const p = draft.pickup ?? here;
    setDraft({ pickup: draft.drop, drop: p });
    setPickupText(draft.drop.name);
    setDropText(p.name);
  };

  const ref = draft.pickup ?? here;

  return (
    <Page>
      <div className="stack gap-14 shrink-0" style={{ padding: 'var(--safe-top) 16px 18px', background: 'var(--brand-50)', borderRadius: '0 0 28px 28px' }}>
        <div className="row gap-12">
          <BackButton variant="white" />
          <h1 className="t-h2 grow">{field === 'pickup' ? 'Pickup location' : 'Kahan jaana hai?'}</h1>
        </div>
        <div className="card shadow row gap-12" style={{ padding: '6px 14px', alignItems: 'stretch' }}>
          <div className="stack" style={{ alignItems: 'center', padding: '22px 0', gap: 4 }}>
            <span className="dot-pick" />
            <span className="route-line" />
            <span className="dot-drop" />
          </div>
          <div className="stack grow">
            <label className="stack gap-4" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
              <span className="t-xs t-muted">PICKUP</span>
              <input ref={pickupRef} value={pickupText} onFocus={() => setField('pickup')} onChange={(e) => setPickupText(e.target.value)} placeholder="Pickup search karein" style={{ border: 0, outline: 0, padding: 0, height: 30, fontSize: 15, fontWeight: 700, background: 'transparent', width: '100%' }} />
            </label>
            <label className="stack gap-4" style={{ padding: '10px 0' }}>
              <span className="t-xs t-brand">DROP</span>
              <input ref={dropRef} value={dropText} onFocus={() => setField('drop')} onChange={(e) => setDropText(e.target.value)} placeholder="Drop location search karein" style={{ border: 0, outline: 0, padding: 0, height: 30, fontSize: 15, fontWeight: 700, background: 'transparent', width: '100%' }} />
            </label>
          </div>
          <button type="button" aria-label="Pickup aur drop badlein" onClick={swap} disabled={!draft.drop} style={{ alignSelf: 'center', width: 40, height: 40, borderRadius: 20, border: 0, background: 'var(--brand-50)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: draft.drop ? 1 : 0.4 }}>
            <Icon name="swap" size={18} color="var(--brand-600)" stroke={2.4} />
          </button>
        </div>
      </div>

      <div className="scroll stack gap-14 pad">
        <div className="chips-scroll">
          {field === 'pickup' && (
            <button type="button" className="chip" onClick={() => choose(here)}>
              <Icon name="gps" size={16} color="var(--brand-600)" />Current location
            </button>
          )}
          {SAVED.map((s) => (
            <button key={s.label} type="button" className="chip" onClick={() => choose(s.place)}>
              <Icon name={s.icon} size={16} color="var(--brand-600)" />{s.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={`${field}-${query}`} className="stack" variants={listVariants} initial="hidden" animate="show">
            {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 52, margin: '8px 0' }} />)}
            {!loading && results.length === 0 && (
              <div className="empty">
                <Icon name="search" size={32} color="var(--brand-300)" />
                <span className="t-body">“{query}” ke liye koi jagah nahi mili</span>
              </div>
            )}
            {!loading &&
              results.map((r) => (
                <motion.button key={r.id} type="button" variants={itemVariants} className="list-row" onClick={() => resolve(r)} disabled={!!busy}>
                  <span className="ic-circle"><Icon name="pin" size={18} color="var(--brand-600)" /></span>
                  <span className="stack grow gap-4">
                    <span className="t-body t-strong ellipsis">{r.name}</span>
                    <span className="t-sm t-muted ellipsis">{r.address}</span>
                  </span>
                  {busy === r.id ? (
                    <span className="spinner" style={{ width: 18, height: 18, borderRadius: '50%', border: '3px solid var(--brand-600)', borderRightColor: 'transparent', animation: 'spin .8s linear infinite' }} />
                  ) : (
                    (() => {
                      const pp = PRESET_PLACES.find((p) => p.name === r.name);
                      return pp ? <span className="t-xs t-muted shrink-0">{formatKm(haversineKm(ref, pp) * 1.3)}</span> : null;
                    })()
                  )}
                </motion.button>
              ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </Page>
  );
}
