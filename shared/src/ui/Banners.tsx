import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface BannerSlide {
  id: string;
  kicker?: string;
  title: string;
  sub: string;
  cta: string;
  bg: string;
  fg?: string;
  accent?: string;
  art: ReactNode;
  onClick?: () => void;
}

/** Auto-playing, swipeable promo banners with dots. */
export function Banners({ slides, interval = 3800, height = 150 }: { slides: BannerSlide[]; interval?: number; height?: number }) {
  const [[i, dir], setState] = useState<[number, number]>([0, 1]);
  const [paused, setPaused] = useState(false);
  const go = (d: number) => setState(([x]) => [(x + d + slides.length) % slides.length, d]);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setInterval(() => go(1), interval);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, interval, slides.length, i]);

  const s = slides[i];
  const fg = s.fg ?? '#fff';
  return (
    <div className="stack gap-8 shrink-0" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} aria-roledescription="carousel" aria-label="Offers">
      <div style={{ position: 'relative', height, borderRadius: 22, overflow: 'hidden', background: s.bg, transition: 'background .4s' }}>
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.button
            key={s.id}
            type="button"
            custom={dir}
            variants={{ enter: (d: number) => ({ x: d > 0 ? '100%' : '-100%', opacity: 0.4 }), center: { x: 0, opacity: 1 }, exit: (d: number) => ({ x: d > 0 ? '-100%' : '100%', opacity: 0.4 }) }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 260, damping: 32 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50) go(1);
              else if (info.offset.x > 50) go(-1);
            }}
            onClick={s.onClick}
            aria-label={`${s.title}. ${s.cta}`}
            style={{ position: 'absolute', inset: 0, border: 0, padding: '16px 18px', background: 'transparent', color: fg, textAlign: 'left', cursor: 'pointer', display: 'flex', touchAction: 'pan-y' }}
          >
            <span className="stack gap-6" style={{ position: 'relative', zIndex: 1, maxWidth: '58%', justifyContent: 'center' }}>
              {s.kicker && <span className="t-xs" style={{ opacity: 0.85, letterSpacing: 0.6 }}>{s.kicker}</span>}
              <span className="t-h2" style={{ lineHeight: 1.15, fontSize: 19 }}>{s.title}</span>
              <span className="t-sm" style={{ opacity: 0.9 }}>{s.sub}</span>
              <span className="pill" style={{ alignSelf: 'flex-start', marginTop: 4, fontSize: 12, padding: '6px 12px', borderRadius: 14, background: s.accent ?? '#C5F82A', color: '#1E1638' }}>{s.cta}</span>
            </span>
            <motion.span
              aria-hidden="true"
              style={{ position: 'absolute', right: 6, bottom: 4, top: 4, display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', pointerEvents: 'none' }}
              initial={{ scale: 0.85, x: 30 }}
              animate={{ scale: 1, x: 0, y: [0, -4, 0] }}
              transition={{ scale: { delay: 0.1 }, x: { delay: 0.1, type: 'spring', stiffness: 120 }, y: { repeat: Infinity, duration: 2.6, ease: 'easeInOut' } }}
            >
              {s.art}
            </motion.span>
          </motion.button>
        </AnimatePresence>
      </div>
      <div className="row" style={{ justifyContent: 'center', marginTop: -8 }} role="tablist" aria-label="Banner">
        {slides.map((x, k) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={k === i}
            aria-label={`Banner ${k + 1}`}
            onClick={() => setState([k, k > i ? 1 : -1])}
            style={{ minWidth: 34, height: 34, border: 0, padding: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <span style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, background: k === i ? 'var(--brand-600)' : '#C9C5D6', transition: 'width .3s, background .3s' }} />
          </button>
        ))}
      </div>
    </div>
  );
}
