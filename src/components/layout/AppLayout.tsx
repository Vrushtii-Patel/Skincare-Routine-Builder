import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { useStore } from '../../store/useStore';
import { Navbar } from './Navbar';
import { CareNotice } from '../safety/CareFields';
import { AppDisclaimerFooter } from '../safety/SafetyNotices';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export const AppLayout: React.FC = () => {
  const isGuest = useStore((state) => state.isGuest);
  const user = useStore((state) => state.user);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  const location = useLocation();
  useDocumentTitle(location.pathname);
  // When a page changes, the element that had focus is usually gone and focus falls back to the
  // body. Move it to the main content so keyboard and screen reader users start at the new page.
  // Only when focus has fallen back to the body, so a control that kept focus is left alone.
  // Skipped on the first render: a fresh page load starts at the top, so the skip link is the
  // first Tab stop instead of focus already sitting past the navigation.
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    const active = document.activeElement;
    if (!active || active === document.body) {
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden pb-20 md:pb-8">
      {/* First tab stop: lets keyboard users jump past the navigation */}
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus(); // focusing also scrolls it into view
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-cocoa-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      {/* Ambient dewy light spheres matching the landing page atmosphere */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-[34rem] h-[34rem] rounded-full bg-rose-200/35 blur-3xl" />
        <div className="absolute top-1/4 -right-32 w-[32rem] h-[32rem] rounded-full bg-lavender-200/30 blur-3xl" />
        <div className="absolute bottom-12 left-1/3 w-[30rem] h-[30rem] rounded-full bg-rose-100/40 blur-3xl" />
      </div>

      {/* Navigation */}
      <Navbar />

      {isGuest && !user && (
        <aside aria-label="Demo notice" className="relative z-10 bg-lavender-100/80 text-cocoa-800 text-xs sm:text-sm text-center px-4 py-2 border-b border-lavender-200">
          You&apos;re viewing a demo with sample data.{' '}
          <Link to="/settings" className="font-semibold underline underline-offset-2">
            Sign in to keep your own routine
          </Link>
        </aside>
      )}

      {!isOnline && (
        <aside aria-label="Offline notice" className="relative z-10 bg-cream-100 text-cocoa-800 text-xs sm:text-sm text-center px-4 py-2 border-b border-cream-200">
          You&apos;re offline — your routine, shelf, and check-ins work and stay saved on this device.
        </aside>
      )}

      {/* Main Content Area */}
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 relative z-10 focus:outline-none"
      >
        <CareNotice />
        {/* Keyed by route so navigating away from a crashed page recovers; the navbar stays usable */}
        <ErrorBoundary key={location.pathname} compact>
          <Outlet />
        </ErrorBoundary>
      </main>

      {/* Footer */}
      <div className="relative z-10">
        <AppDisclaimerFooter />
      </div>
    </div>
  );
};