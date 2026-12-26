/* Bakes soft contact shadow into each corner of a model, so recesses and seams are dark before any light is placed. */
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import type { Part } from './glb.ts';

type Group = { parts: Part[]; at?: THREE.Vector3; receive?: boolean };
export function bakeAO(groups: Group[], o = { reach: 0.05, rays: 40, floor: 0.16, power: 1.15 }) {
  const pos: number[] = [], ix: number[] = [], v = new THREE.Vector3();
  for (const g of groups) for (const p of g.parts) { const P = p.geo.attributes.position, b = pos.length / 3, at = g.at; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (at) v.add(at); pos.push(v.x, v.y, v.z); } for (let i = 0; i < p.geo.index!.count; i++) ix.push(p.geo.index!.getX(i) + b); }
  const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); all.setIndex(ix); const bvh = new MeshBVH(all), ray = new THREE.Ray(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  const dirs = Array.from({ length: o.rays }, (_, i) => { const u = (i + 0.5) / o.rays, a = i * 2.39996, r = Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]; }), seen = new Map<string, number>(); let n = 0;
  for (const g of groups) for (const p of g.parts) {
    const P = p.geo.attributes.position, M = p.geo.attributes.normal, c = new Float32Array(P.count * 3).fill(1); p.geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (g.receive === false || p.bare) continue;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); if (g.at) v.add(g.at); N.fromBufferAttribute(M, i).normalize(); const key = `${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)},${N.x.toFixed(1)},${N.y.toFixed(1)},${N.z.toFixed(1)}`; let a = seen.get(key);
      if (a === undefined) {
        A.set(Math.abs(N.y) < 0.9 ? 0 : 1, Math.abs(N.y) < 0.9 ? 1 : 0, 0).cross(N).normalize(); B.crossVectors(N, A); let s = 0; const q = ((i * 0.618) % 1) * 6.283, cq = Math.cos(q), sq = Math.sin(q);
        for (const d of dirs) { const x = d[0] * cq - d[1] * sq, y = d[0] * sq + d[1] * cq; ray.direction.set(0, 0, 0).addScaledVector(A, x).addScaledVector(B, y).addScaledVector(N, d[2]); ray.origin.copy(v).addScaledVector(N, 0.0003); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, o.reach); if (h) s += 1 - h.distance / o.reach * 0.6; }
        a = o.floor + (1 - o.floor) * Math.max(0, 1 - s / o.rays) ** o.power; seen.set(key, a); n++;
      }
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = a;
    }
  }
  console.log(`soft shadow baked at ${n} points`);
}
