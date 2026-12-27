/* What time it is on the coast. One number, 0 (golden hour) to 1 (deep night), moves the sun, the moon,
   the colour of the air and the lamps, so an evening can be scrolled, or dragged, both ways. */
import * as THREE from 'three';
import { SUN } from './sky.ts';
import { clamp, lerp, smooth, track } from './tracks.ts';

const RAD = Math.PI / 180, EL = Math.asin(SUN.y), AZ = Math.atan2(SUN.x, -SUN.z);          // azimuth from straight ahead, to the right
const dir = (v: THREE.Vector3, az: number, el: number) => v.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b), DAY = c3(1.0, 0.80, 0.56), LOW = c3(1.0, 0.44, 0.17), MOONLIGHT = c3(0.50, 0.66, 1.0);
const AIR = [c3(1, 1, 1), c3(1.18, 0.86, 1.08), c3(0.125, 0.190, 0.360)], CLOUD = [c3(1, 1, 1), c3(0.72, 0.36, 0.38), c3(0.022, 0.030, 0.052)];
const blend = (o: THREE.Color, [a, b, c]: THREE.Color[], dusk: number, night: number) => o.copy(a).lerp(b, dusk).lerp(c, night);

/** Everything the shaders ask about the time. Shared by reference: changing it here changes it everywhere. */
export const HOUR = {
  uSol: { value: SUN.clone() }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, sunDir: { value: SUN.clone() },          // sunDir: whichever of the two is lighting the ground
  uHour: { value: new THREE.Vector4(0, 0, 0, 1) },                                                                   // dusk, night, moon, and how much sun is left
  uAir: { value: new THREE.Color(1, 1, 1) }, uCloud: { value: new THREE.Color(1, 1, 1) }, uLamp: { value: 0 },
};
/** The lamp that throws the shadows, for the engine. */
export const light = { colour: DAY.clone(), power: 1 };

/** How high the sun stands, in degrees: it hurries at first, lingers on the horizon, then goes. */
const SINK = track([[0, EL / RAD], [0.20, 9.5], [0.34, 4.2], [0.44, 0.2], [0.62, -13], [1, -18]]);
let was = -1;
export function setHour(h: number) {
  if (h === was) return; was = h; const el = SINK(h) * RAD, az = AZ + 0.70 * smooth(0, 0.5, h), sol = dir(HOUR.uSol.value, az, el), deg = el / RAD;
  const sun = smooth(-0.6, 9, deg), dusk = smooth(20, 1.5, deg), night = smooth(-1.5, -13, deg), moon = smooth(0.54, 0.86, h);
  dir(HOUR.uMoon.value, lerp(-0.30, -0.245, h), lerp(4, 13.6, smooth(0.45, 1, h)) * RAD);
  HOUR.sunDir.value.copy(deg > -0.7 ? sol : HOUR.uMoon.value); light.colour.copy(DAY).lerp(LOW, smooth(17, 2, deg)); light.power = sun * lerp(1, 0.92, dusk);
  if (deg <= -0.7) { light.colour.copy(MOONLIGHT); light.power = 0.30 * moon; }
  HOUR.uHour.value.set(dusk, night, moon, sun); blend(HOUR.uAir.value, AIR, dusk, night); blend(HOUR.uCloud.value, CLOUD, dusk, night); HOUR.uLamp.value = smooth(0.36, 0.92, h) * 0.5 + clamp((h - 0.36) / 0.56) * 0.5;
}
/** The time on a clock at the coast, for the words beside the control. */
export const clock = (h: number) => { const m = Math.round((19 * 60 + 10 + h * 215) / 5) * 5; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
