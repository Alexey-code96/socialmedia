import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = 'http://127.0.0.1:3001';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        secure: false,
      },
      '/uploads': { target: apiTarget, changeOrigin: true, secure: false },
      '/socket.io': { target: apiTarget, ws: true, secure: false },
    },
  },
});
