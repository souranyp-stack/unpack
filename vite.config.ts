import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
/** Squeezes the models once at build time: src/scene/model.ts unpacks them in the browser. */
const squeeze = (): Plugin => { let d = ''; return { name: 'squeeze-models', apply: 'build', configResolved(c) { d = `${c.build.outDir}/models/`; }, closeBundle() { for (const f of readdirSync(d).filter((f) => /\.(glb|json)$/.test(f))) { writeFileSync(`${d}${f}z`, gzipSync(readFileSync(d + f), { level: 9 })); rmSync(d + f); } } }; };
/** `HOST=https://... npm run build` makes a build whose files live at another address than the page (used for Aura, see README). */
export default defineConfig({ base: process.env.HOST || '/', plugins: [squeeze()], build: { target: 'es2022', chunkSizeWarningLimit: 900 }, server: { port: 5310, strictPort: true, watch: { ignored: ['**/shots/**', '**/kit/**', '**/docs/**'] } } });
