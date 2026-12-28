/* Makes public/ as light as it can be at the same picture size and the same number of triangles.  npx tsx studio/shrink.ts
   Run it after any tool that writes a .webp picture or a borrowed model (places.ts, props.ts, leaves.mjs, waves.mjs). Files that are already small are left alone.
   Pictures: .webp -> .avif (ffmpeg with SVT-AV1). A ground texture with a height in its alpha channel becomes two pictures, colour (-c) and height (-h).
   Models: tighter packing, and the pictures inside them as .avif too. */
import { execFile, execFileSync } from 'node:child_process'; import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { promisify } from 'node:util';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTTextureAVIF } from '@gltf-transform/extensions'; import { meshopt } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { PACKING } from './packing';
const tmp = mkdtempSync(join(tmpdir(), 'shrink-')), run = promisify(execFile), kb = (n: number) => Math.round(n / 1024);
/** Lower is finer. Photographs and surfaces people come close to are kept finest. */
const fine = (n: string) => (/-h$/.test(n) ? 34 : /stills\//.test(n) ? 26 : /img\//.test(n) ? 23 : /-a$/.test(n) ? 24 : 29);
async function avif(from: string, to: string, crf: number, pick = '') {
  await run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-frames:v', '1', '-vf', `${pick}scale=out_color_matrix=bt601:out_range=pc:flags=accurate_rnd+full_chroma_int,format=yuv420p`, '-c:v', 'libsvtav1', '-preset', '2', '-crf', `${crf}`, '-svtav1-params', 'avif=1:tune=1', '-color_range', 'pc', '-colorspace', 'smpte170m', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-f', 'avif', to], { env: { ...process.env, SVT_LOG: '1' } });
}
const files = ['tex', 'img', 'img/stills'].flatMap((d) => readdirSync(`public/${d}`).filter((f) => f.endsWith('.webp')).map((f) => `public/${d}/${f.slice(0, -5)}`)); let before = 0, after = 0;
await Promise.all(Array.from({ length: 5 }, async () => { for (let f; (f = files.pop());) {
  const src = `${f}.webp`; before += statSync(src).size; const out = [`${f}.avif`];
  if (/way-\w+-c$/.test(f)) { out.push(`${f.slice(0, -1)}h.avif`); await Promise.all([avif(src, out[0], fine(f), 'format=rgb24,'), avif(src, out[1], fine('-h'), 'alphaextract,')]); } else await avif(src, out[0], fine(f));
  for (const o of out) after += statSync(o).size; rmSync(src);
} }));
if (before) console.log(`pictures: ${kb(before)} KB -> ${kb(after)} KB`);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const f of readdirSync('public/models').filter((f) => f.endsWith('.glb'))) {
  const p = `public/models/${f}`, d = await io.read(p), r = d.getRoot(); if ((r.getAsset().extras as { packed?: boolean } | undefined)?.packed) continue;
  const pics = r.listTextures().filter((t) => t.getMimeType() !== 'image/avif'); if (pics.length) d.createExtension(EXTTextureAVIF).setRequired(true);
  await Promise.all(pics.map(async (t, i) => { const a = join(tmp, `${f}-${i}.${t.getMimeType().split('/')[1]}`), b = join(tmp, `${f}-${i}.avif`), n = t.getName() || t.getURI(); writeFileSync(a, t.getImage()!); if (/Alpha: 1|ALPH/.test(execFileSync('webpinfo', [a]).toString())) { console.log(`${f}: ${n} keeps its .webp, it has see-through parts`); return; } await avif(a, b, 28); t.setImage(new Uint8Array(readFileSync(b))).setMimeType('image/avif'); }));
  if (!r.listTextures().some((t) => t.getMimeType() === 'image/webp')) r.listExtensionsUsed().find((x) => x.extensionName === 'EXT_texture_webp')?.dispose();
  await d.transform(meshopt({ encoder: MeshoptEncoder, ...PACKING })); r.getAsset().extras = { ...(r.getAsset().extras as object), packed: true };
  const was = statSync(p).size, bin = await io.writeBinary(d); writeFileSync(p, bin); console.log(`${f}: ${kb(was)} KB -> ${kb(bin.length)} KB`);
}
rmSync(tmp, { recursive: true });
