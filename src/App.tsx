import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useStore } from './store/useStore';
import { AppLayout } from './components/layout/AppLayout';
import { useCloudSync } from './hooks/useCloudSync';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SkincareLoader } from './components/ui/SkincareLoader';

// Every page is a separate chunk, so a visitor downloads only the screen they open. Welcome is
// the only page that uses Three.js (its 3D hero bottle), so Three.js stays out of the main
// bundle, and Firebase is loaded only when a visitor signs in (see services/).
const lazyPage = <K extends string>(
  load: () => Promise<Record<K, React.ComponentType>>,
  name: K
) => React.lazy(() => load().then((module) => ({ default: module[name] })));

const Welcome = lazyPage(() => import('./pages/Welcome'), 'Welcome');
const Quiz = lazyPage(() => import('./pages/Quiz'), 'Quiz');
const Today = lazyPage(() => import('./pages/Today'), 'Today');
const Routine = lazyPage(() => import('./pages/Routine'), 'Routine');
const Shelf = lazyPage(() => import('./pages/Shelf'), 'Shelf');
const Week = lazyPage(() => import('./pages/Week'), 'Week');
const Compatibility = lazyPage(() => import('./pages/Compatibility'), 'Compatibility');
const Settings = lazyPage(() => import('./pages/Settings'), 'Settings');
const NotFound = lazyPage(() => import('./pages/NotFound'), 'NotFound');
const Privacy = lazyPage(() => import('./pages/Privacy'), 'Privacy');

export const App: React.FC = () => {
  const isOnboarded = useStore((state) => state.profile.isOnboarded);
  const user = useStore((state) => state.user);
  const isGuest = useStore((state) => state.isGuest);
  const isLocalOnly = useStore((state) => state.isLocalOnly);
  const authReady = useStore((state) => state.authReady);
  useCloudSync();

  // A signed-in account, the no-sign-in demo, or on-device-only use, once onboarded
  const isAccessAllowed = Boolean((user || isGuest || isLocalOnly) && isOnboarded);

  // Firebase restores a saved session asynchronously. Until it answers, `user` is null
  // even for a signed-in visitor, so redirecting now would bounce them to /welcome.
  const isRestoringSession = !authReady && !isAccessAllowed && isOnboarded;

  return (
    <ErrorBoundary>
      <Suspense fallback={<SkincareLoader />}>
        <Routes>
          {/* Root redirect */}
          <Route
            path="/"
            element={
              isRestoringSession ? (
                <SessionSplash />
              ) : isAccessAllowed ? (
                <Navigate to="/today" replace />
              ) : (
                <Navigate to="/welcome" replace />
              )
            }
          />

          {/* Onboarding pages */}
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/quiz" element={<Quiz />} />
          {/* Public: readable before answering anything */}
          <Route path="/privacy" element={<Privacy />} />

          {/* Main app wrapped in editorial layout: requires sign in and completed onboarding */}
          <Route
            element={
              isAccessAllowed ? (
                <AppLayout />
              ) : isRestoringSession ? (
                <SessionSplash />
              ) : (
                <Navigate to="/welcome" replace />
              )
            }
          >
            <Route path="/today" element={<Today />} />
            <Route path="/routine" element={<Routine />} />
            <Route path="/shelf" element={<Shelf />} />
            <Route path="/week" element={<Week />} />
            <Route path="/compatibility" element={<Compatibility />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          {/* 404 handler */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

const SessionSplash: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    className="min-h-screen flex items-center justify-center text-sm text-cocoa-500"
  >
    Restoring your session…
  </div>
);