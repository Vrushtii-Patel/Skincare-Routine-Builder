import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useStore } from './store/useStore';
import { AppLayout } from './components/layout/AppLayout';
import { Welcome } from './pages/Welcome';
import { Quiz } from './pages/Quiz';
import { Today } from './pages/Today';
import { Routine } from './pages/Routine';
import { Shelf } from './pages/Shelf';
import { Week } from './pages/Week';
import { Compatibility } from './pages/Compatibility';
import { Settings } from './pages/Settings';
import { NotFound } from './pages/NotFound';
import { useCloudSync } from './hooks/useCloudSync';

export const App: React.FC = () => {
  const isOnboarded = useStore((state) => state.profile.isOnboarded);
  const user = useStore((state) => state.user);
  const isGuest = useStore((state) => state.isGuest);
  useCloudSync();

  // Either a signed-in account or the no-sign-in demo, once onboarded
  const isAccessAllowed = Boolean((user || isGuest) && isOnboarded);

  return (
    <Routes>
      {/* Root redirect */}
      <Route
        path="/"
        element={
          isAccessAllowed ? <Navigate to="/today" replace /> : <Navigate to="/welcome" replace />
        }
      />

      {/* Onboarding pages */}
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/quiz" element={<Quiz />} />

      {/* Main app wrapped in editorial layout: requires sign in and completed onboarding */}
      <Route
        element={
          isAccessAllowed ? <AppLayout /> : <Navigate to="/welcome" replace />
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
  );
};