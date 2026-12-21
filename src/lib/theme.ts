import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'skincare_theme';
export const LIGHT_THEME_COLOR = '#FFF1F4';
export const DARK_THEME_COLOR = '#211C26';

const THEME_CHANGE_EVENT = 'skincare-theme-change';

function getStorage(): Storage | null {
  try {
    const candidate =
      typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function'
        ? window.localStorage
        : typeof globalThis !== 'undefined' &&
            typeof (globalThis as { localStorage?: Storage }).localStorage?.getItem === 'function'
          ? (globalThis as { localStorage?: Storage }).localStorage ?? null
          : null;
    return candidate;
  } catch {
    return null;
  }
}

export function readStoredTheme(): ThemePreference {
  try {
    const raw = getStorage()?.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // Ignore storage access errors in private browsing / restricted environments.
  }
  return 'system';
}

export function getSystemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? getSystemTheme() : pref;
}

export function applyThemeToDocument(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.style.colorScheme = resolved;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
    }
  }
  return resolved;
}

export function setThemePreference(pref: ThemePreference): ResolvedTheme {
  try {
    const storage = getStorage();
    if (pref === 'system') {
      storage?.removeItem(THEME_STORAGE_KEY);
    } else {
      storage?.setItem(THEME_STORAGE_KEY, pref);
    }
  } catch {
    // Ignore storage write errors.
  }
  const resolved = applyThemeToDocument(pref);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: pref }));
  }
  return resolved;
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(readStoredTheme);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(readStoredTheme())
  );

  useEffect(() => {
    setResolvedTheme(applyThemeToDocument(preference));

    const handleSync = () => {
      const next = readStoredTheme();
      setPreference(next);
      setResolvedTheme(applyThemeToDocument(next));
    };

    window.addEventListener(THEME_CHANGE_EVENT, handleSync);
    window.addEventListener('storage', handleSync);

    let media: MediaQueryList | null = null;
    const handleMedia = () => {
      if (readStoredTheme() === 'system') {
        setResolvedTheme(applyThemeToDocument('system'));
      }
    };
    if (typeof window.matchMedia === 'function') {
      media = window.matchMedia('(prefers-color-scheme: dark)');
      media.addEventListener?.('change', handleMedia);
    }

    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
      media?.removeEventListener?.('change', handleMedia);
    };
  }, [preference]);

  const setTheme = useCallback((next: ThemePreference) => {
    setPreference(next);
    setResolvedTheme(setThemePreference(next));
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  return {
    preference,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
    setTheme,
    toggleTheme,
  };
}
