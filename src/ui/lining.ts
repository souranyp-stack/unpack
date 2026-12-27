/* The end of the page. The last picture is zipped shut along its lower edge; scrolling on, or pulling the slider, runs the zip
   from left to right and the picture lifts off the linen lining, where the footer is. One number drives it: how far it is open. */
const PITCH = 7.5, SEAM = 24, START = 40;                    // between teeth; the shut zip above the bottom of the window; where the slider waits
const clamp = (t: number) => Math.min(1, Math.max(0, t)), ease = (t: number) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };

export function createLining(foot: HTMLElement, to: (y: number, smooth: boolean) => void) {
  const inside = foot.querySelector<HTMLElement>('[data-lining]')!, canvas = foot.querySelector<HTMLCanvasElement>('[data-zip]')!, pull = foot.querySelector<HTMLElement>('[data-pull]')!, x = canvas.getContext('2d')!;
  let W = 0, F = 0, H = 0, run = 0, now = -1, up = -1, flat = false, held = false, moved = false, hand = 0;
  const reach = () => Math.max(W * 0.85, 620), slider = (t: number) => START + (W + reach() - START) * t;
  /** How far the upper edge has lifted at a point across the window. */
  const lift = (px: number, sx: number) => (F - SEAM) * ease((sx - px) / reach());
  const drop = (px: number, sx: number) => (SEAM + 26) * ease((sx - px) / (reach() * 0.42));

  function draw(t: number, shown: number) {
    const sx = slider(t), base = H - SEAM + (1 - shown) * (SEAM + 26), top: number[][] = [], low: number[][] = [], step = Math.max(6, W / 150);
    for (let px = -step; px <= W + step * 2; px += step) { top.push([px, base - lift(px, sx)]); low.push([px, base + drop(px, sx)]); }
    const off = H - F, p = (a: number[]) => `${a[0].toFixed(1)}px ${(a[1] - off).toFixed(1)}px`; inside.style.clipPath = t <= 0 ? 'inset(100% 0 0)' : `polygon(${[...top.map(p), ...low.reverse().map(p)].join()})`; low.reverse();
    x.clearRect(0, 0, W, H); if (shown <= 0) return;
    const line = (a: number[][], dy: number) => a.forEach(([px, y], i) => (i ? x.lineTo(px, y + dy) : x.moveTo(px, y + dy)));
    // the cloth the teeth are sewn to: it carries the edge of the picture, and shades the lining
    for (const [edge, side] of [[top, -1], [low, 1]] as const) {
      x.save(); x.shadowColor = `rgb(20 12 4 / ${side < 0 ? 0.55 : 0.3})`; x.shadowBlur = 34 * dpr(); x.shadowOffsetY = side < 0 ? 12 * dpr() : 0; x.fillStyle = '#16171a'; x.beginPath(); line(edge, side * -1); const back = [...edge].reverse(); back.forEach(([px, y]) => x.lineTo(px, y + side * 21)); x.closePath(); x.fill(); x.restore();
      x.lineWidth = 1; x.strokeStyle = 'rgb(242 239 232 / .13)'; x.beginPath(); line(edge, side * 20.5); x.stroke();
      x.strokeStyle = 'rgb(213 173 120 / .8)'; x.lineWidth = 1.4; x.setLineDash([6, 4]); x.beginPath(); line(edge, side * 14.5); x.stroke(); x.setLineDash([]);
    }
    // the teeth, square to the edge they sit on
    for (const [side, at] of [[-1, (px: number) => base - lift(px, sx)], [1, (px: number) => base + drop(px, sx)]] as const) {
      let px = side < 0 ? 0 : PITCH / 2;
      while (px < W + PITCH) {
        const y = at(px), slope = at(px + 1) - y, open = px < sx, a = Math.atan(slope); if (y < H + 12) { x.save(); x.translate(px, y); x.rotate(a); x.fillStyle = open ? '#c99f69' : '#d5ad78'; x.beginPath(); x.roundRect(-1.7, side < 0 ? -7 : -3, 3.4, 10, 1.2); x.fill(); x.fillStyle = 'rgb(255 240 212 / .75)'; x.fillRect(-1.7, side < 0 ? -6 : -2, 1, 8); x.restore(); }
        px += PITCH * Math.cos(a);
      }
    }
    if (sx > W + 60) return;
    x.save(); x.translate(sx, base); x.scale(1.45, 1.45); x.rotate(Math.PI / 2); const g = x.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, '#8a6a3f'); g.addColorStop(0.35, '#f7e0b8'); g.addColorStop(0.6, '#d5ad78'); g.addColorStop(1, '#7a5c35');
    x.shadowColor = 'rgb(0 0 0 / .6)'; x.shadowBlur = 8 * dpr(); x.shadowOffsetY = 3 * dpr(); x.fillStyle = g; x.beginPath(); x.moveTo(-5, -8); x.lineTo(5, -8); x.quadraticCurveTo(8, 0, 7, 9); x.lineTo(-7, 9); x.quadraticCurveTo(-8, 0, -5, -8); x.fill();
    x.rotate(Math.PI); x.fillStyle = '#a8622f'; x.beginPath(); x.roundRect(-4, 3, 8, 36, 2.6); x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = 'rgb(242 226 200 / .8)'; x.lineWidth = 0.8; x.setLineDash([2.4, 1.7]); x.strokeRect(-2.2, 8, 4.4, 28); x.setLineDash([]); x.fillStyle = '#f0d3a2'; x.beginPath(); x.arc(0, 2, 2.3, 0, 7); x.fill(); x.restore();
  }
  const dpr = () => Math.min(3, devicePixelRatio || 1), end = () => document.documentElement.scrollHeight - innerHeight;
  pull.addEventListener('pointerdown', (e) => { if (e.button) return; held = true; moved = false; hand = now; pull.setPointerCapture(e.pointerId); e.preventDefault(); });
  pull.addEventListener('pointermove', (e) => { if (!held) return; const t = clamp((e.clientX - START) / (W + reach() - START)); if (Math.abs(t - hand) > 0.01) moved = true; if (moved) hand = t; if (moved) to(end() - run + t * run, false); });
  pull.addEventListener('pointerup', () => { if (!held) return; held = false; to(moved && hand < 0.08 ? end() - run : end(), true); }); pull.addEventListener('pointercancel', () => { held = false; });
  // a link in here can be reached with Tab while the zip is still shut: open it
  inside.addEventListener('focusin', (e) => { if (!flat && now < 0.98 && (e.target as Element).matches(':focus-visible')) to(end(), true); });
  addEventListener('resize', () => { if (flat) api.measure(); });
  const api = {
    /** How much scrolling the zip takes, below the end of the story. */
    get run() { return flat ? 0 : run; },
    /** How far the picture moves up, so the case keeps its wheels above the shut zip and stays in view above the open one. On a tall screen it stands high enough already. */
    get up() { return flat || up <= 0 || W < innerHeight ? 0 : Math.round((up * 42 + 0.3 * lift(W, slider(now))) * 10) / 10; },
    measure() {
      W = document.documentElement.clientWidth; foot.classList.toggle('live', !flat); F = inside.offsetHeight; run = flat ? 0 : Math.round(F * 1.35); foot.style.height = flat ? '' : `${run}px`; H = F + 60; const d = dpr();
      canvas.width = W * d; canvas.height = H * d; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; x.setTransform(d, 0, 0, d, 0, 0); now = up = -1; if (flat) { draw(1, 1); inside.style.clipPath = ''; }
    },
    /** t: how far open, 0..1. shown: how far the shut zip has come up at the foot of the picture. */
    set(t: number, shown: number) { if (flat || !W || (Math.abs(t - now) < 0.0002 && shown === up)) return; now = t; up = shown; foot.classList.toggle('shown', shown > 0); draw(t, shown); const sx = slider(t); pull.style.transform = `translateX(${sx - 22}px)`; pull.hidden = shown < 1 || sx > W; },
    /** For the page without motion: open, and part of the page like any other. */
    lay() { flat = true; foot.classList.add('shown'); pull.hidden = true; api.measure(); },
  }; return api;
}
