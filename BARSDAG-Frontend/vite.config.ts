import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// `npm run build` writes the finished pages to dist/; the backend's Maven build copies them into its jar.
// `npm run dev` serves the pages on http://localhost:5173 and forwards API calls to the app on port 8080.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: here('dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: { board: here('index.html'), staff: here('staff.html') },
    },
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080', '/actuator': 'http://localhost:8080' },
  },
});
