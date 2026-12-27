/* The way through the page, drawn as the case's own zip. It closes behind you as you travel and is shut when the case is packed.
   For the pointer only: the same places are links in the header, so it stays out of the way of keyboards and screen readers. */
type Stop = { hash: string; name: string; at: number };
const PITCH = 5, W = 34;
const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function createZip(go: (hash: string) => void, jump: (p: number) => void) {
  const el = document.createElement('div'); el.className = 'zip'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<ul></ul><canvas></canvas>'; document.body.append(el);
  const list = el.querySelector('ul')!, canvas = el.querySelector('canvas')!, x = canvas.getContext('2d')!; let stops: Stop[] = [], H = 0, now = -1, swing = 0, speed = 0, last = 0, drag = false, here = -1;
  const brass = (o: number, l = 0) => `rgb(${213 + l} ${173 + l} ${120 + l} / ${o})`;
  function draw(p: number) {
    const mid = W / 2, y0 = 10, len = H - 50, ys = y0 + p * len; x.clearRect(0, 0, W, H);
    for (let i = 0, y = y0; y <= y0 + len; i++, y += PITCH) {
      const side = i % 2 ? 1 : -1, open = ease((y - ys - 4) / 46), dx = open * 6.5, shut = y < ys; x.fillStyle = shut ? brass(0.95) : brass(0.62 - open * 0.24); x.beginPath(); x.roundRect(mid + side * dx + (side > 0 ? -2.2 : -4.8), y, 7, 2.6, 1); x.fill();
      if (!shut) { x.fillStyle = 'rgb(242 239 232 / .16)'; x.fillRect(mid + side * (dx + 5.6) - 0.5, y - 1, 1, PITCH); }
    }
    // the slider, and its leather pull that swings with the speed of the scroll
    x.save(); x.translate(mid, ys); const g = x.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, '#8a6a3f'); g.addColorStop(0.35, '#f3d9ae'); g.addColorStop(0.6, '#d5ad78'); g.addColorStop(1, '#7a5c35');
    x.shadowColor = 'rgb(0 0 0 / .6)'; x.shadowBlur = 6; x.shadowOffsetY = 2; x.fillStyle = g; x.beginPath(); x.moveTo(-5, -7); x.lineTo(5, -7); x.quadraticCurveTo(8, 0, 6, 8); x.lineTo(-6, 8); x.quadraticCurveTo(-8, 0, -5, -7); x.fill();
    x.rotate(swing); x.shadowBlur = 4; x.fillStyle = '#a8622f'; x.beginPath(); x.roundRect(-3.6, 4, 7.2, 27, 2.4); x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = 'rgb(242 226 200 / .75)'; x.lineWidth = 0.8; x.setLineDash([2.2, 1.6]); x.strokeRect(-2, 7.5, 4, 20.5); x.setLineDash([]); x.fillStyle = brass(1, 20); x.beginPath(); x.arc(0, 3, 2, 0, 7); x.fill(); x.restore();
  }
  const place = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); jump(Math.min(1, Math.max(0, (e.clientY - r.top - 10) / (H - 50)))); };
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; drag = true; el.classList.add('held'); canvas.setPointerCapture(e.pointerId); place(e); e.preventDefault(); });
  canvas.addEventListener('pointermove', (e) => { if (drag) place(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(n, () => { drag = false; el.classList.remove('held'); });
  list.addEventListener('click', (e) => { const h = (e.target as HTMLElement).closest('li')?.dataset.hash; if (h) go(h); });
  return {
    el,
    measure(next: Stop[]) {
      stops = next; H = Math.round(Math.min(innerHeight * 0.52, 460)); const d = Math.min(3, devicePixelRatio || 1); canvas.width = W * d; canvas.height = H * d; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; x.setTransform(d, 0, 0, d, 0, 0);
      list.innerHTML = stops.map((s) => `<li data-hash="${s.hash}" style="top:${10 + s.at * (H - 50)}px">${s.name}</li>`).join(''); now = here = -1;
    },
    /** p: how far through the story, 0..1. below: the footer is open, which has a zip of its own. */
    set(p: number, dt: number, below = false) {
      if (!H) return; const v = dt > 0 && last >= 0 ? (p - last) / dt : 0; last = p; speed += (Math.max(-0.6, Math.min(0.6, v * 5)) - speed) * Math.min(1, dt * 8); const to = speed, moved = Math.abs(p - now) > 0.0002 || Math.abs(to - swing) > 0.002; swing += (to - swing) * Math.min(1, dt * 9);
      el.classList.toggle('on', p > 0.004); el.classList.toggle('off', below); if (!moved) return; now = p; draw(p); let k = 0; stops.forEach((s, i) => { if (p >= s.at - 0.012) k = i; }); if (k !== here) { here = k; [...list.children].forEach((l, i) => l.classList.toggle('now', i === k)); }
    },
  };
}
