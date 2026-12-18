import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  DARK_THEME_COLOR,
  LIGHT_THEME_COLOR,
  THEME_STORAGE_KEY,
  readStoredTheme,
  setThemePreference,
} from '../theme';
import { Navbar } from '../../components/layout/Navbar';
import { Settings } from '../../pages/Settings';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

describe('theme preference utilities', () => {
  let meta: HTMLMetaElement;
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = '';
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = LIGHT_THEME_COLOR;
    document.head.appendChild(meta);
  });

  afterEach(() => {
    meta?.remove();
    document.documentElement.classList.remove('dark');
    vi.unstubAllGlobals();
  });

  it('defaults to system and persists explicit dark/light choices', () => {
    expect(readStoredTheme()).toBe('system');

    setThemePreference('dark');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(meta.content).toBe(DARK_THEME_COLOR);

    setThemePreference('light');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(meta.content).toBe(LIGHT_THEME_COLOR);

    setThemePreference('system');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('toggles dark mode from the Navbar button', () => {
    render(
      <MemoryRouter initialEntries={['/today']}>
        <Navbar />
      </MemoryRouter>
    );

    const button = screen.getByRole('button', { name: 'Switch to dark mode' });
    fireEvent.click(button);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('allows selecting System, Light, or Dark in Settings Appearance', () => {
    render(
      <MemoryRouter initialEntries={['/settings']}>
        <Settings />
      </MemoryRouter>
    );

    const darkBtn = screen.getByRole('button', { name: 'Dark' });
    const lightBtn = screen.getByRole('button', { name: 'Light' });
    const systemBtn = screen.getByRole('button', { name: 'System' });

    expect(systemBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(darkBtn);
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(lightBtn);
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
