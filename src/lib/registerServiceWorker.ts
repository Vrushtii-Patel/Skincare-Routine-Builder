/**
 * Registers the offline service worker in production builds after initial load
 * so caching never interferes with Vite HMR in development.
 */
export function registerServiceWorker(isProd: boolean = import.meta.env.PROD): void {
  if (!isProd || typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Non-fatal: the app remains fully usable online without SW registration.
    });
  };

  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}
