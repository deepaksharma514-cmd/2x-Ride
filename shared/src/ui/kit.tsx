import { createContext, useCallback, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, type HTMLMotionProps } from 'framer-motion';
import { NavLink, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';
import logo from '../assets/logo.png';

export { logo };

/* ---------------- Page transition ---------------- */
export function Page({ children, className = '', dark = false }: { children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <motion.main
      className={`screen ${className}`}
      style={dark ? { background: 'var(--brand-900)' } : undefined}
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 380, damping: 36, mass: 0.7 }}
    >
      {children}
    </motion.main>
  );
}

/* ---------------- Buttons ---------------- */
type BtnProps = Omit<HTMLMotionProps<'button'>, 'children'> & {
  variant?: 'primary' | 'lime' | 'dark' | 'success' | 'danger' | 'outline' | 'soft' | 'ghost-danger';
  size?: 'lg' | 'md' | 'sm';
  loading?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  children?: ReactNode;
};
export function Button({ variant = 'primary', size = 'lg', loading, icon, iconRight, children, className = '', disabled, ...rest }: BtnProps) {
  const sz = size === 'md' ? 'btn-md' : size === 'sm' ? 'btn-sm' : '';
  return (
    <motion.button
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      className={`btn btn-${variant} ${sz} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === 'sm' ? 16 : 20} stroke={2.4} /> : null}
      {children}
      {!loading && iconRight ? <Icon name={iconRight} size={20} stroke={2.6} /> : null}
    </motion.button>
  );
}

export function IconButton({ icon, label, onClick, variant = '', badge, color }: { icon: IconName; label: string; onClick?: () => void; variant?: '' | 'white' | 'dark'; badge?: boolean; color?: string }) {
  return (
    <motion.button whileTap={{ scale: 0.9 }} type="button" className={`icon-btn ${variant}`} aria-label={label} onClick={onClick}>
      <Icon name={icon} size={20} stroke={2.2} color={color ?? (variant === 'dark' ? '#fff' : 'var(--ink)')} />
      {badge && <span className="dot-badge" />}
    </motion.button>
  );
}

export function BackButton({ to, variant = '' }: { to?: string; variant?: '' | 'white' | 'dark' }) {
  const nav = useNavigate();
  return <IconButton icon="back" label="Back" variant={variant} onClick={() => (to ? nav(to) : nav(-1))} />;
}

export function TopBar({ title, back, right, dark, sub }: { title: ReactNode; back?: string | true; right?: ReactNode; dark?: boolean; sub?: ReactNode }) {
  return (
    <header className={`topbar ${dark ? 'dark' : ''}`}>
      {back && <BackButton to={back === true ? undefined : back} variant={dark ? 'dark' : ''} />}
      <div className="grow stack">
        <h1 className="t-h2 ellipsis">{title}</h1>
        {sub && <span className={`t-sm ${dark ? '' : 't-muted'}`} style={dark ? { color: 'var(--brand-300)' } : undefined}>{sub}</span>}
      </div>
      {right}
    </header>
  );
}

/* ---------------- Bottom navigation ---------------- */
export interface NavItem { to: string; label: string; icon: IconName }
export function BottomNav({ items }: { items: NavItem[] }) {
  return (
    <nav className="bottom-nav" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }} aria-label="Main">
      {items.map((it) => (
        <NavLink key={it.to} to={it.to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          {({ isActive }) => (
            <>
              <span className="nav-pill">
                {isActive && <motion.span layoutId="navpill" style={{ position: 'absolute', inset: 0, borderRadius: 15, background: 'var(--brand-100)' }} transition={{ type: 'spring', stiffness: 500, damping: 35 }} />}
                <Icon name={it.icon} size={22} color={isActive ? 'var(--brand-600)' : 'var(--muted)'} style={{ position: 'relative' }} />
              </span>
              {it.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

/* ---------------- Toasts ---------------- */
type ToastKind = 'info' | 'error' | 'success';
const ToastCtx = createContext<(msg: string, kind?: ToastKind) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; kind: ToastKind }[]>([]);
  const show = useCallback((msg: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { id, msg, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div key={t.id} className={`toast ${t.kind}`} initial={{ opacity: 0, y: -16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }}>
              <Icon name={t.kind === 'error' ? 'info' : t.kind === 'success' ? 'check' : 'bell'} size={18} stroke={2.4} />
              <span>{t.msg}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------------- OTP input ---------------- */
export function OtpInput({ value, onChange, error, length = 4, autoFocus = true, label = 'OTP digit' }: { value: string; onChange: (v: string) => void; error?: boolean; length?: number; autoFocus?: boolean; label?: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);
  const set = (i: number, raw: string) => {
    let d = raw.replace(/\D/g, '');
    const prev = value[i] ?? '';
    if (!d) {
      onChange(value.slice(0, i));
      return;
    }
    // Typing over a filled box: keep only the new digit.
    if (prev && d.length === 2) d = d.startsWith(prev) ? d.slice(1) : d.slice(0, 1);
    const start = Math.min(i, value.length);
    const v = (value.slice(0, start) + d).slice(0, length);
    onChange(v);
    refs.current[Math.min(v.length, length - 1)]?.focus();
  };
  return (
    <motion.div className="otp-row" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }} animate={error ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }} transition={{ duration: 0.4 }}>
      {Array.from({ length }, (_, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          className={`otp-box ${value[i] ? 'filled' : ''} ${error ? 'error' : ''}`}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          aria-label={`${label} ${i + 1}`}
          value={value[i] ?? ''}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i] && i > 0) {
              refs.current[i - 1]?.focus();
              onChange(value.slice(0, i - 1));
            }
          }}
        />
      ))}
    </motion.div>
  );
}

/* ---------------- Little pieces ---------------- */
export function Logo({ size = 48, ring }: { size?: number; ring?: string }) {
  return <img src={logo} alt="2xRide" width={size} height={size} style={{ width: size, height: size, borderRadius: '50%', boxShadow: ring ? `0 0 0 3px ${ring}` : undefined }} />;
}

export function Avatar({ name, size = 52, bg = 'var(--brand-100)', fg = 'var(--brand-600)' }: { name: string; size?: number; bg?: string; fg?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('') || '2X';
  return <span className="avatar" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.36 }}>{initials}</span>;
}

export function CountUp({ value, prefix = '', duration = 0.9 }: { value: number; prefix?: string; duration?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const c = animate(0, value, { duration, ease: 'easeOut', onUpdate: (x) => setV(x) });
    return () => c.stop();
  }, [value, duration]);
  return <>{prefix}{Math.round(v).toLocaleString('en-IN')}</>;
}

export function Stars({ value, onChange, size = 36 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <div className="row" style={{ gap: 2 }} role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === value}
          aria-label={`${n} star`}
          whileTap={{ scale: 0.8 }}
          animate={n <= value ? { scale: [1, 1.18, 1] } : { scale: 1 }}
          onClick={() => onChange?.(n)}
          style={{ width: 44, height: 44, border: 0, background: 'transparent', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="star" size={size} stroke={1.5} color={n <= value ? '#F59E0B' : '#B8B4C6'} fill={n <= value ? '#F59E0B' : 'none'} />
        </motion.button>
      ))}
    </div>
  );
}

export function RouteSummary({ from, to, right, compact }: { from: string; to: string; right?: ReactNode; compact?: boolean }) {
  return (
    <div className="row gap-12" style={{ alignItems: 'stretch' }}>
      <div className="stack" style={{ alignItems: 'center', padding: '5px 0', gap: 3 }}>
        <span className="dot-pick" />
        <span className="route-line" />
        <span className="dot-drop" />
      </div>
      <div className="stack grow" style={{ gap: compact ? 8 : 12 }}>
        <span className="t-sm t-semi ellipsis" style={{ color: 'var(--ink)' }}>{from}</span>
        <span className="t-sm t-semi ellipsis" style={{ color: 'var(--ink)' }}>{to}</span>
      </div>
      {right}
    </div>
  );
}

export function AnimatedCheck({ size = 72, bg = 'var(--lime)', color = '#1E1638' }: { size?: number; bg?: string; color?: string }) {
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }} style={{ width: size, height: size, borderRadius: size / 2, background: bg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size * 0.46} height={size * 0.46} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <motion.path d="M5 12l5 5 9-10" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 } as any} animate={{ pathLength: 1 } as any} transition={{ delay: 0.2, duration: 0.45 }} />
      </svg>
    </motion.span>
  );
}

/* ---------------- Bottom-sheet modal ---------------- */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  const host = typeof document !== 'undefined' ? document.querySelector('.app') ?? document.body : null;
  if (!host) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="modal-sheet stack gap-14"
            role="dialog"
            aria-modal="true"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            onClick={(e) => e.stopPropagation()}
          >
            <span className="sheet-handle" />
            {title && (
              <div className="row between gap-12">
                <h2 className="t-h2">{title}</h2>
                <IconButton icon="close" label="Close" onClick={onClose} />
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    host,
  );
}

/** Staggered list helper. */
export const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};
export const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 400, damping: 32 } },
};

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)} style={{ background: on ? 'var(--success-solid)' : '#8a8698', justifyContent: on ? 'flex-end' : 'flex-start' }}>
      <motion.span layout className="knob" transition={{ type: 'spring', stiffness: 600, damping: 30 }} />
    </button>
  );
}

export function useInterval(fn: () => void, ms: number | null) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (ms === null) return;
    const t = setInterval(() => ref.current(), ms);
    return () => clearInterval(t);
  }, [ms]);
}

export type { ButtonHTMLAttributes };
