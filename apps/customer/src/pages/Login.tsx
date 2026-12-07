import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BackButton, Logo, Page } from '@shared/ui/kit';
import { PhoneLogin } from '@shared/ui/PhoneLogin';
import { Vehicle } from '@shared/ui/Vehicle';

export function Login() {
  const nav = useNavigate();
  const hero = (
    <div style={{ height: 250, flexShrink: 0, background: 'var(--brand-50)', position: 'relative', overflow: 'hidden', borderRadius: '0 0 32px 32px' }}>
      <div aria-hidden="true" style={{ position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: '50%', background: 'var(--brand-100)' }} />
      <div className="row between" style={{ position: 'absolute', left: 20, right: 20, top: 'var(--safe-top)' }}>
        <BackButton to="/" variant="white" />
        <Logo size={46} />
      </div>
      <motion.div style={{ position: 'absolute', left: 6, bottom: 16 }} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }}>
        <Vehicle kind="parcel" width={92} />
      </motion.div>
      <motion.div style={{ position: 'absolute', left: '50%', marginLeft: -84, bottom: 18 }} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
        <Vehicle kind="prime" width={168} />
      </motion.div>
      <motion.div style={{ position: 'absolute', right: 4, bottom: 14 }} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
        <Vehicle kind="erick" width={100} />
      </motion.div>
    </div>
  );
  return (
    <Page>
      <PhoneLogin title="Welcome to 2xRide" subtitle="Apna mobile number daaliye, hum 4-digit OTP bhejenge." hero={hero} onDone={() => nav('/home', { replace: true })} />
    </Page>
  );
}
