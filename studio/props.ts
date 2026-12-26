/* Trims the two borrowed models for the web: one colour, fewer triangles, small WebP textures.
   npx tsx studio/props.ts <folder with shoe.glb and Camera_01/>  ->  public/models/shoe.glb, public/models/camera.glb */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP, KHRMaterialsVariants } from '@gltf-transform/extensions';
import { dedup, flatten, join as joinMeshes, meshopt, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const from = process.argv[2], tmp = mkdtempSync(join(tmpdir(), 'props-')); await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** Re-encode every texture that is still used. */
function webp(d: Document, size: (n: string) => number, look: (n: string) => string) {
  d.createExtension(EXTTextureWebP).setRequired(true);
  for (const [i, t] of d.getRoot().listTextures().entries()) { const n = `${t.getName()} ${t.getURI()}`, a = join(tmp, `${i}.jpg`), b = join(tmp, `${i}.png`), c = join(tmp, `${i}.webp`), s = size(n); writeFileSync(a, t.getImage()!); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-vf', `${look(n)}scale=${s}:${s}`, b]); execFileSync('cwebp', ['-quiet', '-q', /nor/i.test(n) ? '84' : '80', b, '-o', c]); t.setImage(new Uint8Array(readFileSync(c))).setMimeType('image/webp').setURI(''); }
}
async function save(d: Document, file: string, ratio: number) {
  await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.0006 }), prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); const bin = await io.writeBinary(d); writeFileSync(file, bin);
  console.log(file, Math.round(bin.byteLength / 1024) + ' KB', d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((a, p) => a + p.getIndices()!.getCount() / 3, 0) + ' triangles');
}
{ // the sneaker: the dark colourway, its red turned to tan
  const d = await io.read(join(from, 'shoe.glb')), r = d.getRoot(), v = r.listExtensionsUsed().find((x) => x.extensionName === 'KHR_materials_variants') as KHRMaterialsVariants, street = r.listTextures().find((t) => /Street/.test(t.getName()))!;
  for (const m of r.listMaterials()) m.setBaseColorTexture(street); v.dispose(); await d.transform(prune(), dedup()); const keep = r.listMeshes()[0].listPrimitives()[0].getMaterial()!; for (const m of r.listMaterials()) if (m !== keep) m.dispose(); keep.setName('Sneaker'); await d.transform(prune());
  webp(d, () => 1024, (n) => (/diffuse/i.test(n) ? 'hue=h=32:s=0.62,eq=brightness=-0.02,' : '')); await save(d, 'public/models/shoe.glb', 0.72);
}
{ // the camera, without its trailing strap
  const d = await io.read(join(from, 'Camera_01/Camera_01.gltf')), r = d.getRoot(); for (const m of r.listMeshes()) for (const p of m.listPrimitives()) if (/strap/.test(p.getMaterial()?.getName() ?? '') && p.getIndices()!.getCount() / 3 > 3000) p.dispose();
  for (const x of r.listExtensionsUsed()) if (x.extensionName === 'KHR_materials_transmission') x.dispose(); await d.transform(prune(), flatten(), joinMeshes()); // the maker's name and numbers are painted out: a template must not carry another company's mark
  const wipe = (n: string) => { const c = /nor/.test(n) ? '0x8080ff' : /arm/.test(n) ? '0xff7000' : '0x0b0a0a', b = (x: number, y: number, w: number, h: number) => `drawbox=x=iw*${x}:y=ih*${y}:w=iw*${w}:h=ih*${h}:color=${c}:t=fill,`; return /lens_body/.test(n) ? b(0.012, 0.206, 0.575, 0.020) : b(0.735, 0.570, 0.114, 0.062) + b(0.615, 0.637, 0.098, 0.023); };
  webp(d, (n) => (/body_diff|Camera_01_body_nor/.test(n) ? 1024 : 512), wipe); await save(d, 'public/models/camera.glb', 0.72);
}
