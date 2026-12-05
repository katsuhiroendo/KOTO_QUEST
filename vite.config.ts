import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// Shown in the settings dialog so a player can tell which release is running.
function buildLabel(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  define: { __APP_BUILD__: JSON.stringify(buildLabel()) },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) {
            return 'phaser';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
}));
