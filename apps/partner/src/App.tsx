import { useEffect, type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SessionProvider, useSession } from '@shared/ui/session';
import { BottomNav, ToastProvider } from '@shared/ui/kit';
import { MapsProvider } from '@shared/ui/MapView';
import { CaptainProvider, useCaptain } from './state/captain';
import { RequestModal } from './RequestModal';
import { Login } from './pages/Login';
import { Onboard } from './pages/Onboard';
import { Home } from './pages/Home';
import { Pickup } from './pages/Pickup';
import { Trip } from './pages/Trip';
import { Done } from './pages/Done';
import { Earnings } from './pages/Earnings';
import { Profile } from './pages/Profile';

const TABS = [
  { to: '/home', label: 'Home', icon: 'home' as const },
  { to: '/earnings', label: 'Earnings', icon: 'wallet' as const },
  { to: '/profile', label: 'Profile', icon: 'user' as const },
];

function Private({ children }: { children: ReactNode }) {
  const { token, user } = useSession();
  const { pathname } = useLocation();
  if (!token) return <Navigate to="/" replace />;
  if (user && !user.vehicle && pathname !== '/onboard') return <Navigate to="/onboard" replace />;
  return <>{children}</>;
}

/** Keeps the screen in step with the ride status. */
function RideRouter() {
  const { ride } = useCaptain();
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    if (!ride) {
      if (['/pickup', '/trip', '/done'].includes(pathname)) nav('/home', { replace: true });
      return;
    }
    const want = ride.status === 'accepted' || ride.status === 'arrived' ? '/pickup' : ride.status === 'started' ? '/trip' : ride.status === 'completed' ? '/done' : null;
    if (want && pathname !== want) nav(want, { replace: true });
  }, [ride?.status, ride, pathname, nav]);
  return null;
}

function Shell() {
  const location = useLocation();
  const { token } = useSession();
  const showNav = TABS.some((t) => t.to === location.pathname);
  return (
    <div className="app">
      {token && <RideRouter />}
      <div className="pages">
      <AnimatePresence initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={token ? <Navigate to="/home" replace /> : <Login />} />
          <Route path="/onboard" element={<Private><Onboard /></Private>} />
          <Route path="/home" element={<Private><Home /></Private>} />
          <Route path="/pickup" element={<Private><Pickup /></Private>} />
          <Route path="/trip" element={<Private><Trip /></Private>} />
          <Route path="/done" element={<Private><Done /></Private>} />
          <Route path="/earnings" element={<Private><Earnings /></Private>} />
          <Route path="/profile" element={<Private><Profile /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
      </div>
      {showNav && token && <BottomNav items={TABS} />}
      {token && <RequestModal />}
    </div>
  );
}

export function App() {
  return (
    <SessionProvider role="captain">
      <ToastProvider>
        <MapsProvider>
          <CaptainProvider>
            <Shell />
          </CaptainProvider>
        </MapsProvider>
      </ToastProvider>
    </SessionProvider>
  );
}
