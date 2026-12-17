import { defineConfig } from 'vite';

/**
 * Preload the two faces that are on screen before anything else (the hero headline and the body text).
 *
 * Without this the browser paints the fallback, then swaps: the Home headline loses a line and everything under it
 * moves ~48 px (CLS 0.22 measured in the Nov 2026 audit). The hashes are only known after the bundle is written, so the
 * link tags are injected from the emitted asset names, relative to `base: './'`.
 */
const preloadAboveFoldFonts = () => ({
  name: 'preload-above-fold-fonts',
  apply: 'build' as const,
  enforce: 'post' as const,
  transformIndexHtml: {
    order: 'post' as const,
    handler(html: string, ctx: { bundle?: Record<string, unknown> }) {
      const fonts = Object.keys(ctx.bundle ?? {}).filter(f => /Instrument(Serif|Sans)-Regular[^/]*\.woff2$/.test(f));
      return {
        html,
        tags: fonts.map(f => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: './' + f },
          injectTo: 'head-prepend' as const,
        })),
      };
    },
  },
});

export default defineConfig({
  base: './',
  plugins: [preloadAboveFoldFonts()],
  server: {
    host: '0.0.0.0',
    fs: { allow: ['../..'] },
    // Allow the Arena preview host (https://{port}-{sandboxId}.e2b.app) as well as localhost.
    // Vite types this as `string[] | true`; `true` allows every host, which a dev/preview
    // server needs (the preview host is not a fixed, known name). No cast required.
    allowedHosts: true,
  },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 1000 },
});
