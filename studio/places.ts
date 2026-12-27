/* What stands along the way out, one small file for each destination, trimmed from Poly Haven models (CC0).
   npx tsx studio/places.ts <folder with the downloads>  ->  public/models/place-*.glb and public/tex/way-*.webp */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, meshopt, prune, simplifyPrimitive, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const from = process.argv[2], tmp = mkdtempSync(join(tmpdir(), 'places-')), run = (c: string, ...a: string[]) => execFileSync(c, a); await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
/** model: which of its parts to keep, and how many triangles each may have. */
const PLACES: Record<string, Record<string, [RegExp, number][]>> = {
  mediterranean: { potted_plant_01: [[/stem/, 3000], [/_pot$/, 3000], [/pebbles/, 5000], [/leaves/, 36000]], potted_plant_02: [[/_pot$/, 3000], [/leaves/, 10000], [/dirt/, 2500]], planter_pot_clay: [[/./, 3000]], shrub_04: [[/./, 20000]] },
  alpine: { wooden_lantern_01: [[/./, 6000]], rock_moss_set_02: [[/rock(09|11|12)/, 6000]], fern_02: [[/_[bc]$/, 2400]] },
  kyoto: { rock_moss_set_02: [[/rock(07|09|11|12)/, 7000]], fern_02: [[/_[abc]$/, 2400]] },
};
const ALPHA: Record<string, string> = { fern_02: 'Alpha.png', potted_plant_01_leaves: 'leaves_alpha.png', potted_plant_02_leaves: 'leaves_alpha.png', shrub_04: 'Alpha.png' };
async function place(name: string) {
  const d = new Document(); d.createExtension(EXTTextureWebP).setRequired(true); d.createScene();
  for (const [model, keep] of Object.entries(PLACES[name])) {
    const s = await io.read(join(from, model, `${model}.gltf`)), r = s.getRoot();
    for (const n of r.listNodes()) { const m = n.getMesh(), k = keep.find(([x]) => x.test(n.getName())); if (!m) continue; if (!k) { n.dispose(); m.dispose(); } }
    for (const m of r.listMaterials()) { m.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setRoughnessFactor(0.85).setMetallicFactor(0); if (/glass/.test(m.getName())) m.setBaseColorTexture(null).setNormalTexture(null).setBaseColorFactor([1, 0.72, 0.38, 1]).setAlphaMode('OPAQUE'); }
    await s.transform(prune(), dedup(), weld());
    for (const n of r.listNodes()) { const m = n.getMesh(); if (!m) continue; const max = keep.find(([x]) => x.test(n.getName()))![1]; for (const p of m.listPrimitives()) { const t = p.getIndices()!.getCount() / 3; if (t > max) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: max / t, error: 0.02 }); } }
    for (const m of r.listMaterials()) for (const [t, kind] of [[m.getBaseColorTexture(), 'c'], [m.getNormalTexture(), 'n']] as const) {
      if (!t || t.getMimeType() === 'image/webp') continue; const id = `${name}-${m.getName()}-${kind}`, a = join(tmp, `${id}.jpg`), b = join(tmp, `${id}.png`), c = join(tmp, `${id}.webp`), mask = ALPHA[m.getName()]; writeFileSync(a, t.getImage()!);
      if (kind === 'c' && mask && existsSync(join(from, model, mask))) run('ffmpeg', '-v', 'error', '-y', '-i', a, '-i', join(from, model, mask), '-filter_complex', '[0]scale=1024:1024[x];[1]format=gray,scale=1024:1024[y];[x][y]alphamerge', b); else run('ffmpeg', '-v', 'error', '-y', '-i', a, b);
      run('cwebp', '-quiet', '-q', kind === 'n' ? '80' : '82', b, '-o', c); t.setImage(new Uint8Array(readFileSync(c))).setMimeType('image/webp').setURI('');
    }
    mergeDocuments(d, s);
  }
  const r = d.getRoot(), [main, ...more] = r.listScenes(); for (const s of more) { for (const n of s.listChildren()) main.addChild(n); s.dispose(); } await d.transform(unpartition(), prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const bin = await io.writeBinary(d), file = `public/models/place-${name}.glb`; writeFileSync(file, bin); console.log(file, Math.round(bin.byteLength / 1024) + ' KB', r.listNodes().filter((n) => n.getMesh()).map((n) => `${n.getName()}:${n.getMesh()!.listPrimitives().reduce((a, p) => a + p.getIndices()!.getCount() / 3, 0)}`).join(' '));
}
/** The ground: colour with its height in the alpha channel, and the way it faces. */
function ground(src: string, out: string, size: number, look = '') {
  const c = join(tmp, `${out}.png`); run('ffmpeg', '-v', 'error', '-y', '-i', join(from, `${src}-c.jpg`), '-i', join(from, `${src}-d.jpg`), '-filter_complex', `[0]${look}scale=${size}:${size}[x];[1]format=gray,normalize=smoothing=0,scale=${size}:${size}[y];[x][y]alphamerge`, c); run('cwebp', '-quiet', '-q', '80', '-alpha_q', '70', '-exact', c, '-o', `public/tex/way-${out}-c.webp`);
  const n = join(tmp, `${out}-n.png`); run('ffmpeg', '-v', 'error', '-y', '-i', join(from, `${src}-n.jpg`), '-vf', `scale=${size}:${size}`, n); run('cwebp', '-quiet', '-q', '78', n, '-o', `public/tex/way-${out}-n.webp`); console.log(out);
}
ground('rock_tile_floor', 'terrace', 2048); ground('yellow_stone_wall', 'rubble', 1024); ground('wood_planks_grey', 'planks', 2048); ground('stone_tiles_02', 'path', 2048); ground('gravel_stones', 'gravel', 1024); ground('aerial_grass_rock', 'moss', 1024);
await Promise.all(Object.keys(PLACES).map(place));
