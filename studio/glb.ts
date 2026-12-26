// Small helpers shared by the two model builders: merge geometry by material and write a compressed GLB.
import * as THREE from 'three';
import { Document, NodeIO, type Material, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

export type Part = { mat: string; geo: THREE.BufferGeometry; bare?: boolean };          // bare: leave it out of the baked shadow
export type Branch = { name: string; at?: [number, number, number]; parts?: Part[]; kids?: Branch[] };
export type MatDef = { color: [number, number, number]; metal: number; rough: number };

/** Merge parts that share a material into one geometry. Every attribute present in the first part is kept. */
export function mergeParts(parts: Part[]): Map<string, THREE.BufferGeometry> {
  const by = new Map<string, THREE.BufferGeometry[]>();
  for (const p of parts) {
    if (!by.has(p.mat)) by.set(p.mat, []);
    by.get(p.mat)!.push(p.geo);
  }
  const out = new Map<string, THREE.BufferGeometry>();
  for (const [mat, list] of by) {
    const names = Object.keys(list[0].attributes);
    const count = list.reduce((a, g) => a + g.attributes.position.count, 0);
    const g = new THREE.BufferGeometry();
    for (const n of names) {
      const size = list[0].attributes[n].itemSize;
      const arr = new Float32Array(count * size);
      let o = 0;
      for (const q of list) {
        const a = q.attributes[n];
        if (a) arr.set(a.array as Float32Array, o);
        o += q.attributes.position.count * size;
      }
      g.setAttribute(n, new THREE.BufferAttribute(arr, size));
    }
    const idx: number[] = [];
    let base = 0;
    for (const q of list) {
      const n = q.attributes.position.count;
      if (q.index) for (let i = 0; i < q.index.count; i++) idx.push(q.index.getX(i) + base);
      else for (let i = 0; i < n; i++) idx.push(i + base);
      base += n;
    }
    g.setIndex(idx);
    out.set(mat, g);
  }
  return out;
}

const SEM: Record<string, string> = { position: 'POSITION', normal: 'NORMAL', uv: 'TEXCOORD_0', color: 'COLOR_0' };

export async function writeGLB(file: string, root: Branch, mats: Record<string, MatDef>, extras: object = {}) {
  await MeshoptEncoder.ready;
  const doc = new Document();
  const buf = doc.createBuffer();
  const made = new Map<string, Material>();
  const material = (n: string) => {
    if (!made.has(n)) {
      const d = mats[n];
      if (!d) throw new Error(`No material called ${n}`);
      made.set(n, doc.createMaterial(n).setBaseColorFactor([...d.color, 1]).setMetallicFactor(d.metal).setRoughnessFactor(d.rough));
    }
    return made.get(n)!;
  };
  let tris = 0;
  const walk = (b: Branch): Node => {
    const node = doc.createNode(b.name);
    if (b.at) node.setTranslation(b.at);
    for (const [mat, g] of mergeParts(b.parts ?? [])) {
      const prim = doc.createPrimitive().setMaterial(material(mat));
      for (const [k, a] of Object.entries(g.attributes)) {
        const type = (['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'] as const)[a.itemSize];
        prim.setAttribute(SEM[k] ?? `_${k.toUpperCase()}`, doc.createAccessor().setType(type as 'VEC3').setArray(a.array as Float32Array<ArrayBuffer>).setBuffer(buf));
      }
      prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(g.index!.array)).setBuffer(buf));
      tris += g.index!.count / 3;
      node.addChild(doc.createNode(`${b.name}:${mat}`).setMesh(doc.createMesh(`${b.name}:${mat}`).addPrimitive(prim)));
    }
    for (const k of b.kids ?? []) node.addChild(walk(k));
    return node;
  };
  doc.createScene('scene').addChild(walk(root)).setExtras(extras as Record<string, unknown>);
  await doc.transform(weld(), dedup({ keepUniqueNames: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 14, quantizeTexcoord: 16, quantizeColor: 8, quantizeGeneric: 12 }));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const bin = await io.writeBinary(doc);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(file, bin);
  console.log(`${file}: ${(bin.byteLength / 1024).toFixed(0)} KB, ${tris} triangles`);
}

/** Give a geometry the attributes every part must share. */
export function tidy(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}
