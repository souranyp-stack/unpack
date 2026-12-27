/* Fetches the 3D models. The build squeezes them (vite.config.ts), so they are small on any host, also one that does not compress. */
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function bytes(url: string): Promise<ArrayBuffer> {
  const r = await fetch(import.meta.env.PROD ? `${url}z` : url); if (!r.ok) throw new Error(`${r.status} for ${url}`); const b = await r.arrayBuffer(), [x, y] = new Uint8Array(b, 0, 2);
  return x === 0x1f && y === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;          // a host may already have unpacked it on the way
}
export const model = async (url: string) => loader.parseAsync(await bytes(url), '');
