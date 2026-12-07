import { useState } from 'react';
import { Img3D, type Img3DName } from '@shared/ui/Img3D';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { Button, Logo, Page, itemVariants, listVariants, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { useSession } from '@shared/ui/session';
import type { User, VehicleId } from '@shared/lib/types';
import { VEHICLES } from '@shared/lib/pricing';

const TYPES: { id: VehicleId; name: string }[] = VEHICLES.map((v) => ({ id: v.id, name: v.name }));

export const DOCS: { key: string; name: string; sub: string; img: Img3DName }[] = [
  { key: 'dl', name: 'Driving Licence', sub: 'Front & back photo', img: 'identification_card' },
  { key: 'rc', name: 'Vehicle RC', sub: 'Registration certificate', img: 'page_facing_up' },
  { key: 'aadhaar', name: 'Aadhaar card', sub: 'Identity proof', img: 'identification_card' },
  { key: 'pan', name: 'PAN card', sub: 'Tax ke liye', img: 'credit_card' },
  { key: 'selfie', name: 'Profile selfie', sub: 'Face verification', img: 'mobile_phone' },
  { key: 'bank', name: 'Bank account', sub: 'Payout ke liye', img: 'bank' },
];

export function Onboard() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, api, setUser } = useSession();
  const [name, setName] = useState(user?.name === 'Captain' ? '' : user?.name ?? '');
  const [type, setType] = useState<VehicleId>(user?.vehicle?.type ?? 'bike');
  const [model, setModel] = useState(user?.vehicle?.model ?? '');
  const [plate, setPlate] = useState(user?.vehicle?.plate ?? '');
  const [busy, setBusy] = useState(false);
  const plateOk = /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?[A-Z]{0,2}\s?\d{4}$/.test(plate.trim().toUpperCase());
  const ok = name.trim().length >= 2 && plateOk;

  const submit = async () => {
    setBusy(true);
    try {
      const r = await api.put<{ user: User }>('/api/me', { name, vehicle: { type, model, plate: plate.toUpperCase().replace(/\s+/g, ' ').trim(), color: 'Black' } });
      setUser(r.user);
      toast('Registration save ho gaya', 'success');
      nav('/home', { replace: true });
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const docs = user?.documents ?? {};
  const done = Object.values(docs).filter((d) => d !== 'pending').length + (plateOk ? 1 : 0);

  return (
    <Page>
      <header className="stack gap-14 shrink-0" style={{ background: 'var(--brand-900)', color: '#fff', padding: 'calc(var(--safe-top) + 6px) 20px 20px' }}>
        <div className="row gap-10"><Logo size={40} /><span className="t-sm t-strong" style={{ color: 'var(--brand-300)' }}>2xRide <span style={{ color: 'var(--lime)' }}>Captain</span></span></div>
        <h1 className="t-h1">Captain registration</h1>
        <div className="stack gap-6">
          <div className="row between t-xs" style={{ color: 'var(--brand-300)' }}><span>Profile complete</span><span>{done} / 7</span></div>
          <div className="progress" style={{ background: '#2E2650' }}><motion.div style={{ background: 'var(--lime)' }} initial={{ width: 0 }} animate={{ width: `${(done / 7) * 100}%` }} /></div>
        </div>
      </header>
      <div className="scroll stack gap-14 pad">
        <div className="field">
          <label className="field-label" htmlFor="cname">Poora naam</label>
          <div className="input-wrap"><input id="cname" value={name} maxLength={40} placeholder="Jaise: Rahul Kumar" onChange={(e) => setName(e.target.value)} /></div>
        </div>
        <h2 className="t-h3">Aapki gaadi kaunsi hai?</h2>
        <motion.div className="grid-4" style={{ gap: 8 }} variants={listVariants} initial="hidden" animate="show" role="radiogroup" aria-label="Vehicle type">
          {TYPES.map((t) => (
            <motion.button key={t.id} type="button" role="radio" aria-checked={type === t.id} variants={itemVariants} whileTap={{ scale: 0.94 }} onClick={() => setType(t.id)} className={`option stack ${type === t.id ? 'selected' : ''}`} style={{ alignItems: 'center', padding: '8px 2px', gap: 2 }}>
              <Vehicle kind={t.id} width={56} />
              <span className="t-xs center" style={{ color: 'var(--ink)' }}>{t.name}</span>
            </motion.button>
          ))}
        </motion.div>
        <div className="grid-2">
          <div className="field">
            <label className="field-label" htmlFor="model">Model</label>
            <div className="input-wrap" style={{ height: 50 }}><input id="model" value={model} placeholder="Honda Shine" onChange={(e) => setModel(e.target.value)} style={{ fontSize: 15 }} /></div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="plate">Vehicle number</label>
            <div className="input-wrap" style={{ height: 50, borderColor: plate && !plateOk ? 'var(--danger-solid)' : undefined }}><input id="plate" value={plate} placeholder="UP16 AB 2041" onChange={(e) => setPlate(e.target.value.toUpperCase())} style={{ fontSize: 15 }} /></div>
          </div>
        </div>
        {plate && !plateOk && <p className="input-error">Number is format mein daaliye: UP16 AB 2041</p>}

        <h2 className="t-h3">Documents</h2>
        <div className="card" style={{ padding: '2px 14px' }}>
          {DOCS.map((d) => {
            const st = docs[d.key] ?? 'pending';
            const [label, cls, icon] = st === 'verified' ? ['Verified', 'pill-success', 'check'] : st === 'review' ? ['In review', 'pill-warn', 'clock'] : ['Upload', 'pill-brand', 'upload'];
            return (
              <div key={d.key} className="menu-row" style={{ cursor: 'default' }}>
                <span style={{ position: 'relative' }} className="shrink-0">
                  <span className="ic-tile" style={{ width: 44, height: 44, background: 'var(--brand-50)' }}><Img3D name={d.img} size={32} /></span>
                  <span style={{ position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', background: st === 'verified' ? 'var(--success)' : st === 'review' ? 'var(--warn)' : 'var(--brand-600)' }}>
                    <Icon name={icon} size={11} color="#fff" stroke={3} />
                  </span>
                </span>
                <span className="stack grow gap-4"><span className="t-body t-strong">{d.name}</span><span className="t-sm t-muted">{d.sub}</span></span>
                {st === 'pending' ? (
                  <button type="button" className={`pill ${cls}`} style={{ border: 0, padding: '0 14px', minHeight: 38, borderRadius: 19, fontSize: 12, cursor: 'pointer' }} onClick={async () => {
                    try {
                      const r = await api.post<{ user: User }>(`/api/captain/documents/${d.key}`);
                      setUser(r.user);
                      toast(`${d.name} upload ho gaya, review mein hai`, 'success');
                    } catch (e: any) {
                      toast(e.message, 'error');
                    }
                  }}>{label}</button>
                ) : (
                  <span className={`pill ${cls}`}>{label}</span>
                )}
              </div>
            );
          })}
        </div>
        <Button onClick={submit} loading={busy} disabled={!ok}>Save &amp; continue</Button>
      </div>
    </Page>
  );
}
