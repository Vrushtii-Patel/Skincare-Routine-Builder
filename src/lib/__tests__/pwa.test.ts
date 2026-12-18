import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from '../registerServiceWorker';

const ROOT = process.cwd();

describe('PWA manifest, icons, and service worker', () => {
  it('provides a valid web manifest whose icons all exist in public/', () => {
    const manifestPath = path.join(ROOT, 'public/manifest.webmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.short_name).toBe('Skincare Ritual');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#FFF1F4');
    expect(manifest.theme_color).toBe('#FFF1F4');

    const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');

    const purposes = manifest.icons.map((icon: { purpose?: string }) => icon.purpose);
    expect(purposes).toContain('maskable');

    for (const icon of manifest.icons as Array<{ src: string }>) {
      const iconPath = path.join(ROOT, 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(iconPath)).toBe(true);
    }
  });

  it('links the manifest, apple touch icon, and theme color in index.html', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon" href="/icons/apple-touch-icon.png"');
    expect(html).toContain('name="theme-color" content="#FFF1F4"');
    expect(fs.existsSync(path.join(ROOT, 'public/icons/apple-touch-icon.png'))).toBe(true);
  });

  it('ships an offline service worker script in public/sw.js', () => {
    const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain("addEventListener('install'");
    expect(sw).toContain("addEventListener('activate'");
    expect(sw).toContain("addEventListener('fetch'");
    expect(sw).toContain("caches.match('/index.html')");
  });
});

describe('registerServiceWorker', () => {
  const originalSw = navigator.serviceWorker;

  afterEach(() => {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: originalSw,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  it('does nothing outside production builds', () => {
    const register = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register },
      configurable: true,
    });
    registerServiceWorker(false);
    expect(register).not.toHaveBeenCalled();
  });

  it('registers /sw.js in production builds', () => {
    const register = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register },
      configurable: true,
    });
    registerServiceWorker(true);
    expect(register).toHaveBeenCalledWith('/sw.js');
  });
});
