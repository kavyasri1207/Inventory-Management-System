import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: http://localhost:5173 (API calls to /api are proxied to Spring Boot on 8080)
// Build: output goes into the backend's static folder so Spring Boot serves the UI at http://localhost:8080
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' } },
  build: { outDir: '../backend/src/main/resources/static', emptyOutDir: true },
});
