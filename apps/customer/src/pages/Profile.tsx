import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '@shared/ui/Icon';
import { Avatar, Button, CountUp, Modal, Page, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { Img3D } from '@shared/ui/Img3D';
import { useSession } from '@shared/ui/session';
import { rupees } from '@shared/lib/pricing';
import type { User } from '@shared/lib/types';

import { LOCAL_MODE as __L } from '@shared/lib/api';
const PARTNER_URL = __L ? '#' : (import.meta.env.VITE_PARTNER_URL as string) || `${location.protocol}//${location.hostname}:5174`;

export function Profile() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, api, setUser, logout } = useSession();
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [amount, setAmount] = useState(200);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const saveName = async () => {
    setBusy(true);
    try {
      const r = await api.put<{ user: User }>('/api/me', { name });
      setUser(r.user);
      setEditOpen(false);
      toast('Profile update ho gaya', 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const addMoney = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ user: User }>('/api/wallet/add', { amount });
      setUser(r.user);
      setAddOpen(false);
      toast(`${rupees(amount)} wallet mein add ho gaye`, 'success');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const menu: { label: string; icon: IconName; onClick: () => void }[] = [
    { label: 'My Rides', icon: 'clock', onClick: () => nav('/rides') },
    { label: 'Offers & Refer', icon: 'gift', onClick: () => nav('/offers') },
    { label: 'Saved places', icon: 'pin', onClick: () => nav('/search?field=drop') },
    { label: 'Safety & emergency', icon: 'shieldCheck', onClick: () => setSafetyOpen(true) },
    { label: 'Help & support', icon: 'help', onClick: () => (window.location.href = 'tel:+911800000000') },
  ];

  return (
    <Page>
      <div className="scroll stack gap-14" style={{ padding: 'calc(var(--safe-top) + 10px) 16px 20px' }}>
        <h1 className="t-h1">Profile</h1>
        <button type="button" className="card shadow row gap-14" style={{ border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => { setName(user.name); setEditOpen(true); }}>
          <Avatar name={user.name} size={58} bg="var(--brand-600)" fg="#fff" />
          <span className="stack grow gap-4">
            <span className="t-h2 ellipsis">{user.name}</span>
            <span className="t-sm t-muted">+91 {user.phone}</span>
            <span className="t-xs t-success">★ {user.rating.toFixed(1)} rider rating</span>
          </span>
          <Icon name="edit" size={20} />
        </button>

        <div className="card dark stack gap-14" style={{ position: 'relative', overflow: 'hidden' }}>
          <div aria-hidden="true" style={{ position: 'absolute', right: -40, top: -50, width: 150, height: 150, borderRadius: '50%', background: 'var(--brand-700)' }} />
          <div className="row between" style={{ position: 'relative', alignItems: 'flex-start' }}>
            <span className="stack gap-4">
              <span className="t-sm" style={{ color: 'var(--brand-300)' }}>2x Wallet</span>
              <span style={{ fontSize: 30, fontWeight: 800 }}><CountUp value={user.wallet} prefix="₹" /></span>
            </span>
            <motion.span animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 2.6 }}><Img3D name="money_bag" size={64} /></motion.span>
          </div>
          <div className="row gap-10" style={{ position: 'relative' }}>
            <Button variant="lime" size="md" icon="plus" onClick={() => setAddOpen(true)}>Add money</Button>
          </div>
        </div>

        <div className="card stack" style={{ padding: '4px 16px' }}>
          {menu.map((m) => (
            <button key={m.label} type="button" className="menu-row" onClick={m.onClick}>
              <Icon name={m.icon} size={22} color="var(--ink-2)" />
              <span className="grow">{m.label}</span>
              <Icon name="chevron" size={18} color="#B8B4C6" stroke={2.4} />
            </button>
          ))}
        </div>

        <motion.a href={PARTNER_URL} onClick={(e) => { if (__L) { e.preventDefault(); toast('2xRide Captain app alag se install karein'); } }} whileTap={{ scale: 0.98 }} className="row gap-12 card" style={{ background: 'var(--brand-100)', overflow: 'hidden' }}>
          <span className="stack grow gap-4">
            <span className="t-h3" style={{ color: 'var(--brand-700)' }}>Captain baniye</span>
            <span className="t-sm" style={{ color: 'var(--ink-2)' }}>Apni bike, auto ya cab se roz kamaiye</span>
          </span>
          <Vehicle kind="bike" width={96} />
        </motion.a>

        <Button variant="ghost-danger" icon="logout" onClick={() => { logout(); nav('/', { replace: true }); }}>Logout</Button>
        <p className="t-xs t-muted center" style={{ fontWeight: 600 }}>2xRide v1.0.0</p>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Profile edit karein">
        <div className="field">
          <label htmlFor="name" className="field-label">Aapka naam</label>
          <div className="input-wrap"><input id="name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></div>
        </div>
        <Button onClick={saveName} loading={busy} disabled={name.trim().length < 2}>Save karein</Button>
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Wallet mein add karein">
        <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
          {[100, 200, 500, 1000].map((a) => (
            <button key={a} type="button" className={`chip ${amount === a ? 'active' : ''}`} onClick={() => setAmount(a)}>{rupees(a)}</button>
          ))}
        </div>
        <p className="t-sm t-muted">Demo: amount turant add hota hai. Production mein ye Razorpay se charge hoga.</p>
        <Button onClick={addMoney} loading={busy}>{rupees(amount)} add karein</Button>
      </Modal>

      <Modal open={safetyOpen} onClose={() => setSafetyOpen(false)} title="Safety & emergency">
        <a className="btn btn-danger" href="tel:112"><Icon name="phone" size={20} stroke={2.4} />Emergency 112</a>
        <p className="t-sm t-muted">Har ride mein SOS button, live trip sharing aur verified captains milte hain.</p>
      </Modal>
    </Page>
  );
}
