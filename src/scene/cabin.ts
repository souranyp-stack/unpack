/* The suitcase: one model, one set of joints. Every section poses this same object. */
import * as THREE from 'three';
import { model } from './model.ts';
import { brushed } from './maps.ts';

export const UNIT = 10;                                   // the model is in metres, the world in 10 cm units
const D2R = Math.PI / 180;
export type Pose = { yaw: number; lie: number; lid: number; latch: number; explode: number; handle: number; x?: number; z?: number; roll?: number; steer?: number; tip?: number; rock?: number; size?: number };          // size: how far the collar is stretched, 0..1; x, z: rolled this far from its place; roll: distance on the tyres; steer: where the casters point; tip: leaned back onto two wheels; rock: a small sway, all angles in degrees
export const REST: Pose = { yaw: -36, lie: 0, lid: 0, latch: 0, explode: 0, handle: 0 };

/** How much deeper the case gets when its collar is stretched, in metres of the model. */
export const STRETCH = 0.07;
/** Water on metal: beads that sit, and drops that run down and leave a trail. In the case's own upright axes, metres. */
const WATER = /* glsl */ `uniform float uWet,uRun;varying vec3 vO,vON;
  float w12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec3 bead(vec2 p,float n,float full){vec2 i=floor(p*n),f=fract(p*n)-.5;float h=w12(i),k=w12(i+7.3);if(h>full)return vec3(0.);vec2 d=f-(vec2(k,w12(i+3.1))-.5)*.44;d.y*=.86;float r=.10+.22*k*k,l=length(d)/r;return l<1.?vec3(d/r*l,1.-smoothstep(.85,1.,l)):vec3(0.);}
  vec3 runs(vec2 p,float t){float c=floor(p.x*58.),r=w12(vec2(c,3.7));vec2 q=vec2(p.x*58.,p.y*6.5+t*(.25+.95*r*r)+r*19.);vec2 i=floor(q),f=fract(q);float h=w12(i);if(h>.50*uWet)return vec3(0.);float x=f.x-.5-(h-.25)*.9-sin(q.y*8.+h*40.)*.05;vec2 d=vec2(x,(f.y-.16)*8.9*(f.y>.16?.62:1.));float R=.15+.10*r,l=length(d)/R;vec3 o=l<1.?vec3(d/R*l,1.):vec3(0.);
    float w=R*.62*(1.-f.y),m=smoothstep(w,w*.55,abs(x))*step(.16,f.y)*smoothstep(1.,.55,f.y);return l<1.?o:vec3(x/max(w,.01)*.55,0.,m*.8);}`;

export type Cabin = Awaited<ReturnType<typeof loadCabin>>;

