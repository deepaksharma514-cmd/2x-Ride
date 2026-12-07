import { useState } from 'react';
import { Img3D } from '@shared/ui/Img3D';
import { motion } from 'framer-motion';
import { Icon } from '@shared/ui/Icon';
import { Button, CountUp, Page, useToast } from '@shared/ui/kit';
import { rupees } from '@shared/lib/pricing';
import { hours, useStats } from '../useStats';

const TABS = ['Today', 'This week', 'Month'] as const;

export function Earnings() {
  const toast = useToast();
  const { stats } = useStats();
  const [tab, setTab] = useState<(typeof TABS)[number]>('This week');
  const days = stats?.week.days ?? [];
  const max = Math.max(1, ...days.map((d) => d.amount));
  const total = !stats ? 0 : tab === 'Today' ? stats.today.amount : tab === 'Month' ? stats.month.amount : stats.week.amount;
  const label = tab === 'Today' ? 'Aaj ki kamai' : tab === 'Month' ? 'Is mahine (approx)' : 'Pichhle 7 din';

  return (
    <Page>
      <div className="scroll stack">
        <header className="stack gap-14" style={{ background: 'var(--brand-900)', color: '#fff', padding: 'calc(var(--safe-top) + 6px) 16px 20px' }}>
          <h1 className="t-h1">Earnings</h1>
          <div className="row" style={{ gap: 4, padding: 4, borderRadius: 22, background: '#2E2650' }} role="tablist">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="grow" style={{ height: 38, border: 0, borderRadius: 19, cursor: 'pointer', fontWeight: 800, fontSize: 13, position: 'relative', background: 'transparent', color: tab === t ? 'var(--ink)' : 'var(--brand-300)' }}>
                {tab === t && <motion.span layoutId="earnTab" style={{ position: 'absolute', inset: 0, borderRadius: 19, background: '#fff' }} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <span style={{ position: 'relative' }}>{t}</span>
              </button>
            ))}
          </div>
          <div className="stack gap-4">
            <span className="t-sm" style={{ color: 'var(--brand-300)' }}>{label}</span>
            <span style={{ fontSize: 36, fontWeight: 800, color: 'var(--lime)' }}><CountUp key={tab} value={total} prefix="₹" /></span>
          </div>
          <div style={{ height: 130, display: 'grid', gridTemplateColumns: `repeat(${Math.max(days.length, 1)}, minmax(0, 1fr))`, gap: 10, alignItems: 'end' }} aria-label="Daily earnings chart">
            {days.map((d, i) => (
              <div key={d.date} className="stack" style={{ alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }} title={`${d.label}: ${rupees(d.amount)}`}>
                <span className="t-xs" style={{ color: 'var(--brand-300)', fontSize: 10 }}>{d.amount ? (d.amount >= 1000 ? `₹${(d.amount / 1000).toFixed(1)}k` : `₹${d.amount}`) : ''}</span>
                <motion.span initial={{ height: 0 }} animate={{ height: Math.max(4, (d.amount / max) * 88) }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 120, damping: 16 }} style={{ width: '100%', borderRadius: '8px 8px 4px 4px', background: i === days.length - 1 ? 'var(--lime)' : 'var(--brand-500)' }} />
                <span className="t-xs" style={{ color: 'var(--brand-300)' }}>{d.label}</span>
              </div>
            ))}
          </div>
        </header>

        <div className="stack gap-12 pad">
          <div className="grid-3">
            {[
              ['Rides', String(stats?.week.rides ?? 0)],
              ['Online aaj', hours(stats?.today.onlineMin ?? 0)],
              ['Per ride', rupees(stats?.week.perRide ?? 0)],
            ].map(([k, v]) => (
              <div key={k} className="card stack gap-4" style={{ padding: 12 }}>
                <span className="t-xs t-muted">{k}</span>
                <span className="t-h3" style={{ fontSize: 18 }}>{v}</span>
              </div>
            ))}
          </div>

          <div className="card stack" style={{ padding: '4px 16px' }}>
            {[
              { name: 'Total ride earnings (7 din)', amt: rupees(stats?.week.amount ?? 0), icon: 'ride' as const },
              { name: 'Cash collected', amt: `− ${rupees(stats?.cashCollected ?? 0)}`, icon: 'cash' as const },
              { name: 'Aaj ka incentive target', amt: `${stats?.incentive.done ?? 0}/${stats?.incentive.target ?? 0}`, icon: 'trophy' as const },
            ].map((l) => (
              <div key={l.name} className="menu-row" style={{ cursor: 'default' }}>
                <span className="ic-tile" style={{ width: 36, height: 36, background: 'var(--brand-100)' }}><Icon name={l.icon} size={18} color="var(--brand-600)" /></span>
                <span className="grow t-body t-semi">{l.name}</span>
                <span className="t-body t-strong">{l.amt}</span>
              </div>
            ))}
          </div>

          <div className="card stack gap-12" style={{ background: 'var(--lime)' }}>
            <div className="row between gap-12">
              <span className="stack gap-4">
                <span className="t-sm t-semi" style={{ color: 'var(--ink-2)' }}>Withdraw ke liye available</span>
                <span className="t-h1">{rupees(stats?.walletBalance ?? 0)}</span>
              </span>
              <span className="stack" style={{ alignItems: 'flex-end', gap: 2 }}><Img3D name="bank" size={44} /><span className="t-xs" style={{ color: 'var(--ink-2)' }}>•••• 4521</span></span>
            </div>
            <Button variant="dark" disabled={!stats?.walletBalance} onClick={() => toast('Payout request bhej di. 30 min mein bank mein aa jayega.', 'success')}>Bank mein bhejein · Instant</Button>
          </div>
        </div>
      </div>
    </Page>
  );
}
