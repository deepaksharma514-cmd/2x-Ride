import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@shared/ui/Icon';
import { Page, RouteSummary, itemVariants, listVariants, useToast } from '@shared/ui/kit';
import { Vehicle } from '@shared/ui/Vehicle';
import { useSession } from '@shared/ui/session';
import { rupees, vehicleById } from '@shared/lib/pricing';
import type { Ride } from '@shared/lib/types';
import { useRide } from '../state/ride';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'ride', label: 'Rides' },
  { id: 'parcel', label: 'Parcel' },
  { id: 'cancelled', label: 'Cancelled' },
] as const;

const STATUS: Record<string, [string, string]> = {
  completed: ['Completed', 'pill-success'],
  cancelled: ['Cancelled', 'pill-danger'],
  searching: ['Searching', 'pill-warn'],
  accepted: ['Ongoing', 'pill-soft'],
  arrived: ['Ongoing', 'pill-soft'],
  started: ['Ongoing', 'pill-soft'],
};

const when = (t: number) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function MyRides() {
  const nav = useNavigate();
  const toast = useToast();
  const { api } = useSession();
  const { setDraft } = useRide();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('all');
  const [rides, setRides] = useState<Ride[] | null>(null);

  useEffect(() => {
    api.get<{ rides: Ride[] }>('/api/rides').then((r) => setRides(r.rides)).catch((e) => {
      toast(e.message, 'error');
      setRides([]);
    });
  }, [api, toast]);

  const list = (rides ?? []).filter((r) => (tab === 'all' ? true : tab === 'cancelled' ? r.status === 'cancelled' : r.kind === tab));

  const rebook = (r: Ride) => {
    setDraft({ pickup: r.pickup, drop: r.drop, kind: r.kind, vehicle: r.vehicle });
    nav(r.kind === 'parcel' ? '/parcel' : '/choose');
  };

  return (
    <Page>
      <header className="stack gap-14 shrink-0" style={{ background: '#fff', padding: 'calc(var(--safe-top) + 10px) 16px 12px' }}>
        <h1 className="t-h1">My Rides</h1>
        <div className="chips-scroll" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`chip dark-active ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
      </header>
      <div className="scroll pad">
        {!rides && [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 150, marginBottom: 12, borderRadius: 22 }} />)}
        {rides && list.length === 0 && (
          <div className="empty">
            <Vehicle kind="bike" width={120} />
            <span className="t-h3" style={{ color: 'var(--ink)' }}>Abhi koi ride nahi</span>
            <span className="t-sm">Pehli ride book karein aur 50% off paayein</span>
            <button type="button" className="btn btn-primary btn-md btn-auto" onClick={() => nav('/home')}>Ride book karein</button>
          </div>
        )}
        <AnimatePresence mode="wait">
          <motion.div key={tab} className="stack gap-12" variants={listVariants} initial="hidden" animate="show">
            {list.map((r) => {
              const [label, cls] = STATUS[r.status] ?? ['—', 'pill-soft'];
              return (
                <motion.article key={r.id} variants={itemVariants} className="card bordered stack gap-12">
                  <div className="row gap-10">
                    <span className="shrink-0 row" style={{ width: 64, height: 46, borderRadius: 14, background: 'var(--brand-50)', justifyContent: 'center' }}><Vehicle kind={r.vehicle} width={56} /></span>
                    <span className="stack grow gap-4">
                      <span className="t-h3 ellipsis">{vehicleById(r.vehicle).name}{r.parcel ? ` · ${r.parcel.type}` : ''}</span>
                      <span className="t-sm t-muted">{when(r.createdAt)}</span>
                    </span>
                    <span className="stack shrink-0" style={{ alignItems: 'flex-end', gap: 4 }}>
                      <span className="t-price">{r.status === 'cancelled' ? rupees(0) : rupees(r.quote.total)}</span>
                      <span className={`pill ${cls}`}>{label}</span>
                    </span>
                  </div>
                  <RouteSummary from={r.pickup.name} to={r.drop.name} compact />
                  <div className="row gap-8">
                    <button type="button" className="btn btn-soft btn-sm grow" onClick={() => rebook(r)}><Icon name="history" size={15} stroke={2.4} />Rebook</button>
                    <button type="button" className="btn btn-outline btn-sm grow" onClick={() => toast('Invoice aapke registered number par bhej diya gaya', 'success')}>Invoice</button>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </Page>
  );
}
