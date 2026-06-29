import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_API_TARGET || 'http://localhost:50060';

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    server: {
      port: 5173,
      proxy: {
        '/api/mcp/dify': {
          target: apiTarget,
          changeOrigin: true,
          timeout: 300_000,
          proxyTimeout: 300_000
        },
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          timeout: 60_000,
          proxyTimeout: 60_000
        }
      }
    }
  };
});
