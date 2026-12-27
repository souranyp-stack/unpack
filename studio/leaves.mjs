// The foliage sheet for the coast.  PORT=… node studio/leaves.mjs <folder with the scanned plants>  ->  public/tex/leaf-c.webp (colour), leaf-a.webp (cut-out)
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { open } from './shoot.mjs';
const { b, p, log } = await open(`/studio/leaves.html?dir=${process.argv[2]}`, { w: 1024, h: 1024 }), s = await p.evaluate(() => window.sheet()); await b.close();
mkdirSync('shots', { recursive: true }); ['c', 'a'].forEach((k, i) => { writeFileSync(`shots/leaf-${k}.png`, Buffer.from(s[i].split(',')[1], 'base64')); execFileSync('cwebp', ['-quiet', '-q', k === 'c' ? '84' : '80', `shots/leaf-${k}.png`, '-o', `public/tex/leaf-${k}.webp`]); });
console.log(log.join('\n')); process.exit(0);
