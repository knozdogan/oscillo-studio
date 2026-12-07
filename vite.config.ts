/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Strict CSP for the production build only. The dev server injects inline <style> (CSS HMR), which
 * `style-src 'self'` would block, so the policy is added at build time instead of living in index.html.
 */
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'";

function cspPlugin(): Plugin {
  return {
    name: 'oscillo-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const anchor = '  <link rel="icon"';
        if (!html.includes(anchor)) throw new Error('oscillo-csp: anchor not found in index.html');
        return html.replace(anchor, `  <meta http-equiv="Content-Security-Policy" content="${CSP}" />\n${anchor}`);
      }
    }
  };
}

// Project page: https://<user>.github.io/oscillo-studio/ . Set BASE=/ for a custom domain.
const base = process.env.BASE ?? '/oscillo-studio/';

export default defineConfig({
  base,
  plugins: [
    preact(),
    cspPlugin(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icon.svg'],
      manifest: {
        name: 'oscillo',
        short_name: 'oscillo',
        description: 'Tuner, chord trainer and practice drills for electric guitar. No audio leaves your device.',
        theme_color: '#121212',
        background_color: '#121212',
        display: 'standalone',
        start_url: '.',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]
      },
      workbox: {
        cacheId: 'oscillo',
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        navigateFallback: 'index.html'
      }
    })
  ],
  build: { target: 'es2022', sourcemap: true },
  worker: { format: 'es' },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] }
});
