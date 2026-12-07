import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button, OtpInput, useInterval, useToast } from './kit';
import { useSession } from './session';
import type { User } from '../lib/types';

interface Props {
  title: string;
  subtitle: string;
  hero: ReactNode;
  dark?: boolean;
  onDone: (user: User, isNew: boolean) => void;
}

/** Phone number + OTP login, shared by both apps. OTP is checked by the server (1235 for now). */
export function PhoneLogin({ title, subtitle, hero, dark, onDone }: Props) {
  const { api, role, setSession, config } = useSession();
  const toast = useToast();
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [timer, setTimer] = useState(0);
  const valid = /^[6-9]\d{9}$/.test(phone);

  useInterval(() => setTimer((t) => Math.max(0, t - 1)), timer > 0 ? 1000 : null);

  const sendOtp = async () => {
    if (!valid) {
      setErr('Sahi 10-digit mobile number daaliye');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await api.post('/api/auth/request-otp', { phone, role });
      setStep('otp');
      setOtp('');
      setTimer(30);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (code = otp) => {
    if (code.length !== 4) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api.post<{ token: string; user: User; isNew: boolean }>('/api/auth/verify', { phone, otp: code, role });
      setSession(r.token, r.user);
      toast('Login ho gaya', 'success');
      onDone(r.user, r.isNew);
    } catch (e: any) {
      setErr(e.message);
      setOtp('');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (otp.length === 4 && step === 'otp' && !busy) verify(otp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp]);

  return (
    <div className="scroll stack" style={{ background: 'var(--surface)' }}>
      {hero}
      <div className="stack gap-20 pad" style={{ padding: '24px 20px 28px', flex: 1 }}>
        <div className="stack gap-8">
          <h1 className="t-h1">{step === 'phone' ? title : 'OTP verify karein'}</h1>
          <p className="t-body t-muted">
            {step === 'phone' ? subtitle : <>+91 {phone.slice(0, 5)} {phone.slice(5)} par bheja gaya 4-digit OTP daaliye</>}
          </p>
        </div>
        <AnimatePresence mode="wait">
          {step === 'phone' ? (
            <motion.div key="phone" className="field" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <label htmlFor="phone" className="field-label">Mobile number</label>
              <div className="input-wrap">
                <span className="prefix">+91</span>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={phone}
                  maxLength={10}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                    setErr('');
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && sendOtp()}
                />
              </div>
            </motion.div>
          ) : (
            <motion.div key="otp" className="stack gap-12" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <OtpInput value={otp} onChange={(v) => { setOtp(v); setErr(''); }} error={!!err} />
              <div className="row between t-sm">
                <button type="button" className="t-brand t-strong" style={{ background: 'none', border: 0, padding: '8px 0', cursor: 'pointer' }} onClick={() => setStep('phone')}>
                  Number badlein
                </button>
                {timer > 0 ? (
                  <span className="t-muted">Resend in <b className="t-brand">00:{String(timer).padStart(2, '0')}</b></span>
                ) : (
                  <button type="button" className="t-brand t-strong" style={{ background: 'none', border: 0, padding: '8px 0', cursor: 'pointer' }} onClick={sendOtp}>OTP dobara bhejein</button>
                )}
              </div>
              {config?.otpHint && (
                <div className="card tint row gap-8 t-sm" style={{ padding: '10px 12px' }}>
                  <span className="pill pill-brand">DEMO</span>
                  <span>Testing OTP: <b>{config.otpHint}</b></span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {err && <p className="input-error" role="alert">{err}</p>}
        <div style={{ flex: 1 }} />
        {step === 'phone' ? (
          <Button onClick={sendOtp} loading={busy} disabled={!valid} variant={dark ? 'dark' : 'primary'}>Get OTP</Button>
        ) : (
          <Button onClick={() => verify()} loading={busy} disabled={otp.length !== 4} variant={dark ? 'dark' : 'primary'}>Verify &amp; Continue</Button>
        )}
        <p className="t-sm t-muted center">Continue karke aap Terms &amp; Privacy Policy accept karte hain</p>
      </div>
    </div>
  );
}
