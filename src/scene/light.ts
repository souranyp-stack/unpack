/* Studio light: soft boxes painted into a small room, turned into one reflection map. */
import * as THREE from 'three';

type Panel = { at: [number, number, number]; size: [number, number]; color: string; power: number; fall?: number };
/** Directions as seen from the suitcase: +z is the viewer, +x the right of the picture. */
export const SOFTBOXES: Panel[] = [
  { at: [-5.6, 1.6, -4.8], size: [0.55, 8.0], color: '#ffb469', power: 34, fall: 0.5 },   // the warm strip: draws the rim
  { at: [-7.4, 1.0, 1.4], size: [5.0, 6.0], color: '#eceae6', power: 2.6, fall: 1 },      // broad window the front face looks into
  { at: [7.0, 1.6, 3.2], size: [1.7, 7.5], color: '#d6dfe9', power: 4.6, fall: 1 },       // cool fill for the latch side
  { at: [0.0, 8.0, 1.0], size: [8.0, 1.8], color: '#f3efe8', power: 5.0, fall: 1 },       // overhead bank
  { at: [6.0, 2.4, -5.4], size: [0.45, 6.5], color: '#ffd9ae', power: 12, fall: 0.5 },    // second rim, behind right
  { at: [1.4, 1.2, 7.4], size: [7.0, 3.6], color: '#e6e9ec', power: 1.7, fall: 1 },   // low card in front: a slow gradient on faces turned to the viewer
];
export function studioScene() {
  const s = new THREE.Scene(); s.background = new THREE.Color(0.0065, 0.0070, 0.0078);
  for (const p of SOFTBOXES) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...p.size), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(p.color).multiplyScalar(p.power) }, f: { value: p.fall ?? 1 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float f;void main(){vec2 q=abs(u-.5)*2.;float e=smoothstep(1.,1.-.75*f,q.x)*smoothstep(1.,1.-.45*f,q.y);gl_FragColor=vec4(c*e,1.);}',
    }));
    m.position.set(...p.at); m.lookAt(0, 0.6, 0); s.add(m);
  }
  return s;
}
/** One light baker for the whole page: its three shaders are built once and kept, not built and thrown away for every bake. */
const bakers = new WeakMap<THREE.WebGLRenderer, THREE.PMREMGenerator>();
export function baker(r: THREE.WebGLRenderer) { let g = bakers.get(r); if (!g) bakers.set(r, (g = new THREE.PMREMGenerator(r))); return g; }
export const bakeEnv = (r: THREE.WebGLRenderer, scene: THREE.Scene, blur = 0.012) => baker(r).fromScene(scene, blur, 0.1, 60, { size: 512 }).texture;
