import { randomBytes, randomInt } from 'node:crypto';
import type { LatLng, Ride, Role, User } from '../../shared/src/lib/types';

export interface DayEarning {
  date: string; // YYYY-MM-DD
  amount: number;
  rides: number;
  onlineMin: number;
}

export interface CaptainState {
  online: boolean;
  location?: LatLng;
  onlineSince?: number;
}

/** In-memory data store. Swap for a database (Postgres/Mongo) in production. */
export class Store {
  users = new Map<string, User>();
  tokens = new Map<string, string>(); // token -> userId
  rides = new Map<string, Ride>();
  captains = new Map<string, CaptainState>();
  earnings = new Map<string, DayEarning[]>(); // captainId -> history

  newId(prefix: string) {
    return `${prefix}_${randomBytes(6).toString('hex')}`;
  }

  newOtp() {
    return String(randomInt(1000, 10000));
  }

  findUserByPhone(phone: string, role: Role) {
    for (const u of this.users.values()) if (u.phone === phone && u.role === role) return u;
    return undefined;
  }

  createUser(phone: string, role: Role, name?: string): User {
    const user: User = {
      id: this.newId(role === 'captain' ? 'cap' : 'usr'),
      role,
      phone,
      name: name?.trim() || (role === 'captain' ? 'Captain' : 'Rider'),
      wallet: role === 'customer' ? 240 : 0,
      rating: role === 'captain' ? 4.9 : 4.8,
    };
    if (role === 'captain') {
      // DEMO_DATA=false (or NODE_ENV=production) starts captains with nothing verified and no history.
      const demo = process.env.DEMO_DATA ? process.env.DEMO_DATA !== 'false' : process.env.NODE_ENV !== 'production';
      user.documents = demo
        ? { dl: 'verified', rc: 'verified', aadhaar: 'review', pan: 'pending', selfie: 'pending', bank: 'pending' }
        : { dl: 'pending', rc: 'pending', aadhaar: 'pending', pan: 'pending', selfie: 'pending', bank: 'pending' };
      this.earnings.set(user.id, demo ? seedEarnings() : []);
    }
    this.users.set(user.id, user);
    return user;
  }

  issueToken(userId: string) {
    const token = randomBytes(24).toString('hex');
    this.tokens.set(token, userId);
    return token;
  }

  userByToken(token?: string | null) {
    if (!token) return undefined;
    const id = this.tokens.get(token);
    return id ? this.users.get(id) : undefined;
  }

  /** Captains are free once a ride completes; riders keep an unpaid ride until they pay. */
  activeRideFor(userId: string, role: Role = 'customer') {
    for (const r of this.rides.values()) {
      if ((r.customerId === userId || r.captain?.id === userId) && !['completed', 'cancelled'].includes(r.status)) return r;
    }
    // Unpaid rides stay "active": riders see the pay screen; captains only wait for cash in hand.
    for (const r of this.rides.values()) {
      if (r.status !== 'completed' || r.paymentStatus !== 'pending') continue;
      if (role === 'customer' && r.customerId === userId) return r;
      if (role === 'captain' && r.captain?.id === userId && r.payment === 'cash') return r;
    }
    return undefined;
  }

  ridesFor(userId: string) {
    return [...this.rides.values()]
      .filter((r) => r.customerId === userId || r.captain?.id === userId)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  onlineCaptains() {
    return [...this.captains.entries()].filter(([, s]) => s.online).map(([id]) => id);
  }

  addEarning(captainId: string, amount: number) {
    const list = this.earnings.get(captainId) ?? [];
    const today = dayKey(new Date());
    let d = list.find((x) => x.date === today);
    if (!d) {
      d = { date: today, amount: 0, rides: 0, onlineMin: 0 };
      list.push(d);
    }
    d.amount += amount;
    d.rides += 1;
    this.earnings.set(captainId, list);
  }
}

export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Previous 6 days of sample earnings so the earnings screen has history on first run. */
function seedEarnings(): DayEarning[] {
  const sample = [1180, 1460, 980, 1720, 1310, 1890];
  return sample.map((amount, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    return { date: dayKey(d), amount, rides: Math.round(amount / 95), onlineMin: 300 + i * 25 };
  });
}
