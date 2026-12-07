import { motion, AnimatePresence } from 'framer-motion';
import { Img3D } from '@shared/ui/Img3D';
import { Banners } from '@shared/ui/Banners';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { Avatar, CountUp, Page, useToast } from '@shared/ui/kit';
import { MapView } from '@shared/ui/MapView';
import { useSession } from '@shared/ui/session';
import { offsetKm } from '@shared/lib/geo';
import { rupees } from '@shared/lib/pricing';
import { useCaptain } from '../state/captain';
import { hours, useStats } from '../useStats';

export function Home() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, connected } = useSession();
  const { online, setOnline, location, ride } = useCaptain();
  const { stats } = useStats(ride?.status);

  const heat = [
    { at: offsetKm(location, 1.1, 320), radiusM: 700 },
    { at: offsetKm(location, 1.6, 120), radiusM: 550 },
  ];

  const toggle = () => {
    if (!connected) {
      toast('Server se connect nahi hai. Internet check karein.', 'error');
      return;
    }
    setOnline(!online);
    toast(online ? 'Aap offline ho gaye' : 'Aap online hain — rides aane lagengi', online ? 'info' : 'success');
  };

  const inc = stats?.incentive;

  return (
    <Page>
      <header className="stack gap-16 shrink-0" style={{ background: 'var(--brand-900)', color: '#fff', padding: 'calc(var(--safe-top) + 6px) 16px 56px' }}>
        <div className="row gap-12">
          <Avatar name={user?.name ?? 'Captain'} size={46} bg="var(--brand-600)" fg="#fff" />
          <span className="stack grow gap-4" style={{ minWidth: 0 }}>
            <span className="t-h3 ellipsis">{user?.name}</span>
            <span className="t-sm ellipsis" style={{ color: 'var(--brand-300)' }}>{user?.vehicle?.plate} · ★ {user?.rating.toFixed(1)}</span>
          </span>
          <motion.button type="button" role="switch" aria-checked={online} aria-label="Online / Offline" whileTap={{ scale: 0.95 }} onClick={toggle} className="row gap-8 shrink-0" style={{ height: 42, padding: '0 14px 0 4px', borderRadius: 21, border: 0, cursor: 'pointer', fontWeight: 800, fontSize: 14, background: online ? 'var(--lime)' : '#3F3A52', color: online ? 'var(--ink)' : '#fff', flexDirection: online ? 'row' : 'row' }}>
            <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 30 }} style={{ width: 34, height: 34, borderRadius: 17, background: online ? 'var(--success-solid)' : '#8A8698', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="power" size={18} color="#fff" stroke={2.6} />
            </motion.span>
            {online ? 'Online' : 'Offline'}
          </motion.button>
        </div>
        <div className="grid-3">
          {[
            { k: 'Aaj ki kamai', v: <CountUp value={stats?.today.amount ?? 0} prefix="₹" />, lime: true },
            { k: 'Rides', v: <CountUp value={stats?.today.rides ?? 0} /> },
            { k: 'Online', v: hours(stats?.today.onlineMin ?? 0) },
          ].map((t) => (
            <div key={t.k} className="stack gap-4" style={{ borderRadius: 16, background: '#2E2650', padding: '10px 12px' }}>
              <span className="t-xs" style={{ color: 'var(--brand-300)' }}>{t.k}</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: t.lime ? 'var(--lime)' : '#fff' }}>{t.v}</span>
            </div>
          ))}
        </div>
      </header>

      <div className="scroll stack gap-12" style={{ marginTop: -40, padding: '0 16px 16px' }}>
        <Banners
          height={140}
          slides={[
            { id: 'peak', kicker: 'PEAK HOURS', title: '6–9 pm: 1.5x kamai', sub: 'Office time mein zyada rides', cta: 'Online rahein', bg: '#7C2D12', art: <Img3D name="fire" size={108} /> },
            { id: 'inc', kicker: 'AAJ KA TARGET', title: '18 rides = ₹150 bonus', sub: 'Har din naya incentive', cta: 'Progress dekhein', bg: '#4C1D95', art: <Img3D name="trophy" size={108} /> },
            { id: 'ref', kicker: 'REFER', title: 'Captain laao, ₹500 kamao', sub: 'Dost ki 10 rides poori hone par', cta: 'Refer karein', bg: '#14532D', art: <Img3D name="money_bag" size={108} />, onClick: () => nav('/profile') },
            { id: 'ins', kicker: 'SURAKSHA', title: '₹5 lakh accident cover', sub: 'Har ride par free insurance', cta: 'Details', bg: '#1E3A8A', art: <Img3D name="shield" size={104} /> },
          ]}
        />

        <div className="card shadow" style={{ padding: 0, overflow: 'hidden', position: 'relative', height: 220 }}>
          <MapView center={location} me={location} heat={heat} zoom={14} />
          <span className="row gap-6 t-xs" style={{ position: 'absolute', left: 12, bottom: 12, zIndex: 1, padding: '8px 12px', borderRadius: 14, background: '#fff', boxShadow: 'var(--shadow-md)', color: 'var(--ink)' }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--brand-500)' }} />Purple zone = zyada demand
          </span>
        </div>

        <AnimatePresence mode="wait">
          {online ? (
            <motion.div key="on" className="row gap-12 card" style={{ background: 'var(--lime)' }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <span className="shrink-0" style={{ position: 'relative', width: 14, height: 14 }}>
                <motion.span style={{ position: 'absolute', inset: 0, borderRadius: 7, background: 'var(--brand-900)' }} animate={{ scale: [1, 2.2], opacity: [0.6, 0] }} transition={{ repeat: Infinity, duration: 1.4 }} />
                <span style={{ position: 'absolute', inset: 0, borderRadius: 7, background: 'var(--brand-900)' }} />
              </span>
              <span className="stack grow gap-4">
                <span className="t-h3">Rides dhoondh rahe hain…</span>
                <span className="t-sm t-semi" style={{ color: 'var(--ink-2)' }}>Purple zone ke paas rahein, request yahin aayegi</span>
              </span>
            </motion.div>
          ) : (
            <motion.button key="off" type="button" className="btn btn-primary" onClick={toggle} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} whileTap={{ scale: 0.97 }}>
              <Icon name="power" size={20} stroke={2.6} />Go Online · Kamana shuru karein
            </motion.button>
          )}
        </AnimatePresence>

        {inc && (
          <div className="card stack gap-10">
            <div className="row between gap-12">
              <h2 className="t-h3">Aaj ka incentive</h2>
              <span className="pill pill-soft" style={{ fontSize: 12, padding: '4px 10px' }}>+{rupees(inc.bonus)} bonus</span>
            </div>
            <p className="t-sm t-muted">{inc.done >= inc.target ? 'Target poora! Bonus aapke wallet mein jayega.' : `${inc.target - inc.done} aur rides poori karein 9 pm se pehle`}</p>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${inc.target}, minmax(0, 1fr))`, gap: 3 }} aria-label={`${inc.done} of ${inc.target} rides`}>
              {Array.from({ length: inc.target }, (_, i) => (
                <motion.span key={i} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: i * 0.02 }} style={{ height: 8, borderRadius: 4, background: i < inc.done ? 'var(--brand-600)' : 'var(--brand-100)' }} />
              ))}
            </div>
            <div className="row between t-xs t-muted"><span>{inc.done} / {inc.target} rides</span><span>Ends 9:00 pm</span></div>
          </div>
        )}

        <div className="grid-2">
          <button type="button" className="card stack gap-4" style={{ border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => nav('/earnings')}>
            <span className="t-xs t-muted">Wallet balance</span>
            <span className="t-h2">{rupees(stats?.walletBalance ?? 0)}</span>
            <span className="t-xs t-brand">Withdraw →</span>
          </button>
          <div className="card stack gap-4">
            <span className="t-xs t-muted">Is hafte</span>
            <span className="t-h2">{rupees(stats?.week.amount ?? 0)}</span>
            <span className="t-xs t-success">{stats?.week.rides ?? 0} rides</span>
          </div>
        </div>
      </div>
    </Page>
  );
}
