import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@shared': fileURLToPath(new URL('../../shared/src', import.meta.url)) } },
  server: { port: 5174, host: true },
  preview: { port: 5174, host: true },
  build: { chunkSizeWarningLimit: 900 },
});
