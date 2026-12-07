import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import { connectSocket, createApi, fetchConfig, storage, type Api, type AppConfig } from '../lib/api';
import type { Role, User } from '../lib/types';

interface SessionValue {
  role: Role;
  token: string | null;
  user: User | null;
  api: Api;
  socket: Socket | null;
  connected: boolean;
  config: AppConfig | null;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  refreshUser: () => Promise<User | null>;
  logout: () => void;
}

const Ctx = createContext<SessionValue | null>(null);

export function SessionProvider({ role, children }: { role: Role; children: ReactNode }) {
  const store = useMemo(() => storage<{ token: string; user: User }>(`2xride.${role}.session`), [role]);
  const initial = store.get();
  const [token, setToken] = useState<string | null>(initial?.token ?? null);
  const [user, setUserState] = useState<User | null>(initial?.user ?? null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const logout = useCallback(() => {
    store.set(null);
    setToken(null);
    setUserState(null);
  }, [store]);

  const api = useMemo(() => createApi(() => tokenRef.current, logout), [logout]);

  const setSession = useCallback((t: string, u: User) => {
    store.set({ token: t, user: u });
    setToken(t);
    setUserState(u);
  }, [store]);

  const setUser = useCallback((u: User) => {
    setUserState(u);
    if (tokenRef.current) store.set({ token: tokenRef.current, user: u });
  }, [store]);

  const refreshUser = useCallback(async () => {
    if (!tokenRef.current) return null;
    try {
      const r = await api.get<{ user: User }>('/api/me');
      setUser(r.user);
      return r.user;
    } catch {
      return null;
    }
  }, [api, setUser]);

  useEffect(() => {
    fetchConfig().then(setConfig);
  }, []);

  useEffect(() => {
    if (token) refreshUser();
  }, [token, refreshUser]);

  useEffect(() => {
    if (!token) return;
    const s = connectSocket(token);
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', (e) => {
      setConnected(false);
      if (e.message === 'unauthorized') logout();
    });
    setSocket(s);
    return () => {
      s.close();
      setSocket(null);
      setConnected(false);
    };
  }, [token, logout]);

  const value = useMemo<SessionValue>(
    () => ({ role, token, user, api, socket, connected, config, setSession, setUser, refreshUser, logout }),
    [role, token, user, api, socket, connected, config, setSession, setUser, refreshUser, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
