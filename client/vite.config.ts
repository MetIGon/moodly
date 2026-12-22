import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Приводит VITE_BASE к виду «/» или «/moodly/»:
 * GitHub Pages для проектного репозитория отдаёт сайт из подпути /<repo>/,
 * для user site (<username>.github.io) и локального продакшена — из корня.
 */
function normalizeBase(value: string | undefined): string {
  const raw = (value || '/').trim();
  if (!raw || raw === '/') return '/';
  if (/^https?:\/\//i.test(raw)) return raw.endsWith('/') ? raw : `${raw}/`;
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const devApi = env.VITE_DEV_API || 'http://localhost:3000';

  return {
    base: normalizeBase(env.VITE_BASE),
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: devApi,
          changeOrigin: true,
        },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api': {
          target: devApi,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
