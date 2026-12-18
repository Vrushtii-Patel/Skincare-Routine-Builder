import React from 'react';
import { NavLink } from 'react-router-dom';
import { Flame, Moon, Sun } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useStreak } from '../../hooks/useStreak';
import { useTheme } from '../../lib/theme';

export const Navbar: React.FC = () => {
  const profile = useStore((state) => state.profile);
  const { currentStreak, isTodayAmComplete, isTodayPmComplete } = useStreak();
  const { isDark, toggleTheme } = useTheme();

  // `short` is the label on the narrow mobile bar only; `label` is the full name used everywhere else
  const navItems = [
    { to: '/today', label: 'Today', short: 'Today' },
    { to: '/routine', label: 'Routine', short: 'Routine' },
    { to: '/week', label: 'Week Plan', short: 'Week' },
    { to: '/shelf', label: 'Shelf', short: 'Shelf' },
    { to: '/compatibility', label: 'Checker', short: 'Checker' },
    { to: '/settings', label: 'Profile', short: 'Profile' },
  ];

  const focusRing =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2';

  return (
    <>
      {/* Desktop Top Navbar matching Landing Page */}
      <header className="sticky top-0 z-40 bg-white/65 backdrop-blur-xl border-b border-white/70 px-4 sm:px-8 py-3.5 transition-all shadow-2xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Logo & Brand */}
          <NavLink to="/today" className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-4 rounded-full">
            <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center text-rose-700 shadow-2xs group-hover:scale-105 transition-transform">
              <svg viewBox="0 0 40 40" fill="currentColor" className="w-4.5 h-4.5">
                <path d="M20 0c1.2 11.5 8.5 18.8 20 20-11.5 1.2-18.8 8.5-20 20-1.2-11.5-8.5-18.8-20-20C11.5 18.8 18.8 11.5 20 0z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg text-cocoa-900 tracking-tight leading-tight">
                Skincare Ritual
              </span>
              <span className="text-[10px] uppercase tracking-widest text-cocoa-600 font-semibold">
                Routine Builder & Planner
              </span>
            </div>
          </NavLink>

          {/* Desktop Frosted Links Pill (No icons, matching landing page) */}
          <nav aria-label="Main" className="hidden md:flex items-center gap-1.5 bg-white/75 backdrop-blur-md p-1.5 rounded-full border border-white/90 shadow-2xs">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-5 py-1.5 rounded-full text-[13.5px] whitespace-nowrap transition-all duration-200 ${focusRing} ${isActive
                    ? 'bg-gradient-to-r from-[#441F2E] to-[#2D141F] dark:from-[#9E4E68] dark:to-[#7C374F] text-white shadow-xs font-semibold'
                    : 'text-cocoa-600 hover:text-cocoa-900 hover:bg-white/60 font-medium'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right controls: Streak Badge + Dark Mode Toggle */}
          <div className="flex items-center gap-2.5">
            {profile.isOnboarded && currentStreak > 0 && (
              <div
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md transition-all bg-white/85 text-rose-800 border-rose-300 shadow-2xs"
                title={`${currentStreak} day streak. Today: AM ${isTodayAmComplete ? '✓' : '—'}, PM ${isTodayPmComplete ? '✓' : '—'}`}
              >
                <Flame aria-hidden="true" className="w-3.5 h-3.5 text-rose-500 fill-rose-500 animate-pulse" />
                <span>{currentStreak}d streak</span>
                <span className="sr-only">
                  {`. Today: morning routine ${isTodayAmComplete ? 'complete' : 'not complete'}, evening routine ${isTodayPmComplete ? 'complete' : 'not complete'}`}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`w-9 h-9 rounded-full flex items-center justify-center border backdrop-blur-md bg-white/80 border-cream-200 text-cocoa-700 hover:text-cocoa-900 hover:bg-white transition-all shadow-2xs ${focusRing}`}
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-rose-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-cocoa-700" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav aria-label="Main" className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/85 backdrop-blur-xl border-t border-white/80 px-2 py-2 flex items-center justify-around shadow-soft-lg">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={item.label}
            className={({ isActive }) =>
              `flex-1 min-w-0 px-1 py-1.5 rounded-2xl text-[11px] text-center whitespace-nowrap transition-all ${focusRing} ${isActive
                ? 'bg-gradient-to-r from-[#441F2E] to-[#2D141F] dark:from-[#9E4E68] dark:to-[#7C374F] text-white font-semibold shadow-2xs'
                : 'text-cocoa-600 hover:text-cocoa-900 font-medium'
              }`
            }
          >
            <span>{item.short}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
};