import { defineConfig as defineViteConfig } from 'vite';
import { defineConfig as defineVitestConfig, mergeConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default mergeConfig(
  defineViteConfig({
    plugins: [react()],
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