export async function loadCabin(url: string, base: string) {
  const T = new THREE.TextureLoader(), cloth = async (n: string) => { const [c, b] = await Promise.all([T.loadAsync(`${base}tex/${n}-c.webp`), T.loadAsync(`${base}tex/${n}-n.webp`)]); c.colorSpace = THREE.SRGBColorSpace; for (const t of [c, b]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; } return { c, b }; };
  const [gltf, hide, wool] = await Promise.all([model(url), cloth('leather'), cloth('wool')]);
  const root = gltf.scene.getObjectByName('UNPACK_CABIN_ROOT')!;
  const grain = brushed(), UV_SPAN = 4;
  const mm = (t: THREE.Texture, metres: number) => { const c = t.clone(); c.repeat.setScalar(UV_SPAN / metres); c.needsUpdate = true; return c; };
  const metal = (color: THREE.ColorRepresentation, rough: number, bump: number, tile = 0.085) => new THREE.MeshPhysicalMaterial({
    color, metalness: 1, roughness: rough, roughnessMap: mm(grain.rough, tile), normalMap: mm(grain.normal, tile), normalScale: new THREE.Vector2(bump * 0.4, bump), anisotropy: 0.62, anisotropyRotation: 0,
  });
  const T1 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const mats: Record<string, THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial> = {
    'Graphite anodized alloy': metal(T1(0.112, 0.116, 0.122), 0.40, 0.30),
    'Satin titanium edge': metal(T1(0.53, 0.52, 0.50), 0.25, 0.06, 0.05),
    'Turned alloy': new THREE.MeshStandardMaterial({ color: '#a9abad', metalness: 1, roughness: 0.24 }),
    'Carbon polymer': new THREE.MeshPhysicalMaterial({ color: '#0b0c0d', roughness: 0.50, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    'Wheel rubber': new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.78 }),
    // the photographs are grey: the colour below is the dye
    'Wool lining': new THREE.MeshPhysicalMaterial({ color: T1(0.150, 0.156, 0.172), map: mm(wool.c, 0.135), normalMap: mm(wool.b, 0.135), normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.94, sheen: 0.6, sheenRoughness: 0.5, sheenColor: T1(0.16, 0.165, 0.18) }),
    'Cognac leather': new THREE.MeshPhysicalMaterial({ color: T1(5.9, 2.30, 0.88), map: mm(hide.c, 0.13), normalMap: mm(hide.b, 0.13), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.46, clearcoat: 0.16, clearcoatRoughness: 0.42 }),
    'Brushed brass': new THREE.MeshPhysicalMaterial({ color: T1(0.80, 0.55, 0.27), metalness: 1, roughness: 0.27 }),
    'Linen thread': new THREE.MeshStandardMaterial({ color: T1(0.62, 0.50, 0.36), roughness: 0.75 }),
  };
  (mats['Satin titanium edge'] as THREE.MeshPhysicalMaterial).anisotropy = 0;          // it turns tight corners, where a brushed direction shows facets
  const rain = { uWet: { value: 0 }, uRun: { value: 0 }, uBack: { value: new THREE.Matrix4() } };
  const wetted = (s: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, rain); s.vertexShader = `uniform mat4 uBack;varying vec3 vO,vON;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nmat4 own=uBack*modelMatrix;vO=(own*vec4(transformed,1.)).xyz;vON=mat3(own)*objectNormal;');
    s.fragmentShader = `${WATER}\n${s.fragmentShader}`.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uWet>.001){vec3 n=normalize(vON),a=abs(n),U,V=vec3(0.,1.,0.);vec2 p;bool top=a.y>.72;if(top){U=vec3(1.,0.,0.);V=vec3(0.,0.,1.);p=vO.xz;}else if(a.x>a.z){U=vec3(0.,0.,1.);p=vO.zy;}else{U=vec3(1.,0.,0.);p=vO.xy;}
        vec3 b=bead(p,115.,.62*uWet),c=bead(p+.031,230.,.50*uWet);if(c.z>b.z)b=c;if(!top){vec3 g=runs(p,uRun);if(g.z>.02)b=mix(b,g,smoothstep(0.,.3,g.z));}
        vec3 q=normalize((viewMatrix*modelMatrixBack*vec4(U*b.x+V*b.y,0.)).xyz+1e-5);float k=min(length(b.xy),1.);normal=normalize(mix(normal,normalize(normal+q*k*.62),b.z));roughnessFactor=mix(roughnessFactor*mix(1.,.72,uWet),.07,b.z);diffuseColor.rgb*=1.-.35*uWet*(1.-b.z);
        float up=smoothstep(.34,.0,length(b.xy-vec2(-.30,.42))),low=max(0.,-b.y)*smoothstep(1.,.55,length(b.xy));totalEmissiveRadiance+=b.z*uWet*(vec3(.95,.97,1.)*up*.62+vec3(.55,.62,.72)*low*.20+vec3(.020,.023,.027));}`).replace('varying vec3 vO,vON;', 'varying vec3 vO,vON;uniform mat4 modelMatrixBack;');
    s.uniforms.modelMatrixBack = own;
  }, own = { value: new THREE.Matrix4() };
  for (const n of ['Graphite anodized alloy', 'Satin titanium edge', 'Carbon polymer']) mats[n].onBeforeCompile = wetted;
  for (const m of Object.values(mats)) m.vertexColors = true;                           // the baked soft shadow
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.material = mats[(m.material as THREE.Material).name] ?? m.material; m.castShadow = m.receiveShadow = true; m.userData.fine = m.material === mats['Linen thread']; });

  const node = (n: string) => root.getObjectByName(n)!;
  const casters = ['WHEEL_BASE_L', 'WHEEL_BASE_R', 'WHEEL_LID_L', 'WHEEL_LID_R'].map((n) => ({ fork: node(`${n}_FORK`), tyre: node(`${n}_TYRE`) }));
  const names = ['LID_HINGE', 'LID_SHELL', 'LID_FRAME', 'LID_LINING', 'BASE_SHELL', 'BASE_FRAME', 'BASE_LINING', 'BASE_ROOMS', 'WHEEL_BASE_L', 'WHEEL_BASE_R', 'WHEEL_LID_L', 'WHEEL_LID_R', 'CARRY_SIDE', 'CARRY_TOP', 'HANDLE_RAILS', 'TELESCOPIC_HANDLE', 'LATCH_TOP', 'LATCH_FOOT'] as const;
  const N = Object.fromEntries(names.map((n) => [n, node(n)])) as Record<(typeof names)[number], THREE.Object3D>;
  const home = Object.fromEntries(names.map((n) => [n, N[n].position.clone()])) as Record<(typeof names)[number], THREE.Vector3>;

  // gas struts between base and lid, solved every frame so they always meet both ends
  const struts = [-1, 1].map((s) => {
    const plain = (k: string) => { const m = mats[k].clone(); m.vertexColors = false; return m; }, g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.0030, 0.0030, 1, 14), plain('Carbon polymer')), b = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 12), plain('Turned alloy'));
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
  const TYRE = 0.0262, PIVOT = new THREE.Vector3(0, -0.318, 0.045), qt = new THREE.Quaternion(), qr = new THREE.Quaternion(), side = new THREE.Vector3(1, 0, 0), pv = new THREE.Vector3(), shift = new THREE.Vector3();
  const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(0, 0, 1), mid = new THREE.Vector3(0, 0, 0.115), a = new THREE.Vector3(), b = new THREE.Vector3();
  const off = (n: (typeof names)[number], x: number, y: number, z: number) => N[n].position.set(home[n].x + x, home[n].y + y, home[n].z + z);

  let collar: { gusset: THREE.Object3D; rail: THREE.Object3D; group: THREE.Group } | null = null; const lowest = new THREE.Vector3();
  function pose(p: Pose) {
    const more = (p.size ?? 0) * STRETCH;
    q.setFromAxisAngle(fwd, -90 * D2R * p.lie).multiply(qy.setFromAxisAngle(up, p.yaw * D2R));
    // leaning back onto two wheels: it turns about their axle, which stays where it was on the ground
    shift.set(0, 0, 0); if (p.tip || p.rock) { shift.copy(pv.copy(PIVOT).applyQuaternion(q)); if (p.rock) q.premultiply(qr.setFromAxisAngle(fwd, p.rock * D2R)); if (p.tip) q.multiply(qt.setFromAxisAngle(side, -p.tip * D2R)); shift.sub(pv.copy(PIVOT).applyQuaternion(q)); }
    tilt.quaternion.copy(q);
    casters.forEach(({ fork, tyre }) => { fork.rotation.y = (p.steer ?? 0) * D2R; tyre.rotation.x = (p.roll ?? 0) / (TYRE * UNIT); });
    stand.position.set(p.x ?? 0, 0, p.z ?? 0);
    // stand on whatever is lowest, so nothing floats or sinks while the case tips over
    let low = Infinity;
    for (const t of touch) { const y = v.set(t.x, t.y, t.z > 0.1 ? t.z + more : t.z).applyQuaternion(q).y - t.w; if (y < low) { low = y; lowest.copy(v); } }
    v.copy(mid).applyQuaternion(q);
    // tip about the base edge: that edge keeps its place on the stone
    const phi = p.lie * 90 * D2R, cx = -2.75 + (-1.15 * Math.cos(phi) + 2.75 * Math.sin(phi));
    tilt.position.set(cx - v.x * UNIT, -low * UNIT, -v.z * UNIT);
    if (p.tip || p.rock) { v.copy(mid).applyQuaternion(q); const m0 = pv.copy(mid).applyQuaternion(qr.setFromAxisAngle(fwd, -90 * D2R * p.lie).multiply(qy)); tilt.position.x = cx - m0.x * UNIT + shift.x * UNIT; tilt.position.z = -m0.z * UNIT + shift.z * UNIT; }

    const e = p.explode, open = p.lid * 105 * D2R;
    N.LID_HINGE.rotation.y = -open;
    off('LID_HINGE', 0, 0, e * 0.115 + more); off('LID_SHELL', 0, 0, e * 0.170); off('LID_FRAME', 0, 0, e * 0.072); off('LID_LINING', 0, 0, e * 0.018);
    off('BASE_LINING', 0, 0, e * 0.045); off('BASE_FRAME', 0, 0, 0); off('BASE_SHELL', 0, 0, -e * 0.105);
    off('HANDLE_RAILS', 0, e * 0.030, -e * 0.045); off('TELESCOPIC_HANDLE', 0, p.handle * 0.30 + e * 0.030, -e * 0.045);
    off('WHEEL_BASE_L', -e * 0.012, -e * 0.085, -e * 0.105); off('WHEEL_BASE_R', e * 0.012, -e * 0.085, -e * 0.105);
    off('WHEEL_LID_L', -e * 0.012, -e * 0.085, e * 0.170); off('WHEEL_LID_R', e * 0.012, -e * 0.085, e * 0.170);
    off('CARRY_SIDE', e * 0.060, 0, -e * 0.02); off('CARRY_TOP', 0, e * 0.060, 0);
    off('LATCH_TOP', e * 0.055, 0, e * 0.06); off('LATCH_FOOT', e * 0.055, 0, e * 0.06);
    if (collar) { collar.group.visible = more > 0.0004; collar.gusset.scale.z = Math.max(more, 1e-4); collar.rail.position.z = 0.115 + more; }
    const l = p.latch * 82 * D2R;
    N.LATCH_TOP.rotation.y = -l; N.LATCH_FOOT.rotation.y = -l;

    const show = e < 0.02, open_ = p.lid > 0.002 || e > 0.002; N.LID_LINING.visible = N.BASE_LINING.visible = open_;          // nobody sees the inside of a shut case
    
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
  const axle = home.LID_HINGE.clone();
  function ground(p: Pose, lift: number) {
    const e = p.explode * 0.6; foot.box.set(stand.position.x + tilt.position.x + v.copy(mid).applyQuaternion(q).x * UNIT, stand.position.z + tilt.position.z + v.z * UNIT, Math.cos(p.yaw * D2R), Math.sin(p.yaw * D2R));
    foot.on.set(Math.max(0, 1 - p.lie * 2.2) * (1 - e) / (1 + lift * 2), Math.max(0, p.lie - 0.72) / 0.28);
    foot.tyres.forEach((t, i) => { const k = touch[i], far = k.z > 0.1 ? 0.170 : -0.105; v.set(k.x, k.y - p.explode * 0.085, k.z + p.explode * far + (k.z > 0.1 ? (p.size ?? 0) * STRETCH : 0)); if (k.z > 0.1 && p.lid > 0) v.sub(axle).applyAxisAngle(up, -p.lid * 105 * D2R).add(axle); v.applyQuaternion(q).multiplyScalar(UNIT).add(tilt.position).add(stand.position); t.set(v.x, v.z, Math.max(0, v.y - 0.262 + lift)); });
  }
  /* the light that leaks out of a case left a finger open */
  const G = { uOn: { value: 0 }, uTime: { value: 0 } }, ember = new THREE.Mesh(new THREE.BoxGeometry(0.312, 0.462, 0.05), new THREE.ShaderMaterial({ uniforms: G, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;uniform float uOn,uTime;void main(){float a=abs(p.y)/.231,k=.5+.5*sin(p.y*17.+uTime*.55)*sin(p.y*7.-uTime*.31+1.);float e=(1.-smoothstep(.55,1.,a))*(.55+.45*k);gl_FragColor=vec4(mix(vec3(.55,.13,.02),mix(vec3(1.,.36,.07),vec3(1.,.55,.18),k),e)*(.35+2.3*e)*uOn,1.);}' }));
  ember.position.set(0, 0, 0.115); ember.visible = false; root.add(ember); const glow = (on: number, time: number) => { ember.visible = on > 0.01; G.uOn.value = on; G.uTime.value = time; };
  /** The pleated ring that lets the case grow. */
  function wear(g: THREE.Object3D, cloth: THREE.Material) {
    const gusset = g.getObjectByName('GUSSET')!, rail = g.getObjectByName('RAIL')!, group = new THREE.Group(); g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.material = mats[(m.material as THREE.Material).name] ?? cloth; m.castShadow = m.receiveShadow = true; });
    gusset.position.z = 0.115; group.add(gusset, rail); group.visible = false; root.add(group); collar = { gusset, rail, group };
  }
  /** Where the case would touch the ground in a pose, in world units. */
  const contact = (p: Pose) => { pose(p); return lowest.clone().multiplyScalar(UNIT).add(tilt.position).add(stand.position); };
  const wet = (on: number, time: number) => { rain.uWet.value = on; if (on > 0) { rain.uRun.value = time; own.value.copy(root.matrixWorld); rain.uBack.value.copy(root.matrixWorld).invert(); } };
  pose(REST);
  return { wear, contact, wet, foot, ground, glow, stand, tilt, root, nodes: N, mats, shell: mats['Graphite anodized alloy'] as THREE.MeshPhysicalMaterial, trim: mats['Satin titanium edge'] as THREE.MeshPhysicalMaterial, pose };
}
