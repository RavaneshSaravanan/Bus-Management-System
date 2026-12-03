import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// Phones only allow camera access on HTTPS (or localhost). `npm run dev:https` enables a self-signed certificate.
export default defineConfig(() => {
  const https = process.env.VITE_HTTPS === 'true';
  return {
    plugins: [react(), ...(https ? [basicSsl()] : [])],
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/api': { target: 'http://localhost:5000', changeOrigin: true },
        '/uploads': { target: 'http://localhost:5000', changeOrigin: true },
      },
    },
  };
});
