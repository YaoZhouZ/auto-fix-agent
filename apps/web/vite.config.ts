import UnoCSS from 'unocss/vite';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const webHost = process.env.VITE_DEV_HOST ?? '127.0.0.1';
const webPort = Number(process.env.VITE_DEV_PORT ?? 15173);
const apiPort = Number(process.env.VITE_API_PROXY_PORT ?? process.env.PORT ?? 13080);
const apiHost = process.env.VITE_API_PROXY_HOST ?? '127.0.0.1';

export default defineConfig({
  plugins: [vue(), UnoCSS()],
  server: {
    host: webHost,
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': `http://${apiHost}:${apiPort}`,
    },
  },
});
