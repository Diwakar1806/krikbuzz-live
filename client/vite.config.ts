import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const devProxy = {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/ws': {
    target: 'ws://localhost:5000',
    ws: true,
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: devProxy,
  },
  preview: {
    port: 4173,
    proxy: devProxy,
  },
  build: {
    rolldownOptions: {
      output: {
        // Vite 8 uses Rolldown codeSplitting groups so heavy libraries stay out of the entry chunk
        codeSplitting: {
          groups: [
            {
              name: 'recharts',
              test: /node_modules[\\/](recharts|d3-|victory-vendor)/,
              priority: 20,
            },
            {
              name: 'query',
              test: /node_modules[\\/]@tanstack[\\/]react-query/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
});
