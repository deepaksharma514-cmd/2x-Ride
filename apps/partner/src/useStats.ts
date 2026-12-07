import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@shared/ui/session';

export interface Stats {
  today: { amount: number; rides: number; onlineMin: number };
  week: { amount: number; rides: number; perRide: number; days: { date: string; label: string; amount: number; rides: number }[] };
  month: { amount: number };
  walletBalance: number;
  cashCollected: number;
  incentive: { target: number; done: number; bonus: number };
}

export function useStats(refreshKey?: unknown) {
  const { api } = useSession();
  const [stats, setStats] = useState<Stats | null>(null);
  const load = useCallback(() => {
    api.get<Stats>('/api/captain/stats').then(setStats).catch(() => {});
  }, [api]);
  useEffect(load, [load, refreshKey]);
  return { stats, reload: load };
}

export const hours = (min: number) => (min < 60 ? `${min} min` : `${(min / 60).toFixed(1)} h`);
