import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useStore } from './store/useStore';
import { AppLayout } from './components/layout/AppLayout';
import { Quiz } from './pages/Quiz';
import { Today } from './pages/Today';
import { Routine } from './pages/Routine';
import { Shelf } from './pages/Shelf';
import { Week } from './pages/Week';
import { Compatibility } from './pages/Compatibility';
import { Settings } from './pages/Settings';
import { NotFound } from './pages/NotFound';
import { Privacy } from './pages/Privacy';
import { useCloudSync } from './hooks/useCloudSync';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SkincareLoader } from './components/ui/SkincareLoader';

// Welcome is the only page that uses Three.js (its 3D hero bottle). Loading it lazily keeps
// Three.js out of the main bundle, so returning users who land on /today never download it.
const Welcome = React.lazy(() =>
  import('./pages/Welcome').then((module) => ({ default: module.Welcome }))
);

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