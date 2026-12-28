/* One canvas, one camera, one clock. Reads the page's position, draws the matching frame. */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { createAtlas, type Atlas, type Cover } from './atlas.ts';
import { loadCabin, type Cabin } from './cabin.ts';
import { away as leave, createAway, door, DOOR, LANDS, type Away } from './away.ts';
import { createDust, inside } from './inside.ts';
import { createFlight, type Flight } from './flight.ts';
import { createTests, FALL, LIP, proof, SKY } from './proof.ts';
import { model } from './model.ts';
import { buckled, createPack, landed, LOCKED, pack, type Pack } from './pack.ts';
import { bakeEnv, studioScene } from './light.ts';
import { Mirror } from './mirror.ts';
import { createPost } from './post.ts';
import { ajar, arrive, config, craft, dusk, film, hourAt, MACROS, mix, PARTS, RUN, type Shot } from './shots.ts';
import { createStraps } from './straps.ts';
import { createSlab } from './slab.ts';
import { HOUR, light as lit, setHour } from './hour.ts';
import { SUN } from './sky.ts';
import { clamp, lerp, mech, out3, smooth } from './tracks.ts';
import { loadWorld, SEA, type World } from './world.ts';

export type Where = { film: number; dusk: number; toAtlas: number; atlas: number; toInside: number; inside: number; toCraft: number; craft: number; toCloser: number; closer: number; toProof: number; proof: number; toConfig: number; config: number; toFinale: number; finale: number; away: number };
export const START: Where = { film: 0, dusk: 0, toAtlas: 0, atlas: 0, toInside: 0, inside: 0, toCraft: 0, craft: 0, toCloser: 0, closer: 0, toProof: 0, proof: 0, toConfig: 0, config: 0, toFinale: 0, finale: 0, away: 0 };
export const FINISH: Record<string, { shell: THREE.Color; trim: THREE.Color }> = {
  graphite: { shell: new THREE.Color(0.112, 0.116, 0.122), trim: new THREE.Color(0.50, 0.49, 0.47) },
  titanium: { shell: new THREE.Color(0.66, 0.655, 0.64), trim: new THREE.Color(0.60, 0.595, 0.58) },
  dune: { shell: new THREE.Color(0.58, 0.455, 0.315), trim: new THREE.Color(0.66, 0.56, 0.42) },
};
/** How far the shut case stands open while it waits at the top of the page; 1 while it is being looked at. */
export const AJAR = 0.8;
const PM = new THREE.Vector3(), mark = (n: string) => performance.mark(`up:${n}`);

