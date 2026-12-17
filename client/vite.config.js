import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5001', '/uploads': 'http://localhost:5001' },
    // Lets the app import ../shared/rules.mjs (business rules shared with the server)
    fs: { allow: ['..'] },
  },
});
