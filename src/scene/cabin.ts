/* The suitcase: one model, one set of joints. Every section poses this same object. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { brushed, weave } from './maps.ts';

export const UNIT = 10;                                   // the model is in metres, the world in 10 cm units
const D2R = Math.PI / 180;
export type Pose = { yaw: number; lie: number; lid: number; latch: number; explode: number; handle: number };
export const REST: Pose = { yaw: -36, lie: 0, lid: 0, latch: 0, explode: 0, handle: 0 };

export type Cabin = Awaited<ReturnType<typeof loadCabin>>;

export async function loadCabin(url: string) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene.getObjectByName('UNPACK_CABIN_ROOT')!;
  const grain = brushed(), cloth = weave();
  const mm = (t: THREE.Texture, metres: number) => { const c = t.clone(); c.repeat.setScalar(1 / metres); c.needsUpdate = true; return c; };
  const metal = (color: THREE.ColorRepresentation, rough: number, bump: number, tile = 0.085) => new THREE.MeshPhysicalMaterial({
    color, metalness: 1, roughness: rough, roughnessMap: mm(grain.rough, tile), normalMap: mm(grain.normal, tile), normalScale: new THREE.Vector2(bump * 0.4, bump), anisotropy: 0.62, anisotropyRotation: 0,
  });
  const mats: Record<string, THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial> = {
    'Graphite anodized alloy': metal(new THREE.Color(0.185, 0.190, 0.196), 0.40, 0.30),
    'Satin titanium edge': metal(new THREE.Color(0.50, 0.49, 0.47), 0.30, 0.12, 0.05),
    'Turned alloy': new THREE.MeshStandardMaterial({ color: '#8f9194', metalness: 1, roughness: 0.34 }),
    'Carbon polymer': new THREE.MeshPhysicalMaterial({ color: '#0b0c0d', roughness: 0.52, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    'Charcoal textile': new THREE.MeshPhysicalMaterial({ color: '#4a4b4d', map: mm(cloth.color, 0.030), normalMap: mm(cloth.normal, 0.030), roughness: 0.95, sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color('#5b5d61') }),
    'Wheel rubber': new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.78 }),
  };
  (mats['Satin titanium edge'] as THREE.MeshPhysicalMaterial).anisotropy = 0;          // it turns tight corners, where a brushed direction shows facets
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.material = mats[(m.material as THREE.Material).name] ?? m.material; m.castShadow = m.receiveShadow = true; });

  const node = (n: string) => root.getObjectByName(n)!;
  const names = ['LID_HINGE', 'LID_SHELL', 'LID_FRAME', 'LID_LINING', 'BASE_SHELL', 'BASE_FRAME', 'BASE_LINING', 'WHEEL_BASE_L', 'WHEEL_BASE_R', 'WHEEL_LID_L', 'WHEEL_LID_R', 'CARRY_SIDE', 'CARRY_TOP', 'HANDLE_RAILS', 'TELESCOPIC_HANDLE', 'LATCH_TOP', 'LATCH_FOOT'] as const;
  const N = Object.fromEntries(names.map((n) => [n, node(n)])) as Record<(typeof names)[number], THREE.Object3D>;
  const home = Object.fromEntries(names.map((n) => [n, N[n].position.clone()])) as Record<(typeof names)[number], THREE.Vector3>;

  // gas struts between base and lid, solved every frame so they always meet both ends
  const struts = [-1, 1].map((s) => {
    const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.0030, 0.0030, 1, 14), mats['Carbon polymer']), b = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 12), mats['Satin titanium edge']);
    a.castShadow = b.castShadow = true; g.add(a, b); root.add(g);
    return { g, a, b, base: new THREE.Vector3(-0.060, s * 0.2595, 0.101), lid: new THREE.Vector3(0.075, s * 0.2595, 0.030) };
  });

  const body = new THREE.Group(); body.add(root); body.scale.setScalar(UNIT);
  const tilt = new THREE.Group(); tilt.add(body);
  const stand = new THREE.Group(); stand.add(tilt); stand.name = 'cabin';

  // points that can touch the ground: tyres, base corners, lid corners
  const touch: THREE.Vector4[] = [];
  for (const x of [-0.132, 0.132]) for (const z of [0.045, 0.185]) touch.push(new THREE.Vector4(x, -0.318, z, 0.0262));
  for (const x of [-0.165, 0.165]) for (const y of [-0.25, 0.25]) { touch.push(new THREE.Vector4(x, y, 0.0255, 0.0285)); touch.push(new THREE.Vector4(x, y, 0.2045, 0.0285)); }
  const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(0, 0, 1), mid = new THREE.Vector3(0, 0, 0.115), a = new THREE.Vector3(), b = new THREE.Vector3();
  const off = (n: (typeof names)[number], x: number, y: number, z: number) => N[n].position.set(home[n].x + x, home[n].y + y, home[n].z + z);

  function pose(p: Pose) {
    q.setFromAxisAngle(fwd, -90 * D2R * p.lie).multiply(qy.setFromAxisAngle(up, p.yaw * D2R));
    tilt.quaternion.copy(q);
    // stand on whatever is lowest, so nothing floats or sinks while the case tips over
    let low = Infinity;
    for (const t of touch) low = Math.min(low, v.set(t.x, t.y, t.z).applyQuaternion(q).y - t.w);
    v.copy(mid).applyQuaternion(q);
    // tip about the base edge: that edge keeps its place on the stone
    const phi = p.lie * 90 * D2R, cx = -2.75 + (-1.15 * Math.cos(phi) + 2.75 * Math.sin(phi));
    tilt.position.set(cx - v.x * UNIT, -low * UNIT, -v.z * UNIT);

    const e = p.explode, open = p.lid * 105 * D2R;
    N.LID_HINGE.rotation.y = -open;
    off('LID_HINGE', 0, 0, e * 0.115); off('LID_SHELL', 0, 0, e * 0.170); off('LID_FRAME', 0, 0, e * 0.072); off('LID_LINING', 0, 0, e * 0.018);
    off('BASE_LINING', 0, 0, e * 0.045); off('BASE_FRAME', 0, 0, 0); off('BASE_SHELL', 0, 0, -e * 0.105);
    off('HANDLE_RAILS', 0, e * 0.030, -e * 0.045); off('TELESCOPIC_HANDLE', 0, p.handle * 0.30 + e * 0.030, -e * 0.045);
    off('WHEEL_BASE_L', -e * 0.012, -e * 0.085, -e * 0.105); off('WHEEL_BASE_R', e * 0.012, -e * 0.085, -e * 0.105);
    off('WHEEL_LID_L', -e * 0.012, -e * 0.085, e * 0.170); off('WHEEL_LID_R', e * 0.012, -e * 0.085, e * 0.170);
    off('CARRY_SIDE', e * 0.060, 0, -e * 0.02); off('CARRY_TOP', 0, e * 0.060, 0);
    off('LATCH_TOP', e * 0.055, 0, e * 0.06); off('LATCH_FOOT', e * 0.055, 0, e * 0.06);
    const l = p.latch * 82 * D2R;
    N.LATCH_TOP.rotation.y = -l; N.LATCH_FOOT.rotation.y = -l;

    const show = e < 0.02;
    for (const s of struts) {
      s.g.visible = show && p.lid > 0.004; if (!s.g.visible) continue;
      a.copy(s.base); b.copy(s.lid).applyAxisAngle(up, -open).add(home.LID_HINGE);
      const len = a.distanceTo(b), dir = b.clone().sub(a).normalize(), body = 0.085;
      s.a.quaternion.setFromUnitVectors(up, dir); s.b.quaternion.copy(s.a.quaternion);
      s.a.scale.y = Math.min(body, len); s.a.position.copy(a).addScaledVector(dir, Math.min(body, len) / 2);
      s.b.scale.y = len; s.b.position.copy(a).addScaledVector(dir, len / 2);
    }
  }
  /* what the stone needs to know to darken under the case: footprint and the four tyres */
  const foot = { box: new THREE.Vector4(), on: new THREE.Vector2(), tyres: [0, 1, 2, 3].map(() => new THREE.Vector3()) };
  function ground(p: Pose, lift: number) {
    const e = p.explode * 0.6; foot.box.set(tilt.position.x + v.copy(mid).applyQuaternion(q).x * UNIT, 0, Math.cos(p.yaw * D2R), Math.sin(p.yaw * D2R));
    foot.on.set(Math.max(0, 1 - p.lie * 2.2) * (1 - e) / (1 + lift * 2), Math.max(0, p.lie - 0.72) / 0.28);
    foot.tyres.forEach((t, i) => { const k = touch[i], far = k.z > 0.1 ? 0.170 : -0.105; v.set(k.x, k.y - p.explode * 0.085, k.z + p.explode * far).applyQuaternion(q).multiplyScalar(UNIT).add(tilt.position); t.set(v.x, v.z, Math.max(0, v.y - 0.262 + lift)); });
  }
  pose(REST);
  return { foot, ground, stand, tilt, root, nodes: N, mats, shell: mats['Graphite anodized alloy'] as THREE.MeshPhysicalMaterial, trim: mats['Satin titanium edge'] as THREE.MeshPhysicalMaterial, pose };
}
