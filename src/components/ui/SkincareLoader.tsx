import React from 'react';

/**
 * Loading fallback shown while a lazily loaded page downloads.
 * A serum dropper releases a droplet that falls into a ripple, in the app's rose and lavender palette.
 * Motion is disabled for users who set "Reduce motion" in their system settings.
 */
export const SkincareLoader: React.FC = () => (
    <div
        role="status"
        aria-live="polite"
        className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#FBEFF3] text-[#8A5A6B]"
    >
        <style>{`
      @keyframes skin-drop-fall {
        0%   { transform: translateY(-6px); opacity: 0; }
        15%  { opacity: 1; }
        70%  { transform: translateY(26px); opacity: 1; }
        80%  { transform: translateY(30px); opacity: 0; }
        100% { transform: translateY(30px); opacity: 0; }
      }
      @keyframes skin-ripple {
        0%, 70%  { transform: scale(0.4); opacity: 0; }
        75%      { opacity: 0.7; }
        100%     { transform: scale(1.6); opacity: 0; }
      }
      @keyframes skin-bottle-glow {
        0%, 100% { opacity: 0.85; }
        50%      { opacity: 1; }
      }
      .skin-loader-drop   { animation: skin-drop-fall 1.8s ease-in infinite; }
      .skin-loader-ripple { animation: skin-ripple 1.8s ease-out infinite; transform-origin: center; }
      .skin-loader-bottle { animation: skin-bottle-glow 1.8s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) {
        .skin-loader-drop, .skin-loader-ripple, .skin-loader-bottle { animation: none; }
        .skin-loader-drop { opacity: 1; transform: translateY(26px); }
        .skin-loader-ripple { opacity: 0.5; transform: scale(1.2); }
      }
    `}</style>

        <svg width="64" height="88" viewBox="0 0 64 88" aria-hidden="true">
            {/* Dropper bulb */}
            <rect x="24" y="4" width="16" height="14" rx="5" fill="#C496A1" />
            {/* Collar */}
            <rect x="20" y="16" width="24" height="7" rx="2" fill="#B7838F" />
            {/* Bottle body */}
            <g className="skin-loader-bottle">
                <rect x="14" y="22" width="36" height="46" rx="10" fill="#F4E4EA" stroke="#C496A1" strokeWidth="2" />
                <rect x="14" y="44" width="36" height="24" rx="10" fill="#DDD6EB" opacity="0.85" />
                <rect x="22" y="36" width="20" height="10" rx="2" fill="#FFFFFF" opacity="0.8" />
            </g>
            {/* Falling droplet */}
            <path
                className="skin-loader-drop"
                d="M32 0 C32 0 26 8 26 13 A6 6 0 0 0 38 13 C38 8 32 0 32 0 Z"
                fill="#C496A1"
                style={{ transformOrigin: '32px 14px' }}
            />
            {/* Ripple under the bottle */}
            <ellipse
                className="skin-loader-ripple"
                cx="32"
                cy="84"
                rx="18"
                ry="4"
                fill="none"
                stroke="#C496A1"
                strokeWidth="2"
            />
        </svg>

        <p className="text-base font-medium tracking-wide text-[#6E4658]">Loading…</p>
    </div>
);