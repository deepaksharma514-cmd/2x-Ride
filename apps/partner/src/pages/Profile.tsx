import { useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '@shared/ui/Icon';
import { Avatar, Button, Page, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { useSession } from '@shared/ui/session';
import { useCaptain } from '../state/captain';
import { DOCS } from './Onboard';

import { LOCAL_MODE as __L } from '@shared/lib/api';
const CUSTOMER_URL = __L ? '#' : (import.meta.env.VITE_CUSTOMER_URL as string) || `${location.protocol}//${location.hostname}:5173`;

export function Profile() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, logout } = useSession();
  const { setOnline } = useCaptain();
  if (!user) return null;
  const docs = user.documents ?? {};
  const verified = DOCS.filter((d) => docs[d.key] === 'verified').length;

  const menu: { label: string; icon: IconName; badge?: string; onClick: () => void }[] = [
    { label: 'Documents', icon: 'doc', badge: `${verified}/${DOCS.length} verified`, onClick: () => nav('/onboard') },
    { label: 'Vehicle details', icon: 'edit', onClick: () => nav('/onboard') },
    { label: 'Earnings & payout', icon: 'bank', onClick: () => nav('/earnings') },
    { label: 'Captain insurance', icon: 'shieldCheck', badge: 'Active', onClick: () => toast('₹5 lakh accident cover har ride par active hai') },
    { label: 'Refer a captain · ₹500', icon: 'users', onClick: async () => {
      const text = '2xRide Captain baniye aur roz kamaiye! Mera referral code: CAP500';
      try {
        if (navigator.share) await navigator.share({ title: '2xRide Captain', text });
        else { await navigator.clipboard.writeText(text); toast('Referral message copy ho gaya', 'success'); }
      } catch { /* dismissed */ }
    } },
    { label: 'Captain support 24x7', icon: 'help', onClick: () => (window.location.href = 'tel:+911800000000') },
  ];

  return (
    <Page>
      <div className="scroll stack">
        <header className="stack gap-8" style={{ background: 'var(--brand-900)', color: '#fff', padding: 'calc(var(--safe-top) + 16px) 16px 60px', alignItems: 'center', textAlign: 'center' }}>
          <Avatar name={user.name} size={76} bg="var(--brand-600)" fg="#fff" />
          <h1 className="t-h2">{user.name}</h1>
          <span className="pill" style={{ background: '#2E2650', color: 'var(--lime)', fontSize: 12, padding: '4px 10px' }}>Gold Captain · +91 {user.phone}</span>
        </header>
        <div className="stack gap-12" style={{ padding: '0 16px 20px', marginTop: -40, position: 'relative' }}>
          <div className="card shadow grid-3" style={{ padding: '14px 6px', gap: 0 }}>
            {[
              [`★ ${user.rating.toFixed(1)}`, 'Rating'],
              [`${verified}/${DOCS.length}`, 'Docs verified'],
              [user.vehicle ? user.vehicle.type.toUpperCase() : '—', 'Vehicle'],
            ].map(([v, k], i) => (
              <span key={k} className="stack center" style={{ gap: 2, borderRight: i < 2 ? '1px solid var(--line)' : 0 }}>
                <span className="t-h3" style={{ fontSize: 18 }}>{v}</span>
                <span className="t-xs t-muted">{k}</span>
              </span>
            ))}
          </div>
          {user.vehicle && (
            <div className="card row gap-12" style={{ background: 'var(--brand-100)' }}>
              <Vehicle kind={user.vehicle.type} width={92} />
              <span className="stack grow gap-4" style={{ minWidth: 0 }}>
                <span className="t-h3 ellipsis">{user.vehicle.model}</span>
                <span className="t-sm" style={{ color: 'var(--ink-2)' }}>{user.vehicle.color}</span>
                <span className="plate" style={{ alignSelf: 'flex-start' }}>{user.vehicle.plate}</span>
              </span>
            </div>
          )}
          <div className="card" style={{ padding: '4px 16px' }}>
            {menu.map((m) => (
              <button key={m.label} type="button" className="menu-row" onClick={m.onClick}>
                <Icon name={m.icon} size={22} color="var(--ink-2)" />
                <span className="grow">{m.label}</span>
                {m.badge && <span className="pill pill-success">{m.badge}</span>}
                <Icon name="chevron" size={18} color="#B8B4C6" stroke={2.4} />
              </button>
            ))}
          </div>
          <a className="btn btn-outline" href={CUSTOMER_URL} onClick={(e) => { if (__L) { e.preventDefault(); toast('2xRide customer app alag se install karein'); } }}><Icon name="swap" size={18} color="var(--brand-600)" />Customer app kholein</a>
          <Button variant="ghost-danger" icon="logout" onClick={() => { setOnline(false); logout(); nav('/', { replace: true }); }}>Logout</Button>
        </div>
      </div>
    </Page>
  );
}
