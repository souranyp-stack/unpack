import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
/** Squeezes the models once at build time: src/scene/model.ts unpacks them in the browser. */
const squeeze = (): Plugin => ({ name: 'squeeze-models', apply: 'build', closeBundle() { const d = 'dist/models/'; for (const f of readdirSync(d).filter((f) => /\.(glb|json)$/.test(f))) { writeFileSync(`${d}${f}z`, gzipSync(readFileSync(d + f), { level: 9 })); rmSync(d + f); } } });
export default defineConfig({ plugins: [squeeze()], build: { target: 'es2022', chunkSizeWarningLimit: 900 }, server: { port: 5310, strictPort: true, watch: { ignored: ['**/shots/**', '**/kit/**', '**/docs/**'] } } });
