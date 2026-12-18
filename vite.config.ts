import { defineConfig as defineViteConfig, type Plugin } from 'vite';
import { defineConfig as defineVitestConfig, mergeConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

function collectDistFiles(dir: string, root: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectDistFiles(full, root));
    } else {
      const rel = '/' + path.relative(root, full).split(path.sep).join('/');
      results.push(rel);
    }
  }
  return results;
}

/** Injects built static assets and route chunks into dist/sw.js for full offline support. */
function pwaPrecachePlugin(): Plugin {
  return {
    name: 'pwa-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const assets = collectDistFiles(distDir, distDir)
        .filter((url) => url !== '/sw.js' && !url.startsWith('/assets/firebase-'))
        .sort();
      const precacheUrls = Array.from(new Set(['/', ...assets]));
      const hash = crypto
        .createHash('sha256')
        .update(precacheUrls.join('|'))
        .digest('hex')
        .slice(0, 12);

      const source = fs.readFileSync(swPath, 'utf8');
      const updated = source
        .replace(/const CACHE_VERSION = '[^']*';/, `const CACHE_VERSION = 'skincare-ritual-${hash}';`)
        .replace(
          /const PRECACHE_URLS = \[[^\]]*\];/,
          `const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};`
        );
      fs.writeFileSync(swPath, updated, 'utf8');
    },
  };
}

// https://vitejs.dev/config/
export default mergeConfig(
  defineViteConfig({
    plugins: [react(), pwaPrecachePlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      // Three.js and Firebase are only downloaded on the screens that need them (the Welcome
      // hero, and sign-in / cloud sync). Giving each its own file lets browsers cache them
      // separately from the app code, which changes more often.
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three/')) return 'three';
            return undefined;
          },
        },
      },
      // The remaining warning is for the lazy Firebase and Three.js chunks, which are not on the
      // first-load path (the main app bundle is about 261 KB). Set to 850 KB so a real
      // regression in the main bundle still shows up in the build output.
      chunkSizeWarningLimit: 850,
    },
  }),
  defineVitestConfig({
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globalSetup: ['./src/test/globalSetup.ts'],
      // Security-rules tests need the Firestore emulator; run them with `npm run test:rules`.
      exclude: ['**/node_modules/**', '**/dist/**', 'rules-tests/**'],
    },
  })
);