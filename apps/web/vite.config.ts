import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  server: { port: 3000 },
  plugins: [react()],
  optimizeDeps: {
    include: [
      'react',
      'react-dom/client',
      '@animate-ui/react/primitives/effects/effect',
      '@animate-ui/react/primitives/buttons/button',
      '@animate-ui/react/primitives/radix-ui/dialog',
      '@animate-ui/react/primitives/radix-ui/popover',
      '@animate-ui/react/primitives/radix-ui/select',
      '@animate-ui/react/primitives/radix-ui/dropdown-menu',
      '@animate-ui/react/primitives/radix-ui/tabs',
      '@animate-ui/react/icons',
    ],
  },
  resolve: {
    dedupe: ['react', 'react-dom', '@tanstack/react-router'],
    alias: {
      react: resolve(__dirname, 'node_modules/react'),
      'react-dom': resolve(__dirname, 'node_modules/react-dom'),
    },
  },
});
