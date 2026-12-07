import { AnimatePresence } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { SessionProvider, useSession } from '@shared/ui/session';
import { BottomNav, ToastProvider } from '@shared/ui/kit';
import { MapsProvider } from '@shared/ui/MapView';
import { RideProvider } from './state/ride';
import { Welcome } from './pages/Welcome';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Services } from './pages/Services';
import { Search } from './pages/Search';
import { Choose } from './pages/Choose';
import { LiveRide } from './pages/LiveRide';
import { Pay } from './pages/Pay';
import { Parcel } from './pages/Parcel';
import { Offers } from './pages/Offers';
import { MyRides } from './pages/MyRides';
import { Profile } from './pages/Profile';

const TABS = [
  { to: '/home', label: 'Ride', icon: 'ride' as const },
  { to: '/parcel', label: 'Parcel', icon: 'parcel' as const },
  { to: '/offers', label: 'Offers', icon: 'tag' as const },
  { to: '/rides', label: 'My Rides', icon: 'clock' as const },
  { to: '/profile', label: 'Profile', icon: 'user' as const },
];

function Private({ children }: { children: ReactNode }) {
  const { token } = useSession();
  return token ? <>{children}</> : <Navigate to="/" replace />;
}

function Shell() {
  const location = useLocation();
  const { token } = useSession();
  const showNav = TABS.some((t) => t.to === location.pathname);
  return (
    <div className="app">
      <div className="pages">
      <AnimatePresence initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={token ? <Navigate to="/home" replace /> : <Welcome />} />
          <Route path="/login" element={token ? <Navigate to="/home" replace /> : <Login />} />
          <Route path="/home" element={<Private><Home /></Private>} />
          <Route path="/services" element={<Private><Services /></Private>} />
          <Route path="/search" element={<Private><Search /></Private>} />
          <Route path="/choose" element={<Private><Choose /></Private>} />
          <Route path="/ride" element={<Private><LiveRide /></Private>} />
          <Route path="/pay" element={<Private><Pay /></Private>} />
          <Route path="/parcel" element={<Private><Parcel /></Private>} />
          <Route path="/offers" element={<Private><Offers /></Private>} />
          <Route path="/rides" element={<Private><MyRides /></Private>} />
          <Route path="/profile" element={<Private><Profile /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
      </div>
      {showNav && token && <BottomNav items={TABS} />}
    </div>
  );
}

export function App() {
  return (
    <SessionProvider role="customer">
      <ToastProvider>
        <MapsProvider>
          <RideProvider>
            <Shell />
          </RideProvider>
        </MapsProvider>
      </ToastProvider>
    </SessionProvider>
  );
}
