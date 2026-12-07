import { io, type Socket } from 'socket.io-client';
import { LocalError, LocalSocket, localBackend } from './localBackend';

const env = (import.meta as any).env ?? {};

/** Backend URL. Set VITE_API_URL when running on a phone (e.g. http://192.168.1.10:4000). */
export const API_URL: string = env.VITE_API_URL || `${location.protocol}//${location.hostname}:4000`;
if (!env.VITE_API_URL && (window as any).Capacitor?.isNativePlatform?.()) {
  console.error('2xRide: VITE_API_URL set nahi hai. Phone app ke liye build se pehle .env mein backend URL daalein.');
}
/** Trial build: everything runs inside the browser, no server needed. */
export const LOCAL_MODE: boolean = env.VITE_LOCAL_BACKEND === '1';
/** Draw the built-in vector map instead of loading map tiles (offline previews). */
export const STATIC_MAP: boolean = env.VITE_MAP_MODE === 'static';
export const GOOGLE_MAPS_KEY: string = LOCAL_MODE ? '' : env.VITE_GOOGLE_MAPS_API_KEY || '';
export const GOOGLE_MAP_ID: string = env.VITE_GOOGLE_MAP_ID || 'DEMO_MAP_ID';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface Api {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  put<T>(path: string, body?: unknown): Promise<T>;
}

export function createApi(getToken: () => string | null, onUnauthorized?: () => void): Api {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (LOCAL_MODE) {
      try {
        return (await localBackend().handle(method, path, body, getToken())) as T;
      } catch (e) {
        if (e instanceof LocalError) {
          if (e.status === 401 && path !== '/api/auth/verify') onUnauthorized?.();
          throw new ApiError(e.status, e.message);
        }
        throw e;
      }
    }
    let res: Response;
    try {
      const token = getToken();
      res = await fetch(`${API_URL}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'Server se connect nahi ho paya. Internet check karein.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && path !== '/api/auth/verify') onUnauthorized?.();
      throw new ApiError(res.status, data.error || 'Kuch galat ho gaya');
    }
    return data as T;
  }
  return {
    get: (p) => call('GET', p),
    post: (p, b) => call('POST', p, b ?? {}),
    put: (p, b) => call('PUT', p, b ?? {}),
  };
}

export function connectSocket(token: string): Socket {
  if (LOCAL_MODE) {
    const db = localBackend().db;
    const user = db.users[db.tokens[token]];
    if (user) return new LocalSocket(user) as unknown as Socket;
    const dead = { on: (ev: string, fn: (e: Error) => void) => { if (ev === 'connect_error') setTimeout(() => fn(new Error('unauthorized')), 0); return dead; }, off: () => dead, emit: () => dead, close: () => {} };
    return dead as unknown as Socket;
  }
  return io(API_URL, { auth: { token }, transports: ['websocket', 'polling'], reconnectionDelay: 800 });
}

export interface AppConfig {
  paymentMode: 'razorpay' | 'demo';
  razorpayKeyId: string | null;
  otpHint: string | null;
}

export async function fetchConfig(): Promise<AppConfig | null> {
  if (LOCAL_MODE) return localBackend().handle('GET', '/api/config', undefined, null);
  try {
    const r = await fetch(`${API_URL}/api/config`);
    return r.ok ? r.json() : null;
  } catch {
    return null;
  }
}

/** Small typed localStorage wrapper; separate namespace per app. */
export function storage<T>(key: string) {
  return {
    get(): T | null {
      try {
        const v = localStorage.getItem(key);
        return v ? (JSON.parse(v) as T) : null;
      } catch {
        return null;
      }
    },
    set(v: T | null) {
      try {
        if (v === null) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(v));
      } catch {
        /* storage unavailable */
      }
    },
  };
}
