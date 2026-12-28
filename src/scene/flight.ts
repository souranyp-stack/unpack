/* The airplane: three rows, one open bin. One seat, one window and one door are drawn many times. */
import * as THREE from 'three';
import { model } from './model.ts';
import { LIP, SKY } from './proof.ts';
import { UNIT, type Cabin } from './cabin.ts';

const PITCH = 0.79, BIN = 1.10;
export async function createFlight(base: string, cabin: Cabin) {
  const gltf = await model(`${base}models/flight.glb`), root = gltf.scene.getObjectByName('FLIGHT')!, group = new THREE.Group(), own = (n: string) => cabin.mats[n].clone(), on = { value: 0 };
  const leather = own('Cognac leather') as THREE.MeshPhysicalMaterial; leather.color.setRGB(3.3, 1.55, 0.80); leather.roughness = 0.52;
  const strip = new THREE.MeshBasicMaterial({ color: '#000' }), pane = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uOn: on }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);\n#ifdef USE_INSTANCING\np=modelMatrix*instanceMatrix*vec4(position,1.);\n#endif\nw=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    // evening above the clouds, seen past the frame, so it shifts as the camera moves
    fragmentShader: `varying vec3 w;uniform float uOn;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 d=normalize(w-cameraPosition);float e=d.y+.34,a=atan(d.z,-d.x);float c=n(vec2(a*9.,e*26.))*.6+n(vec2(a*23.,e*60.))*.4;vec3 s=mix(vec3(1.55,.78,.36),vec3(.20,.30,.52),smoothstep(-.02,.30,e));s=mix(s,mix(vec3(.50,.27,.27),vec3(1.75,1.02,.66),smoothstep(.25,.75,c)),smoothstep(.09,-.02,e-(c-.45)*.22));gl_FragColor=vec4(s*uOn*1.25,1.);}` });
  const M: Record<string, THREE.Material> = {
    'Cabin panel': new THREE.MeshStandardMaterial({ color: new THREE.Color(0.80, 0.735, 0.655), roughness: 0.50, vertexColors: true }), 'Cabin dark': new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.62, vertexColors: true }),
    'Cognac leather': leather, 'Satin titanium edge': own('Turned alloy'), 'Linen thread': own('Linen thread'), 'Cabin light': strip, Window: pane,
  };
  const tidy = (o: THREE.Object3D, f: (m: THREE.Mesh, mat: THREE.Material) => void) => { const all: THREE.Mesh[] = []; o.updateMatrixWorld(true); o.traverse((c) => { if ((c as THREE.Mesh).isMesh) all.push(c as THREE.Mesh); }); for (const m of all) f(m, M[(m.material as THREE.Material).name] ?? M['Cabin panel']); };
  const shade = (m: THREE.Mesh, mat: THREE.Material) => { m.material = mat; m.castShadow = m.receiveShadow = mat !== strip && mat !== pane; m.userData.fine = mat === M['Linen thread']; };
  const node = (n: string) => root.getObjectByName(n)!, cabinN = node('CABIN'), doorN = node('BIN_DOOR');
  /** Copies of one part, set out in rows. */
  function many(n: string, spots: THREE.Vector3[]) { const o = node(n), inv = o.matrixWorld.clone().invert(), at = new THREE.Matrix4(); o.updateMatrixWorld(true); inv.copy(o.matrixWorld).invert(); tidy(o, (m, mat) => { const own_ = inv.clone().multiply(m.matrixWorld), im = new THREE.InstancedMesh(m.geometry, mat, spots.length); spots.forEach((s, i) => im.setMatrixAt(i, at.makeTranslation(s.x, s.y, s.z).multiply(own_))); shade(im, mat); im.frustumCulled = false; group.add(im); }); }
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), rows: THREE.Vector3[] = []; for (let k = -3; k <= 3; k++) for (const z of [-0.02, -0.51, -1.00]) rows.push(V(k * PITCH + 0.30, 0, z));
  many('BIN_DOOR', [-2, -1, 1, 2].map((k) => V(k * BIN, doorN.position.y, doorN.position.z))); many('SEAT', rows); many('SIDE', Array.from({ length: 13 }, (_, i) => V((i - 6) * 0.528, 0, 0)));
  tidy(cabinN, shade); tidy(doorN, shade); group.add(cabinN, doorN);
  group.scale.setScalar(UNIT); group.rotation.y = Math.PI / 2; group.position.set(LIP, SKY + 0.05, 1.15); group.visible = false; group.updateMatrixWorld(true);
  return { group, set(plane: number, lit: number, door: number) { group.visible = plane > 0.6 && lit > 0.001; if (!group.visible) return; on.value = lit; strip.color.setRGB(2.6 * lit, 2.05 * lit, 1.45 * lit); doorN.rotation.x = -1.72 * door; } };
}
export type Flight = Awaited<ReturnType<typeof createFlight>>;
