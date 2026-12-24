/* A planar reflection of a horizontal surface, rendered small and blurred through mipmaps. */
import * as THREE from 'three';
export class Mirror {
  readonly target: THREE.WebGLRenderTarget; readonly matrix = new THREE.Matrix4(); private cam = new THREE.PerspectiveCamera();
  private plane = new THREE.Plane(); private clip = new THREE.Vector4(); private q = new THREE.Vector4();
  constructor(size: number) { this.target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 }); }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, y: number, hide: THREE.Object3D[]) {
    const c = this.cam, e = camera.matrixWorld.elements;
    // reflect the camera itself in the plane: flip its world matrix in y, then flip its own x to stay right-handed
    c.matrixAutoUpdate = false;
    c.matrixWorld.set(e[0], e[4], e[8], e[12], -e[1], -e[5], -e[9], 2 * y - e[13], e[2], e[6], e[10], e[14], 0, 0, 0, 1);
    c.matrixWorld.multiply(FLIP); c.matrix.copy(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrixWorldAutoUpdate = false;
    c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrix.elements[8] *= -1;
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // move the near plane onto the surface so nothing below it is drawn (Lengyel's oblique clipping)
    this.plane.set(UP, -y + 0.002).applyMatrix4(c.matrixWorldInverse); const p = c.projectionMatrix.elements, k = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), q = this.q;
    q.x = (Math.sign(k.x) + p[8]) / p[0]; q.y = (Math.sign(k.y) + p[9]) / p[5]; q.z = -1; q.w = (1 + p[10]) / p[14]; k.multiplyScalar(2 / k.dot(q)); p[2] = k.x; p[6] = k.y; p[10] = k.z + 1; p[14] = k.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const was = hide.map((o) => o.visible), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate; hide.forEach((o) => (o.visible = false)); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.target); r.clear(); r.render(scene, c); r.setRenderTarget(null); hide.forEach((o, i) => (o.visible = was[i])); r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need;
  }
}
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
