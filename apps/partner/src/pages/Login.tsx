import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Logo, Page } from '@shared/ui/kit';
import { PhoneLogin } from '@shared/ui/PhoneLogin';
import { Vehicle } from '@shared/ui/Vehicle';

export function Login() {
  const nav = useNavigate();
  const hero = (
    <div className="shrink-0" style={{ background: 'var(--brand-900)', color: '#fff', padding: 'calc(var(--safe-top) + 10px) 20px 0', borderRadius: '0 0 32px 32px', position: 'relative', overflow: 'hidden', height: 300 }}>
      <div aria-hidden="true" style={{ position: 'absolute', right: -80, top: -80, width: 240, height: 240, borderRadius: '50%', background: 'var(--brand-700)' }} />
      <div className="row gap-10" style={{ position: 'relative' }}>
        <Logo size={48} />
        <span className="t-h3">2xRide <span style={{ color: 'var(--lime)' }}>Captain</span></span>
      </div>
      <h2 className="t-h1" style={{ position: 'relative', marginTop: 18, color: '#fff' }}>Apne time par<br /><span style={{ color: 'var(--lime)' }}>roz kamaiye</span></h2>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 34, background: '#2E2650' }} aria-hidden="true" />
      <motion.div style={{ position: 'absolute', left: 8, bottom: 14 }} initial={{ x: -200 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 70 }}><Vehicle kind="bike" width={110} /></motion.div>
      <motion.div style={{ position: 'absolute', left: '50%', marginLeft: -60, bottom: 16 }} initial={{ y: 60 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 90, delay: 0.1 }}><Vehicle kind="auto" width={112} /></motion.div>
      <motion.div style={{ position: 'absolute', right: 6, bottom: 16 }} initial={{ x: 200 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 70, delay: 0.2 }}><Vehicle kind="cab" width={124} /></motion.div>
    </div>
  );
  return (
    <Page>
      <PhoneLogin
        dark
        title="Captain login"
        subtitle="Registered mobile number daaliye. Naye captain bhi yahin se join karein."
        hero={hero}
        onDone={(u) => nav(u.vehicle ? '/home' : '/onboard', { replace: true })}
      />
    </Page>
  );
}
