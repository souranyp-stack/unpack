import { defineConfig } from 'vite';
export default defineConfig({ build: { target: 'es2022', chunkSizeWarningLimit: 900 }, server: { port: 5310, strictPort: true, watch: { ignored: ['**/shots/**', '**/public/**', '**/kit/**', '**/docs/**'] } } });