export async function createEngine(canvas: HTMLCanvasElement, base: string, photos: string[], covers: Cover[], title: string, opt: { lite: boolean; still: boolean }) {
  mark('start'); const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); r.debug.checkShaderErrors = import.meta.env.DEV && location.search.includes('shaders');          // asking for each shader's report makes the page wait for the graphics driver
  r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 1); r.info.autoReset = false;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0.0030, 0.0033, 0.0036); const indoors = bakeEnv(r, studioScene()); scene.environment = indoors;
  mark('studio light'); const camera = new THREE.PerspectiveCamera(24, 1.6, 0.3, 160), sheetCam = new THREE.PerspectiveCamera(30, 1.6, 0.05, 40), post = createPost(r);
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.80, 0.56), 0.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(opt.lite ? 2048 : 4096); sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  const floor = new Mirror(opt.lite ? 256 : 768), cabin = await loadCabin(`${base}models/cabin.glb`, base), _a = mark('suitcase'), slab = await createSlab(base, { tex: floor.target.texture, matrix: floor.matrix }, cabin.foot);
  void _a; mark('stone'); scene.add(cabin.stand, slab.mesh);
  const straps = createStraps(cabin.mats['Cognac leather'], cabin.mats['Brushed brass'], (() => { const m = cabin.mats['Linen thread'].clone(); m.vertexColors = false; return m; })()), dust = createDust(opt.lite ? 140 : 320), tests = createTests(cabin, slab.u, opt.lite), lamp = new THREE.PointLight('#ffc48a', 0, 6, 1.6); cabin.nodes.BASE_LINING.add(straps.group); straps.set([1, 1], 0.062); scene.add(dust.mesh, lamp, tests.group);

  /* what visitors change by hand. Tweens move these; the frame reads them */
  const hand = {
    light: opt.still ? 1 : 0, part: 0, partKey: 'shell', prevPart: 'shell', partMix: 1, macro: 'shell', macroPrev: 'shell', macroMix: 1, lamp: 0, yaw: -36, open: 0,
    gone: 0, grip: 0, rock: 0, fold: 0, spin: 0, tiltX: 0, tiltY: 0, develop: 1, dip: 1, dirty: true,
    peek: opt.still ? AJAR : 0, hour: 0, held: 0, again: 0, play: 0, auto: 0, autoHeld: 0, size: 0, sizeHeld: 0,          // the tests: again and play: a drop replayed by hand; auto, size: what the visitor set, and how much that counts; hour: where the visitor has put the sun; held: how much that counts over the page's own time
  };
  const finish = { shell: FINISH.graphite.shell.clone(), trim: FINISH.graphite.trim.clone() };
  const cast = new THREE.Vector3(0, 1, 0); let since = 9, world: World | null = null, atlas: Atlas | null = null, things: Pack | null = null, land: Away | null = null, plane: Flight | null = null, raining = false, testing: Shot['test'], place = 0, worldIn = 0, ready = false, warming = false, W = 1, H = 1, scale = 1, sig = '', last = '', time = 0, wake = 0;
  const base_ = { dpr: 1, out: 1 };

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
    // the page is always drawn at the screen's own sharpness; only the 3D shot inside it is held to a budget
    const dpr = devicePixelRatio || 1, cap = (n: number) => Math.sqrt(n / (W * H)); base_.out = Math.min(dpr, opt.lite ? 2 : 2.5, cap(opt.lite ? 2.6e6 : 8.4e6)); base_.dpr = Math.min(base_.out, cap(opt.lite ? 1.4e6 : 3.8e6)); apply();
  }
  function apply() { const d = base_.dpr * scale; r.setPixelRatio(base_.out); r.setSize(W, H, false); const v = r.getDrawingBufferSize(new THREE.Vector2()); post.size(v.x, v.y, d >= 1.6 && !opt.lite ? 2 : 4, d / base_.out); hand.dirty = true; }

  const portrait = () => W / H < 0.86;
  function aim(c: THREE.PerspectiveCamera, s: Shot) {
    const a = W / H, tall = portrait(); c.aspect = a;
    const room = tall ? 1 + 2 * (s.tall ?? 0) : 1; c.fov = Math.max(tall ? s.fov * (1 + 0.95 * Math.abs(s.x)) * room : s.fov, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(s.wide * room) / 2) / a)));
    c.position.fromArray(s.eye); c.up.set(0, 1, 0); c.lookAt(s.at[0], s.at[1], s.at[2]);
    const near = s.near ?? lerp(0.3, 0.012, clamp(s.grow.inside + smooth(6, 3, s.eye[2]) * (s.grow.rock > 0.9 ? 1 : 0))); c.near = near; c.far = 170; c.updateProjectionMatrix();
    // slide the whole picture so the subject sits beside the words, without turning the camera
    const x = tall ? s.x * 0.0 : s.x, y = tall ? s.y + Math.abs(s.x) * 0.62 + (s.tall ?? 0) : s.y; c.projectionMatrix.elements[8] -= x; c.projectionMatrix.elements[9] -= y; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
  }

  /** What time it is on the coast: the page's, unless the visitor is holding the sun. */
  const hour = (w: Where) => (w.toInside > 0 ? 0 : lerp(hourAt(w.dusk), hand.hour, hand.held * (w.film >= 1 ? 1 : smooth(0.86, 0.93, w.film))));
  const evening = (w: Where) => { const s = w.dusk > 0 ? dusk(w.dusk, hour(w)) : film(w.film), k = smooth(0.93, 1, w.film) * (1 - smooth(0.58, 0.68, w.dusk)); if (k > 0) { s.at[0] += hand.tiltX * 0.10 * k; s.at[1] -= hand.tiltY * 0.045 * k; s.eye[0] += hand.tiltX * 0.022 * k; } return s; };
  /* the whole page, as one list of shots */
  function shotAt(w: Where): Shot {
    if (w.toInside <= 0) return w.film > 0.2 ? evening(w) : ajar(arrive(film(w.film), w.film, hand.gone, hand.grip, hand.rock), w.film, hand.peek);
    let s: Shot;
    if (w.toCraft <= 0) {                                   // the lights come up on the open case while the map is still in the air
      s = inside(w.inside); s.at[0] += hand.tiltX * 0.16; s.at[1] -= hand.tiltY * 0.10; const k = smooth(0.22, 0.95, w.toInside), t = mech(0.0, 1, w.toInside); s.env *= k; s.sun *= k; s.eye = [lerp(0.30, s.eye[0], t), lerp(3.35, s.eye[1], t), lerp(5.6, s.eye[2], t)]; s.at = [lerp(0.30, s.at[0], t), lerp(3.1, s.at[1], t), s.at[2]]; s.fov = lerp(30, s.fov, t); s.wide = lerp(4, s.wide, t); s.exposure = lerp(1.12, s.exposure, k); s.blur *= smooth(0.6, 1, w.toInside); s.bloom = lerp(0.08, s.bloom, k); return s;
    }
    if (w.away > 0) return leave(w.away, pack(LOCKED), LANDS[place]);
    if (w.toFinale >= 1) return pack(w.finale);
    const c = craft(w.craft), near = smooth(0.30, 0.40, w.craft) * (1 - smooth(0.74, 0.82, w.craft)) * hand.part;
    if (near > 0.001) { const a = PARTS[hand.prevPart], b = PARTS[hand.partKey], t = hand.partMix, k = Math.sin(t * Math.PI) * 0.16 * (hand.prevPart === hand.partKey ? 0 : 1); const to = { ...c, eye: a.eye.map((v, i) => lerp(v, b.eye[i], t) + (c.eye[i] - v) * k) as Shot['eye'], at: a.at.map((v, i) => lerp(v, b.at[i], t)) as Shot['at'], fov: lerp(a.fov, b.fov, t) }; s = mix(c, to, near); s.veil = [0.93 * near, 0, 0]; } else s = c;
    if (w.toCloser > 0) { const a = MACROS[hand.macroPrev], b = MACROS[hand.macro], t = hand.macroMix, m = mix(a, b, t), away = Math.sin(t * Math.PI) * (hand.macro === hand.macroPrev ? 0 : 0.55); m.eye = m.eye.map((v, i) => v + (v - m.at[i]) * away) as Shot['eye']; m.focus *= 1 + away; m.x = -0.32; m.veil = [0, 0.93, 0]; m.turn += hand.lamp; s = mix(s, m, smooth(0.0, 1, w.toCloser)); s.pose.lie = mech(0.10, 0.85, w.toCloser); }
    if (w.toProof > 0) { const g = proof(w.proof, hand), t = smooth(0, 1, w.toProof), l = s.pose; if (t >= 1) s = g; else { s = mix(s, g, t); s.pose.lie = l.lie * (1 - mech(0.12, 0.88, w.toProof)); s.pose.lid = l.lid * (1 - smooth(0, 0.2, w.toProof)); s.pose.latch = l.latch * (1 - smooth(0, 0.3, w.toProof)); } }
    if (w.toConfig > 0) {                                   // the cabin lights go down; when they come up again the case is back on its stone
      const u = w.toConfig, dark = 0.46; if (u < dark) { s.fade = 1 - smooth(0.10, dark - 0.02, u); s.eye[0] += 2.4 * smooth(0, dark, u); }
      else { const k = out3(dark, 1, u); s = config(hand.yaw, hand.open); s.veil = [0, 0.72, 0]; s.fade = smooth(dark + 0.02, 0.86, u); s.eye[2] -= (1 - k) * 3.4; s.eye[1] += (1 - k) * 0.7; s.turn -= (1 - k) * 0.8; }
    }
    const up = smooth(0.08, 0.92, w.toCraft); s.env *= up; s.sun *= up; s.eye[2] += (1 - out3(0, 1, w.toCraft)) * 3.2; s.turn -= (1 - up) * 0.9;          // out of the dark: the lid has just shut over us
    if (w.toFinale > 0) {                                   // the case tips over and opens; its things drift in around it
      const t = w.toFinale, g = pack(w.finale), l = s.pose, lie = mech(0.02, 0.44, t), open = mech(0.54, 0.96, t); s = mix(s, g, smooth(0, 0.86, t)); s.pose = { yaw: lerp(l.yaw, -90, smooth(0.02, 0.40, t)), lie, lid: Math.max(open, l.lid * (1 - smooth(0, 0.25, t))), latch: Math.max(mech(0.46, 0.55, t), l.latch * (1 - smooth(0, 0.25, t))), explode: 0, handle: 0 }; s.close = lie > 0.999;
    }
    return s;
  }

  const AISLE = new THREE.Vector3(12, 13, 9), GOLD = new THREE.Color(1.0, 0.80, 0.56), placeSun = (s: Shot) => {
    const coast = s.grow.rock > 0.02 && !now_.away; sun.color.copy(coast ? lit.colour : GOLD);
    if (now_.away > 0) {                                    // out here one wide light walks along with the case
      const c = sun.shadow.camera, z = s.pose.z ?? 0, R = 21, g = smooth(0.10, 0.36, now_.away); sun.target.position.set(lerp(0, -4, g), 2.5, z - 9 * g); sun.position.copy(sun.target.position).addScaledVector(SUN, 40); sun.target.updateMatrixWorld();
      if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 4; c.far = 80; c.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.045; }
      sun.intensity = land ? land.sun(now_.away, s.sun) : s.sun; return;
    }
    if (s.test && s.test.plane > 0.6) {                       // in the airplane the light falls from the ceiling over the aisle
      const c = sun.shadow.camera, R = 26; sun.target.position.set(LIP - 1.5, SKY - 1.5, 0); sun.position.copy(sun.target.position).add(AISLE); sun.target.updateMatrixWorld(); if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = -20; c.far = 60; c.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; } sun.color.setRGB(1, 0.85, 0.68); sun.intensity = s.sun; return;
    }
    const tight = s.grow.rock > 0.02, near = !!s.near || !!s.close, c = sun.shadow.camera, R = near ? 3.9 : tight ? 2.95 : 8.2, cx = tight || near ? 0 : -2.6, cy = near ? 1.7 : tight ? SEA : 2.5;
    sun.target.position.set(cx, cy, 0); sun.position.copy(sun.target.position).addScaledVector(coast ? HOUR.sunDir.value : SUN, 14); sun.target.updateMatrixWorld();
    if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 4; c.far = 26; c.updateProjectionMatrix(); sun.shadow.bias = near ? -0.0004 : tight ? -0.0004 : -0.0012; sun.shadow.normalBias = near ? 0.006 : tight ? 0.0042 : 0.034; }
    sun.intensity = s.sun * (coast ? lit.power : 1);
  };

  // stitches are thinner than a shadow's grain and than the blur of the wet stone, so neither draws them
  const fine: THREE.Object3D[] = [], sew = (o: THREE.Object3D) => o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && m.userData.fine) { m.castShadow = false; fine.push(m); } });
  sew(cabin.root); const nobody = new THREE.PerspectiveCamera(1, 1, 0.1, 0.2); nobody.position.y = -500; nobody.lookAt(0, -600, 1); nobody.updateMatrixWorld();          // a view of nothing: drawing it refreshes the shadows and only the shadows
  function draw3d(s: Shot, target: THREE.WebGLRenderTarget) {
    const inside = s.grow.inside > 0.5; cabin.stand.visible = slab.mesh.visible = !inside; scene.environmentIntensity = s.env * hand.light; scene.environmentRotation.y = s.turn - (1 - hand.light) * 1.5;
    cabin.pose(s.pose); cabin.ground(s.pose, s.lift); cabin.tilt.position.y += s.lift; cabin.shell.color.copy(finish.shell); cabin.trim.color.copy(finish.trim); sun.intensity = 0; lamp.intensity = s.lamp ?? 0; slab.u.uCut.value = now_.away > 0.257 ? DOOR.z : -99; if (now_.away > 0.257 && s.eye[2] < DOOR.z) slab.mesh.visible = false;  if (s.lampAt) lamp.position.fromArray(s.lampAt); dust.set(s.dust ?? 0, time, H * base_.dpr * scale);
    setHour(hour(now_)); cabin.glow(s.glow ?? 0, time);
    if (world) { world.lamps.size((H * base_.dpr * scale) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));  const k = ready ? smooth(0, 1, worldIn) : warming ? 1 : 0; world.set({ rock: s.grow.rock * k, sea: s.grow.sea * k, town: s.grow.town * k, plants: s.grow.plants * k, inside: s.grow.inside }, time); }
    aim(camera, s); { const t = s.test, up = t && t.plane > 0.6; if (up) slab.mesh.visible = false; plane?.set(t?.plane ?? 0, t?.lit ?? 0, t?.door ?? 1); cabin.root.updateWorldMatrix(true, false); raining = tests.set(t, time, (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / (H * base_.dpr * scale)); } if (land) scene.environment = land.set(now_.away, s.pose.z ?? 0, time, camera); placeSun(s); sun.intensity *= hand.light; scene.updateMatrixWorld(); placeMap(); placeThings(s);
    const g = s.grow, now = [...Object.values(s.pose), s.lift, s.test?.door ?? 0, s.test ? clamp(s.test.drop, -1, 3) : -1, (s.test?.plane ?? 0) > 0.6, (s.test?.lit ?? 0) > 0.001, g.rock * worldIn, g.town, g.plants, g.inside > 0.5].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join(); const low = g.rock > 0.02 && lit.power > 0.004 ? HOUR.sunDir.value : null, turned = low ? cast.angleTo(low) : 0; since++;
    if (now !== sig || turned > 0.06 || (turned > 1e-5 && since > 2)) { sig = now; r.shadowMap.needsUpdate = true; since = 0; if (low) cast.copy(low); }          // while only the sun moves, its shadows follow on every third frame
    if (s.near) slab.u.uGlow.value = clamp(scene.environmentIntensity);          // the mirror rests while we are in the case: its last picture dims with the light
    if (slab.mesh.visible && !s.near && s.fade > 0.01) { const hide: THREE.Object3D[] = [slab.mesh, ...fine]; if (s.pose.lid > 0) hide.push(cabin.nodes.BASE_LINING); if (things?.group.visible) { const f = now_.finale, l = landed(f); things.things.forEach((t, i) => l[i] && hide.push(t.g)); } if (world) hide.push(world.group, world.sea); r.setRenderTarget(null); if (r.shadowMap.needsUpdate) { r.setRenderTarget(target); r.render(scene, nobody); } floor.render(r, scene, camera, 0, hide); slab.u.uGlow.value = 1; }
    if (world && world.sea.visible && s.fade > 0.01) world.reflect(scene, camera, inside ? world.small : [slab.mesh, ...world.small, ...world.trees]);
    r.setRenderTarget(target); r.clear(); r.render(scene, camera);
  }

  /* what goes into the case, and the straps that hold it */
  function placeThings(s: Shot) {
    const w = now_, f = w.finale, on = w.toFinale > 0, [a, b] = on ? buckled(f) : [1, 1], back = on ? 1 - smooth(0.80, 0.99, w.toFinale) : 1, full = on ? smooth(0.05, 0.10, f) : 0, down = w.toAtlas >= 1 ? 0 : mech(0.335, 0.410, w.film), rise = lerp(lerp(0.062, 0.1015, full), 0.004, down);
    // before the coast rises, the dividers fold flat and the straps sink to the floor
    const rooms = cabin.nodes.BASE_ROOMS; if (rooms.scale.z !== 1 - 0.985 * down) { rooms.scale.z = 1 - 0.985 * down; r.shadowMap.needsUpdate = true; } rooms.visible = straps.group.visible = down < 1;
    if (straps.set(on ? [Math.max(a, back), Math.max(b, back)] : [1, 1], rise, 0.115 * full)) r.shadowMap.needsUpdate = true; if (!things) return; things.set(w.toFinale, f, camera, time, on ? s.pose.lid : 0); if (things.group.visible) r.shadowMap.needsUpdate = true;
  }
  /* the folded map: from its wall, through the air, into the middle sleeve of the lid. After that it lives there */
  const SLOT = { x: 0.1948, y: -0.013 }, A4 = new THREE.Matrix4(), B4 = new THREE.Matrix4(), S4 = new THREE.Matrix4(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sa = new THREE.Vector3(), sb = new THREE.Vector3(), X_ = new THREE.Vector3(0, 1, 0), Y_ = new THREE.Vector3(1, 0, 0), Z_ = new THREE.Vector3(0, 0, -1); let now_: Where = START;
  const slot = (o: THREE.Matrix4, up: number, off: number, thick: number) => o.makeBasis(X_, Y_, Z_).scale(sb.set(0.25, 0.25, 0.25 * thick)).setPosition(up, SLOT.y, off).premultiply(cabin.nodes.LID_LINING.matrixWorld);
  function placeMap() {
    if (!atlas) return; const w = now_, m = atlas.twin; atlas.U.uHole.value = 0; if (w.away > 0) return stand(w.away); m.visible = w.toInside > 0; if (!m.visible) return;
    const drop = mech(0.02, 0.115, w.inside), tuck = smooth(0.02, 0.055, w.inside), fly = mech(0.30, 1, w.toInside);
    slot(B4, lerp(0.262, 0.139, drop), lerp(0.018, 0.0520, tuck), lerp(1, 0.20, smooth(0.6, 1, w.toInside))); m.matrix.copy(B4);
    if (fly < 1) {                                          // held in front of the lens exactly where it was on its wall, then let go
      S4.makeScale(1.55, 1.55, 1.55); atlas.mesh.updateMatrix(); A4.copy(camera.matrixWorld).multiply(S4).multiply(sheetCam.matrixWorldInverse); atlas.U.uTo.value.copy(A4).invert(); A4.multiply(atlas.mesh.matrix);
      A4.decompose(pa, qa, sa); B4.decompose(pb, qb, sb); pa.lerp(pb, fly); pa.y += Math.sin(fly * Math.PI) * 0.35; m.matrix.compose(pa, qa.slerp(qb, smooth(0.1, 0.9, fly)), sa.lerp(sb, fly));
    } else { S4.makeScale(1.55, 1.55, 1.55); atlas.U.uTo.value.copy(camera.matrixWorld).multiply(S4).multiply(sheetCam.matrixWorldInverse).invert(); }
    m.matrixWorld.copy(m.matrix); atlas.U.uGain.value = lerp(1, clamp((scene.environmentIntensity * 0.5 + sun.intensity * 0.10)), smooth(0.5, 1, w.toInside));
  }
  /** On the way out the same map stands up behind the case: folded, hidden by it, then open, then a window. */
  function stand(a: number) {
    const m = atlas!.twin, d = door(a); m.visible = d.on && camera.position.z > DOOR.z + 0.05; if (!m.visible) return;
    atlas!.set({ fold: d.fold, rest: 0.05 * (1 - smooth(0.22, 0.29, a)), develop: 1, live: d.open, paper: 1, relief: 0 }); atlas!.U.uHole.value = d.open > 0 ? 1 : 0;
    const k = DOOR.h * lerp(1, 0.80, d.fold), high = atlas!.tall; pb.set(lerp(DOOR.x, -3.85, smooth(0.2, 1, d.fold)), k * high * 0.5 + 0.35 * d.fold, DOOR.z); m.matrix.compose(pb, qb.identity(), sb.setScalar(k)); m.matrixWorld.copy(m.matrix);
    S4.makeScale(12, 12, 12); atlas!.U.uTo.value.copy(camera.matrixWorld).multiply(S4).multiply(sheetCam.matrixWorldInverse).invert(); atlas!.U.uGain.value = lerp(0.55, 0.95, smooth(0.15, 0.27, a));
  }
  function drawAtlas(w: Where, show = true): boolean {
    if (!atlas) return false; const a = W / H, tall = portrait(), t = mech(0.06, 1, w.toAtlas), leave = smooth(0, 0.55, w.toInside), S = atlas.aspect;
    sheetCam.aspect = a; sheetCam.fov = 30; sheetCam.updateProjectionMatrix(); const d = 0.5 / Math.tan(THREE.MathUtils.degToRad(15)); sheetCam.position.set(0, 0, d); sheetCam.updateMatrixWorld();
    const cover = a > S ? a / S : 1, m = atlas.mesh, size = tall ? (a * 0.94) / S : Math.min(0.80, (a * (H <= 480 ? 0.44 : 0.565)) / S), ex = tall ? 0 : a * 0.5 - (S * size) / 2 - a * 0.045, ey = tall ? 0.135 : 0.005;
    const k = lerp(cover, size, t); m.scale.setScalar(k); const lean = Math.sin(t * Math.PI) * 0.10;
    m.position.set(lerp(0, -ex, t), lerp(0, ey, t), 0); m.rotation.set(lerp(0, tall ? -0.10 : -0.085, t) - lean, lerp(0, tall ? 0 : 0.095, t), lerp(0, tall ? 0 : -0.006, t));
    atlas.U.uScreen.value = a; const live = 1 - smooth(tall ? 0.02 : 0.22, tall ? 0.30 : 0.92, w.toAtlas), fold = Math.max(hand.fold, clamp(w.toInside / 0.50)), p = smooth(0.35, 1, fold);
    // a map that has been opened never lies flat again; it also swells once as it lifts off the lens
    const rest = 0.055 * smooth(0.02, 0.35, w.toAtlas) + 0.16 * Math.sin(smooth(0, 1, w.toAtlas) * Math.PI);
    m.position.x *= 1 - leave * 0.55; m.rotation.y += hand.spin * Math.PI * 2 + hand.tiltX * 0.10 * t * (1 - p * 0.4); m.rotation.x += hand.tiltY * 0.07 * t; m.position.z += Math.sin(hand.spin * Math.PI * 2) * 0.02 + Math.sin(p * Math.PI) * 0.05;
    m.scale.multiplyScalar(1 + 0.62 * p * t);          // come closer as it gets smaller
    atlas.set({ fold, rest, develop: hand.develop, live, paper: smooth(0.0, 0.40, w.toAtlas), relief: 0.060 * (1 - hand.develop) * (1 - smooth(0, 0.3, hand.fold)) + 0.010 * t * (1 - fold) }); atlas.light(m.position.x, m.position.y, m.scale.x, smooth(0.35, 0.95, w.toAtlas) * (1 - smooth(0, 0.20, w.toInside))); atlas.U.uTo.value.identity(); atlas.U.uGain.value = 1; m.updateMatrix(); if (!show) return true;
    r.setRenderTarget(post.B); r.clear(); r.render(atlas.scene, sheetCam);
    post.finish(post.B, sheetCam, { focus: 1, blur: 0, fade: hand.dip, bloom: 0.08, exposure: lerp(1.02, 1.12, t), vignette: 0.3 * (1 - t), time, shade: lerp(0.42, 0, smooth(0, 0.3, w.toAtlas)) }); return true;
  }

  /** On tall screens the words stand below the picture: the floor of the frame goes dark for them. */
  const low = (w: Where) => 0.97 * smooth(0.35, 0.85, w.toCraft) * (1 - smooth(0.05, 0.4, w.toFinale)) + 0.985 * smooth(0.80, 0.92, w.away);
  function frame(w: Where, dt: number, force = false) {
    if (world && ready && worldIn < 1) worldIn = Math.min(1, worldIn + dt / 1.1);
    now_ = w; const inAtlas = w.toAtlas > 0 && w.toInside < 0.20 && !!atlas, moving = (w.film > 0.4 && w.toAtlas < 0.95) || (w.toFinale > 0 && w.finale < 0.72) || w.away > 0.28 || worldIn < 1 || (raining && w.toProof > 0 && w.toConfig <= 0) || (w.toInside > 0 && w.toCraft <= 0) || gsap.globalTimeline.getChildren(true, true, false).some((t) => t.isActive() && t.data === 'scene');
    const key = Object.values(w).map((v) => v.toFixed(5)).join(); if (key !== last || moving || hand.dirty || force) wake = 3; else wake--;
    if (wake < 0) return false; last = key; hand.dirty = false; time += Math.min(dt, 0.05); r.info.reset();
    if (atlas && w.toInside >= 0.20 && w.toInside < 1) drawAtlas(w, false); else if (atlas && w.toInside >= 1 && !w.away) atlas.set({ fold: 1, rest: 0, develop: 1, live: 0, paper: 1, relief: 0 });
    atlas?.detach(w.toInside > 0);
    if (inAtlas) { const live = w.toAtlas < 0.95; if (live) draw3d(evening({ ...w, dusk: 1 }), post.A); drawAtlas(w); return true; }
    const s = shotAt(w); testing = s.test; draw3d(s, post.A);
    const d = s.blur > 0 ? s.focus : 10; post.finish(post.A, camera, { focus: d, blur: s.blur * (portrait() ? 0.4 : 1), fade: s.fade * hand.dip, bloom: s.bloom, exposure: s.exposure, vignette: 0.34 * (w.toInside > 0 ? smooth(0.2, 1, w.toInside) : 1), time, shade: portrait() ? s.shade * 0.5 : s.shade, veil: portrait() ? [0, 0, low(w)] : s.veil }); return true;
  }

  /** Shaders are made for where they will be drawn: the off-screen picture, not the page. Otherwise every one is built twice. */
  const ahead = async (s: THREE.Scene = scene, c: THREE.Camera = camera) => { r.setRenderTarget(post.A); const p = r.compileAsync(s, c); r.setRenderTarget(null); await p; };
  async function loadRest(progress: () => void) {
    world = await loadWorld(base, opt.lite, r); mark('coast loaded'); scene.add(world.group, world.sea, world.sky.mesh); 
    // compile every shader while nobody is waiting for it, so the first scroll does not stutter
    world.set({ rock: 1, sea: 1, town: 1, plants: 1, inside: 0.6 }, 0); await ahead(); mark('coast shaders'); progress();
    atlas = await createAtlas(photos, covers, post.A.texture); mark('atlas'); scene.add(atlas.twin); atlas.mesh.updateMatrixWorld(); await ahead(atlas.scene, sheetCam);
    // draw each piece once, a frame apart: the graphics driver does its slow first-time work in small bites instead of one long freeze
    const breathe = () => new Promise<void>((ok) => (opt.still ? ok() : setTimeout(ok, 24))), kids = [...world.group.children]; warming = true;
    for (const p of atlas.pictures) { r.initTexture(p.t); r.initTexture(p.h); r.initTexture(p.c); await breathe(); }
    for (const k of kids) { world.group.clear(); world.group.add(k); for (const at of [0.95, 0.6]) { warming = true; draw3d(film(at), post.A); warming = false; hand.dirty = true; await breathe(); } }
    world.group.clear(); world.group.add(...kids); world.state.whole = false;
    ready = true; worldIn = opt.still ? 1 : 0; hand.dirty = true; sig = ''; mark('warm frames'); progress(); if (!opt.lite) { const sharp = atlas.sharpen(r, breathe).then(() => { hand.dirty = true; mark('4K prints'); }); if (opt.still) await sharp; }
  }
  /** The collar and the airplane: small, and wanted before the shop. */
  async function loadTests(resting: () => boolean) {
    const [c, f] = await Promise.all([model(`${base}models/collar.glb`), createFlight(base, cabin)]); cabin.wear(c.scene, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.050, 0.052, 0.058), roughness: 0.82, sheen: 0.5, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.10, 0.105, 0.12), vertexColors: true, normalMap: (cabin.mats['Wool lining'] as THREE.MeshPhysicalMaterial).normalMap, normalScale: new THREE.Vector2(0.35, 0.35) })); scene.add(f.group); f.group.visible = true; await ahead(); f.group.visible = false; sew(f.group); plane = f; mark('airplane');
    const all = { ...START, film: 1, dusk: 1, toAtlas: 1, atlas: 1, toInside: 1, inside: 1, toCraft: 1, craft: 1, toCloser: 1, closer: 1, toProof: 1 };          // drawn once while the page is at rest, so the first look does not stutter
    for (const t of [0.16, 0.28, 0.66, 0.90]) { while (!opt.still && !resting() && now_.toCloser < 0.3) await new Promise((ok) => setTimeout(ok, 120)); if (now_.toProof > 0) break; const back = now_; now_ = { ...all, proof: t }; draw3d(proof(t, hand), post.A); now_ = back; hand.dirty = true; sig = ''; await new Promise((ok) => setTimeout(ok, opt.still ? 0 : 40)); }
  }
  /** Pick it up and let it go again, at the speed things fall. */
  function drop() { if (hand.play) return; hand.play = 1; hand.again = 0; gsap.to(hand, { again: 1, duration: FALL, ease: 'none', data: 'scene', onComplete() { hand.play = 0; hand.again = 0; hand.dirty = true; } }); }
  /** The things to pack belong to the last chapter, so they arrive after everything else, and are first drawn while the page is at rest, or at the latest when the shop comes up. */
  async function loadPack(resting: () => boolean) {
    const p = await createPack(base, cabin, title), rest = async () => { while (!opt.still && !resting() && now_.toConfig < 0.3) await new Promise((ok) => setTimeout(ok, 150)); }; p.group.visible = true; for (const t of p.things) t.g.visible = true; scene.add(p.group); await ahead(); p.group.visible = false; await rest();
    sew(p.group); things = p; const all = Object.fromEntries(Object.keys(START).map((k) => [k, 1])) as Where; for (const f of [0, 0.62]) { if (now_.toFinale > 0) break; const back = now_; now_ = { ...all, finale: f }; draw3d(pack(f), post.A); now_ = back; hand.dirty = true; sig = ''; await new Promise((ok) => setTimeout(ok, opt.still ? 0 : 60)); await rest(); }
    land = await createAway(base, r, indoors, atlas!.pictures, cabin.foot, sun, opt.lite); scene.add(land.group); await prepare(place, rest);
    gsap.to(p, { born: 1, duration: opt.still ? 0 : 1.2, ease: 'power2.out', data: 'scene' }); mark('things to pack');
  }
  const warm = async (g: THREE.Object3D) => { const l = land!, was = l.group.visible; l.group.visible = g.visible = true; await ahead(); g.visible = false; l.group.visible = was; };
  /** Get a destination ready to be driven into: fetched, compiled, and drawn once while nothing moves. */
  async function prepare(i: number, rest: () => Promise<void> = async () => {}) {
    if (!land) return; const l = land, fresh = !l.ready(i); await l.load(i, warm);
    if (i !== place) return; l.show(i); hand.dirty = true; sig = ''; if (!fresh || now_.away > 0) return; await rest(); if (now_.away > 0 || i !== place) return;
    const all = Object.fromEntries(Object.keys(START).map((k) => [k, 1])) as Where; for (const a of [0.36, 0.7]) { const back = now_; now_ = { ...all, away: a }; draw3d(leave(a, pack(LOCKED), LANDS[i]), post.A); now_ = back; hand.dirty = true; sig = ''; await new Promise((ok) => setTimeout(ok, opt.still ? 0 : 60)); }
  }
  /** The visitor chose: this is where the case will go. */
  function choose(i: number) { if (place === i && land?.ready(i)) return; place = i; if (land?.ready(i)) { land.show(i); hand.dirty = true; sig = ''; } else prepare(i).catch((e) => console.warn('That destination could not load.', e)); }
  /** The first entrance: it rolls in, slows by itself, sways once as it stops, and the handle slides home. Scrolling on hurries it along. */
  function enter() {
    const tl = gsap.timeline({ delay: 0.25, defaults: { data: 'scene' }, onUpdate() { if (now_.film > 0.012) tl.timeScale(4); } });
    Object.assign(hand, { gone: RUN, grip: 1, rock: 0 });
    // rolling friction slows it at a steady rate, so it covers less and less ground each moment, then stops
    return tl.to(hand, { gone: 0, duration: 4.4, ease: 'power1.out' }, 0).to(hand, { rock: 0.30, duration: 0.9, ease: 'sine.inOut' }, 0.1).to(hand, { rock: 0.36, duration: 3.3, ease: 'none' }, 1.0)
      .to(hand, { rock: 0, duration: 1.3, ease: 'elastic.out(1.15, 0.38)' }, 4.34).to(hand, { grip: 0, duration: 0.9, ease: 'power3.inOut' }, 4.55).to(hand, { peek: AJAR, duration: 0.8, ease: 'back.out(2.2)' }, 4.8);
  }
  resize(); await ahead(); mark('first shaders');
  return {
    r, hand, finish, enter, choose, prepare, fetch: async (i: number) => { await land?.load(i, warm); }, get land() { return land; }, get test() { return testing; },  frame, resize, loadRest, loadTests, drop, loadPack, scene, camera, cabin, get world() { return world; }, get atlas() { return atlas; }, get things() { return things; }, shotAt,
    get scale() { return scale; }, setScale(v: number) { scale = clamp(v, opt.lite ? 0.5 : 0.62, 1); apply(); },
    /** Where a named joint is on screen, in CSS pixels. */
    project(n: keyof Cabin['nodes'], o: [number, number, number] = [0, 0, 0]) { cabin.nodes[n].localToWorld(PM.fromArray(o)); PM.project(camera); return { x: (PM.x * 0.5 + 0.5) * W, y: (-PM.y * 0.5 + 0.5) * H }; },
    dispose() { r.dispose(); },
  };
}
export type Engine = Awaited<ReturnType<typeof createEngine>>;
