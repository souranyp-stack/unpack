// Encode images to WebP with headless Chrome (no native encoder needed).
// node studio/webp.mjs <out.webp> <in> <size> <quality> [more groups of four...]
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
const a = process.argv.slice(2), jobs = [];
for (let i = 0; i < a.length; i += 4) jobs.push(a.slice(i, i + 4));
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
await Promise.all(jobs.map(async ([out, src, size, q]) => {
  const p = await b.newPage();
  const mime = src.endsWith('png') ? 'png' : 'jpeg';
  const res = await p.evaluate(async ([d, size, q]) => {
    const im = new Image(); im.src = d; await im.decode();
    const k = +size / Math.max(im.width, im.height), c = document.createElement('canvas');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', +q);
  }, [`data:image/${mime};base64,${readFileSync(src).toString('base64')}`, size, q]);
  writeFileSync(out, Buffer.from(res.split(',')[1], 'base64')); await p.close();
}));
await b.close();
