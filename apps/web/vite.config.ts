import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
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
