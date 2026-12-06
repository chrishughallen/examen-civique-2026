import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Stamps a unique build ID into dist/sw.js so every deploy ships a
 * "new" service worker. The browser then re-installs it, precaches the
 * new hashed assets and deletes the old cache.
 */
function stampServiceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'stamp-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const file = resolve(outDir, 'sw.js');
      if (!existsSync(file)) return;
      const buildId = Date.now().toString(36);
      writeFileSync(file, readFileSync(file, 'utf8').replace(/__BUILD_ID__/g, buildId));
    },
  };
}

export default defineConfig({
  plugins: [react(), stampServiceWorker()],
});
