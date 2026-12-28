import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import content from './content.json';
import type { Engine, Where } from './scene/engine.ts';
import { createBag, MAX, money } from './ui/bag.ts';
import { createLining } from './ui/lining.ts';
import { createZip } from './ui/zip.ts';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = <T extends Element = HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)!, $$ = <T extends Element = HTMLElement>(q: string, r: ParentNode = document) => [...r.querySelectorAll<T>(q)];
const BASE = import.meta.env.BASE_URL, root = document.documentElement, query = new URLSearchParams(location.search), clamp = (x: number) => Math.min(1, Math.max(0, x));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || query.has('still'), webgl = (() => { if (query.has('nogl')) return false; try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
let still = reduced || !webgl; const coarse = matchMedia('(pointer: coarse)').matches, lite = query.has('lite') || (coarse && Math.min(screen.width, screen.height) < 900);
const still_ = (n: string) => `${BASE}img/stills/${n}.avif`, photo = (n: string) => `${BASE}img/${n}`;
let engine: Engine | null = null;
const state = { place: 0, part: '', material: 'shell', finish: 'graphite', qty: 1, view: 0 };
const bag = createBag(still, BASE);

/* ---------- buttons close like the case: a flap over a brass plate, lifted by the pointer ---------- */
$$('.button').forEach((b) => b.insertAdjacentHTML('beforeend', `<span class="latch" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="${(b as HTMLElement).dataset.icon ?? (b.matches('a') ? 'M2 8h11M9 4l4 4-4 4' : 'M8 3v10M3 8h10')}"/></svg><i></i></span>`));
if (!coarse) document.addEventListener('pointermove', (e) => { const b = (e.target as Element).closest?.<HTMLElement>('.button,.swatches label'); if (b) { const r = b.getBoundingClientRect(); b.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`); } }, { passive: true });

if (!coarse) $('#top').addEventListener('pointermove', (e) => { const t = $('#top'), r = t.getBoundingClientRect(); t.style.setProperty('--px', `${e.clientX - r.left}px`); t.style.setProperty('--py', `${e.clientY - r.top}px`); }, { passive: true });

/* ---------- copy from content.json ---------- */
const { product, destinations, parts, materials, packing } = content;
$$('[data-notice]').forEach((n) => (n.textContent = product.notice)); $('[data-product-name]').textContent = product.name; $('[data-price]').textContent = money(product.price);
const SIZE = product.size, deep = (v: number) => Math.round(SIZE.depth[0] + (SIZE.depth[1] - SIZE.depth[0]) * v), holds = (v: number) => Math.round(SIZE.litres[0] + (SIZE.litres[1] - SIZE.litres[0]) * v);
$('[data-more]').textContent = String(SIZE.depth[1] - SIZE.depth[0]); $('[data-spec]').textContent = `${SIZE.height} × ${SIZE.width} × ${SIZE.depth[0]} cm with its wheels, ${SIZE.litres[0]} to ${SIZE.litres[1]} litres`;
$('[data-places]').innerHTML = destinations.map((d, i) => `<button type="button" role="tab" id="place-${d.id}" aria-controls="place-panel" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${d.title}</button>`).join('');
$('[data-parts]').innerHTML = parts.map((p) => `<div class="part"><button class="part-name" type="button" aria-expanded="false" aria-controls="part-${p.id}" data-part="${p.id}">${p.title}</button><div class="part-text" id="part-${p.id}"><p>${p.text}</p></div></div>`).join('');
$('[data-materials]').innerHTML = materials.map((m, i) => `<button type="button" role="radio" aria-checked="${i === 0}" tabindex="${i ? -1 : 0}" data-material="${m.id}">${m.title}</button>`).join('');
$('[data-finishes]').innerHTML = product.finishes.map((f, i) => `<label style="--c:${f.hex}"><input type="radio" name="finish" value="${f.id}" ${i ? '' : 'checked'}><i></i><span>${f.label}</span></label>`).join('');

$('[data-list]').innerHTML = packing.list.map((p) => `<li>${p.title}</li>`).join('');

/* ---------- 01 destinations: the sheet folds away and comes back as somewhere else ---------- */
const tabs = $$<HTMLButtonElement>('[data-places] button'), placeText = $('[data-place-text]'), placePoster = $<HTMLImageElement>('[data-poster-destination]'); let folding: gsap.core.Timeline | null = null, shown = 0;
/** The last picture names where the case is going, and lets you change your mind. */
const closing = $<HTMLImageElement>('[data-poster-closing]'), others = $('[data-others]');
others.innerHTML = destinations.map((d, k) => `<li><button type="button" data-other="${k}"><span class="name">${d.title}</span><span class="print"><img src="${photo(d.image.replace('.avif', '-s.avif'))}" alt="" width="1280" height="720" loading="lazy"></span><span class="say"></span></button></li>`).join('');
{ const t = packing.list.map((p, i) => (i ? p.title.toLowerCase() : p.title)); $('[data-carried]').textContent = `${t.slice(0, -1).join(', ')} and ${t.at(-1)}.`; }
function destination(i: number) {
  $('[data-final-place]').textContent = `Next stop, ${destinations[i].stop}.`; [...others.querySelectorAll('button')].forEach((b, k) => { b.setAttribute('aria-current', String(k === i)); b.querySelector('.say')!.textContent = k === i ? 'You are here' : destinations[k].subtitle; });
  if (still) { closing.src = still_(`closing-${destinations[i].id}`); closing.alt = `The Cabin 01 standing with its handle raised: ${destinations[i].alt.toLowerCase()}`; }
}
let leaving = false;
others.addEventListener('click', async (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-other]'); if (!b || leaving) return; const i = Number(b.dataset.other), h = engine?.hand; if (i === state.place) return; if (!engine || !h) return choosePlace(i);
  leaving = true; b.classList.add('going'); try { const ready = engine.fetch(i); await gsap.to(h, { dip: 0, duration: 0.45, ease: 'power2.in', data: 'scene' }); await ready; choosePlace(i); folding?.progress(1); } catch (x) { console.warn('That destination could not load.', x); } gsap.to(h, { dip: 1, duration: 0.9, ease: 'power2.out', data: 'scene' }); leaving = false; b.classList.remove('going');
});
function choosePlace(i: number, focus = false) {
  i = (i + tabs.length) % tabs.length; const d = destinations[i], same = i === state.place; state.place = i; destination(i);
  tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; }); if (focus) tabs[i].focus({ preventScroll: true }); tabs[i].parentElement!.scrollTo({ left: tabs[i].offsetLeft - 20, behavior: still ? 'auto' : 'smooth' });
  $('#place-panel').setAttribute('aria-labelledby', tabs[i].id); placeText.innerHTML = `<strong>${d.subtitle}</strong><p>To pack: ${d.pack[0].toLowerCase()}${d.pack.slice(1)}</p>`; if (still) { placePoster.srcset = `${photo(d.image.replace('.avif', '-s.avif'))} 1280w, ${photo(d.image)} 3840w`; placePoster.sizes = '(max-width: 860px) 100vw, 56vw'; placePoster.src = photo(d.image); placePoster.alt = d.alt; }
  engine?.choose(i); if (same || still) return; gsap.fromTo(placeText.children, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, stagger: 0.075, ease: 'power3.out' });
  if (!engine?.atlas) return; const h = engine.hand, at = engine.atlas; folding?.kill();
  // drain the picture back to its map, fold it up, turn the packet over to a new cover, open it on the new ground, let the picture flood in
  const left = 1 - h.fold; folding = gsap.timeline({ defaults: { data: 'scene' } });
  if (shown === i) { folding.to(h, { spin: Math.round(h.spin), duration: 0.5 * Math.abs(h.spin - Math.round(h.spin)), ease: 'power2.inOut' }).to(h, { fold: 0, duration: 1.0 * h.fold + 0.05, ease: 'sine.inOut' }, 0).to(h, { develop: 1, duration: 0.9, ease: 'power1.inOut' }, '-=0.25'); return; }
  const turned = h.spin > 0.5; if (turned) h.spin -= 1;
  folding.to(h, { develop: 0, duration: 0.42 * h.develop, ease: 'power1.in' }).to(h, { fold: 1, duration: 0.05 + 1.35 * left, ease: 'sine.inOut' }, h.develop > 0.5 ? 0.12 : 0)
    .to(h, { spin: 0.5, duration: 0.40 * (1 - Math.max(0, h.spin) * 2), ease: 'power2.in' }, '-=0.10').add(() => { at.show(i); shown = i; }).to(h, { spin: 1, duration: 0.58, ease: 'power3.out' })
    .add('open', '-=0.16').to(h, { fold: 0, duration: 1.55, ease: 'sine.inOut' }, 'open').to(h, { develop: 1, duration: 1.2, ease: 'power1.inOut' }, 'open+=1.0').add(() => { h.spin = 0; });
}
/** The sheet leans a little toward the pointer, as if held; within the case it turns your head. */
if (!coarse && !still) addEventListener('pointermove', (e) => { if (!engine) return; const w = where(scroll.y); if ((w.toAtlas < 0.6 && (w.film < 0.93 || w.dusk > 0.7)) || w.toCraft > 0) return; gsap.to(engine.hand, { tiltX: (e.clientX / innerWidth - 0.5) * 2, tiltY: (e.clientY / innerHeight - 0.5) * 2, duration: 1.1, ease: 'power3.out', data: 'scene', overwrite: 'auto' }); }, { passive: true });
tabs.forEach((t, i) => t.addEventListener('click', () => choosePlace(i))); $('[data-place-prev]').addEventListener('click', () => choosePlace(state.place - 1)); $('[data-place-next]').addEventListener('click', () => choosePlace(state.place + 1));
const arrows = (e: KeyboardEvent) => ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 })[e.key];
$('[data-places]').addEventListener('keydown', (e) => { const d = arrows(e); if (d) { e.preventDefault(); choosePlace(state.place + d, true); } });

/* ---------- 02 parts ---------- */
const craftSection = $('.craft'), partButtons = $$<HTMLButtonElement>('[data-part]'), leader = $<SVGElement>('[data-leader]');
function choosePart(id: string) {
  const off = state.part === id; state.part = off ? '' : id; partButtons.forEach((b) => { const on = b.dataset.part === state.part; b.setAttribute('aria-expanded', String(on)); $(`#part-${b.dataset.part}`).classList.toggle('open', on); if (on && innerWidth <= 860) b.parentElement!.parentElement!.scrollTo({ left: b.offsetLeft - 20, behavior: still ? 'auto' : 'smooth' }); });
  craftSection.classList.toggle('chosen', !!state.part); if (!engine) return; const h = engine.hand; if (state.part) { const fresh = h.part < 0.02; h.prevPart = fresh ? id : h.partKey; h.partKey = id; h.partMix = fresh ? 1 : 0; gsap.to(h, { partMix: 1, duration: 1.05, ease: 'power2.inOut', data: 'scene', overwrite: 'auto' }); }
  gsap.to(h, { part: state.part ? 1 : 0, duration: 1.05, ease: 'power2.inOut', data: 'scene', overwrite: 'auto' });
  if (state.part) { const s = $('.craft'), top = s.offsetTop, span = s.offsetHeight - innerHeight, y = clamp((scrollY - top) / span); if (y < 0.40 || y > 0.74) scrollTo({ top: top + span * 0.55, behavior: 'smooth' }); }
}
partButtons.forEach((b) => b.addEventListener('click', () => choosePart(b.dataset.part!)));
const POINT: Record<string, [Parameters<Engine['project']>[0], [number, number, number]]> = { shell: ['LID_SHELL', [0.04, 0.10, 0.114]], latches: ['LATCH_TOP', [0.004, 0, -0.02]], wheels: ['WHEEL_LID_L', [0.06, -0.318, 0.07]], handle: ['TELESCOPIC_HANDLE', [-0.05, 0.285, 0.014]], lining: ['BASE_LINING', [-0.12, 0.12, 0.06]] };
function drawLeader(w: Where) {
  const h = engine!.hand, a = innerWidth > 860 && state.part ? clamp((h.part * h.partMix - 0.82) / 0.18) * clamp((w.craft - 0.36) / 0.05) * clamp((0.76 - w.craft) / 0.04) * (w.toCloser > 0 ? 0 : 1) : 0; leader.style.opacity = String(a); if (a < 0.01) return;
  const b = $(`[data-part="${state.part}"]`).getBoundingClientRect(), [n, o] = POINT[state.part], p = engine!.project(n, o), x0 = b.right + 14, y0 = b.top + 30, xm = x0 + 46; leader.querySelector('path')!.setAttribute('d', `M${x0} ${y0}H${xm}L${p.x} ${p.y}`); const c = leader.querySelector('circle')!; c.setAttribute('cx', String(p.x)); c.setAttribute('cy', String(p.y));
}

/* ---------- 03 materials and the moving light ---------- */
const matButtons = $$<HTMLButtonElement>('[data-material]'), matText = $('[data-material-text]'), lamp = $<HTMLInputElement>('[data-light]'), matPoster = $<HTMLImageElement>('[data-poster-material]');
function chooseMaterial(id: string, focus = false, first = false) {
  const m = materials.find((x) => x.id === id)!, was = state.material; state.material = id; matButtons.forEach((b) => { const on = b.dataset.material === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; if (on) { if (focus) b.focus({ preventScroll: true }); if (!first) b.parentElement!.scrollTo({ left: b.offsetLeft - 20, behavior: still ? 'auto' : 'smooth' }); } });
  matText.textContent = m.text; if (still) { matPoster.src = still_(`macro-${id}`); matPoster.alt = `${m.title}, close up`; return; } if (first || was === id) return; gsap.fromTo(matText, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' });
  if (!engine) return; const h = engine.hand; h.macroPrev = h.macroMix > 0.5 ? was : h.macroPrev; h.macro = id; h.macroMix = 0; gsap.to(h, { macroMix: 1, duration: 1.35, ease: 'power2.inOut', data: 'scene', overwrite: 'auto' });
  gsap.timeline({ defaults: { data: 'scene' } }).to(h, { lamp: -0.75, duration: 0.6, ease: 'power2.in' }).to(h, { lamp: 0, duration: 1.3, ease: 'power2.out', onUpdate: () => { lamp.value = String(Math.round(h.lamp * 100)); } });
}
matButtons.forEach((b) => b.addEventListener('click', () => chooseMaterial(b.dataset.material!)));
$('[data-materials]').addEventListener('keydown', (e) => { const d = arrows(e); if (!d) return; e.preventDefault(); const i = materials.findIndex((m) => m.id === state.material); chooseMaterial(materials[(i + d + materials.length) % materials.length].id, true); });
const light = (v: number, t = 0.45) => { lamp.value = String(Math.round(v * 100)); if (engine) gsap.to(engine.hand, { lamp: v, duration: t, ease: 'power2.out', data: 'scene', overwrite: 'auto' }); };
lamp.addEventListener('input', () => light(Number(lamp.value) / 100));
function dragX(el: HTMLElement, move: (dx: number) => void) { let x = 0, on = false; el.addEventListener('pointerdown', (e) => { if (e.button) return; on = true; x = e.clientX; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', (e) => { if (!on) return; move(e.clientX - x); x = e.clientX; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, () => (on = false)); }
dragX($('[data-light-drag]'), (dx) => light(Math.max(-1, Math.min(1, Number(lamp.value) / 100 + (dx / innerWidth) * 2.6)), 0.35));

/* ---------- 04 make it yours ---------- */
const HOME = -36, viewer = $('[data-viewer]'), finPoster = $<HTMLImageElement>('[data-poster-finish]'), inside = $<HTMLButtonElement>('[data-look-inside]'); let yaw = HOME;
const finishPicture = () => { if (!still) return; const f = product.finishes.find((x) => x.id === state.finish)!; finPoster.src = still_(`config-${f.id}-${((state.view % 4) + 4) % 4}`); finPoster.alt = `${product.name} in ${f.label}`; };
$('[data-final-add]').addEventListener('click', () => { bag.add(state.finish, 1); bag.open($('[data-final-add]')); });
const totals = () => { $('[data-qty-value]').textContent = String(state.qty); $('[data-total]').textContent = money(state.qty * product.price); $<HTMLButtonElement>('[data-qty="-1"]').disabled = state.qty <= 1; $<HTMLButtonElement>('[data-qty="1"]').disabled = state.qty >= MAX; };
async function chooseFinish(id: string) {
  state.finish = id; const label = product.finishes.find((f) => f.id === id)!.label; $('[data-finish-name]').textContent = label; $('[data-final-finish]').textContent = `${product.name} in ${label.toLowerCase()}, ${money(product.price)}.`; finishPicture(); if (!engine) return; const { FINISH } = await import('./scene/engine.ts'), f = FINISH[id];
  for (const k of ['shell', 'trim'] as const) gsap.to(engine.finish[k], { r: f[k].r, g: f[k].g, b: f[k].b, duration: 0.6, ease: 'power2.inOut', data: 'scene', overwrite: true });
  if (!inside.matches('[aria-pressed=true]')) gsap.timeline({ defaults: { data: 'scene' } }).to(engine.hand, { yaw: yaw - 13, duration: 0.28, ease: 'power2.out' }).to(engine.hand, { yaw, duration: 0.55, ease: 'power2.inOut' });
}
const turn = (to: number, t = 0.6) => { yaw = to; state.view = Math.round((to - HOME) / 45); finishPicture(); if (engine) gsap.to(engine.hand, { yaw, duration: t, ease: 'power2.out', data: 'scene', overwrite: 'auto' }); };
$$<HTMLInputElement>('[name=finish]').forEach((i) => i.addEventListener('change', () => chooseFinish(i.value)));
$$('[data-turn]').forEach((b) => b.addEventListener('click', () => turn(yaw + (still ? Math.sign(Number(b.dataset.turn)) * 45 : Number(b.dataset.turn)), 0.8))); $('[data-turn-reset]').addEventListener('click', () => { turn(HOME, 0.8); look(false); });
const look = (on: boolean) => { inside.setAttribute('aria-pressed', String(on)); inside.textContent = on ? 'Close it' : 'Look inside'; if (engine) { gsap.to(engine.hand, { open: on ? 1 : 0, duration: 1.15, ease: 'power2.inOut', data: 'scene', overwrite: 'auto' }); if (on) turn(18, 1.15); else turn(HOME, 1.15); } };
inside.addEventListener('click', () => look(inside.getAttribute('aria-pressed') !== 'true')); viewer.addEventListener('keydown', (e) => { const d = { ArrowLeft: -15, ArrowRight: 15 }[e.key]; if (d) { e.preventDefault(); turn(yaw + d, 0.4); } else if (e.key === 'Home') { e.preventDefault(); turn(HOME); } }); dragX(viewer, (dx) => turn(yaw + dx * 0.42, 0.35));
$$('[data-buy] [data-qty]').forEach((b) => b.addEventListener('click', () => { state.qty = Math.min(MAX, Math.max(1, state.qty + Number(b.dataset.qty))); totals(); }));
$('[data-buy]').addEventListener('submit', (e) => { e.preventDefault(); bag.add(state.finish, state.qty); bag.open($('[data-buy] [type=submit]')); });
choosePlace(0); chooseMaterial('shell', false, true); chooseFinish('graphite'); totals();
const first = window as unknown as { early?: EventListener; held?: HTMLFormElement }; if (first.early) removeEventListener('submit', first.early); first.held?.requestSubmit();          // an order pressed while this script was still loading

/* ---------- where we are on the page ---------- */
const NAMES = ['film', 'dusk', 'atlas', 'inside', 'craft', 'closer', 'proof', 'config', 'finale'] as const, stages = NAMES.map((n) => $(`[data-stage=${n}]`)), scroll = { y: 0 }; let spots: { top: number; span: number }[] = [], vh = 1, scrub: gsap.core.Tween | null = null;
const stage3d = $('#stage'), lining = createLining($('footer'), (y, smooth) => scrollTo({ top: y, behavior: smooth ? 'smooth' : 'instant' }));
/** The end of the last chapter. Below it the picture stays and the zip along its foot opens. */
const story = () => { const s = spots[spots.length - 1]; return s.top + s.span; };
const measure = () => { vh = innerHeight; spots = stages.map((s) => ({ top: s.offsetTop, span: Math.max(1, s.offsetHeight - vh) })); $$('[data-at]').forEach((m) => { const s = m.closest('section')!; m.style.top = `${(s.offsetHeight - vh) * Number(m.dataset.at)}px`; }); };
const PACKED = 0.562;                                      // how much of the last chapter is packing; the rest is the way out
function where(y: number): Where {
  const o = {} as Record<(typeof NAMES)[number], { h: number; g: number }>; NAMES.forEach((n, i) => { const s = spots[i]; o[n] = { h: clamp((y - s.top) / s.span), g: clamp((y - s.top + vh) / vh) }; }); const D = spots[1], end = o.finale.h, k = Math.min(end / PACKED, 1) * 0.8598;          // h: how far through a chapter; g: how far it has come up
  return { film: o.film.h, dusk: clamp((y - D.top + vh) / (D.span + vh)), toAtlas: o.atlas.g, atlas: o.atlas.h, toInside: o.inside.g, inside: o.inside.h, toCraft: o.craft.g, craft: o.craft.h, toCloser: o.closer.g, closer: o.closer.h, toProof: o.proof.g, proof: o.proof.h, toConfig: o.config.g, config: o.config.h, toFinale: o.finale.g * 0.42 + clamp(k / 0.15) * 0.58, finale: k < 0.15 ? k * 0.4 : 0.06 + ((k - 0.15) / 0.85) * 0.94, away: clamp((end - PACKED) / (1 - PACKED)) };
}          // the case takes its time to lie down and open
const ease3 = (t: number) => 1 - (1 - t) ** 3;
const ranges = $$('[data-range]').map((el) => ({ el, of: (el.dataset.of ?? 'film') as 'film' | 'dusk' | 'inside' | 'proof', r: el.dataset.range!.split(',').map(Number), lines: $$('.line > span', el), rest: $$('.text-link,.note > p:not(.big,.serif),.tool', el) })), hero = $('[data-hero]'), end = $('[data-range-finale]'), endAt = end.dataset.rangeFinale!.split(',').map(Number), endLines = $$('.line > span', end), endRest = [...end.children].slice(1) as HTMLElement[], skip = $('[data-skip]');
function lines(ls: HTMLElement[], t: number, away: number) { ls.forEach((l, i) => { const k = ease3(clamp(t * 1.35 - i * 0.18)); l.style.transform = `translateY(${(1 - k) * 112 - away * 112}%)`; }); }
/* the packing list: a name is crossed off, in thread, when its things have landed */
const names = $$('[data-list] li'), list = $('[data-list]'); let done = -1;
function tick_(w: Where) {
  const on = clamp((w.toFinale - 0.72) / 0.2) * (1 - clamp((w.finale - 0.70) / 0.05)); list.style.opacity = String(on); list.style.visibility = on > 0 ? 'visible' : 'hidden'; if (!on || !PACK) return;
  const l = PACK.landed(w.finale), n = packing.list.filter((p) => p.items.every((k) => l[PACK!.ITEMS.findIndex((i) => i.key === k)])).length; if (n === done) return; done = n; names.forEach((x, i) => { x.classList.toggle('in', i < n); x.classList.toggle('now', i === n); });
}
let PACK: typeof import('./scene/pack.ts') | null = null;
function words(w: Where) {
  const gone = clamp((w.film - 0.018) / 0.05); hero.style.opacity = String(1 - gone); hero.style.translate = `0 ${-gone * 24}px`; hero.style.visibility = gone >= 1 ? 'hidden' : 'visible'; hero.inert = gone >= 1;
  for (const { el, of, r: [a, b, c, d], lines: ls, rest } of ranges) { const at = of === 'proof' ? w.proof + (w.toProof - 1) * 0.12 : w[of], t = clamp((at - a) / (b - a)), o = clamp((at - c) / (d - c || 1)) + (of === 'film' ? clamp(w.dusk * 12) : of === 'dusk' ? clamp(w.toAtlas * 3.2) : of === 'proof' ? clamp(w.toConfig * 4) : 0), on = t > 0 && o < 1; el.style.visibility = on ? 'visible' : 'hidden'; if (!on) continue; lines(ls, t, ease3(clamp(o))); rest.forEach((x) => { x.style.opacity = String(clamp(t * 2 - 1) * (1 - clamp(o * 2))); }); }
  sundial(w); trials(w); tick_(w); const t = clamp((w.away - endAt[0]) / (endAt[1] - endAt[0])); const y = shot ? scrollY : scroll.y, open = clamp((y - story()) / Math.max(1, lining.run)), left = clamp(open / 0.2); end.style.visibility = t > 0 && left < 1 ? 'visible' : 'hidden'; end.style.opacity = String(1 - left); end.style.translate = `0 ${-left * 40}px`; if (t > 0) { lines(endLines, t, 0); endRest.forEach((x, i) => { const k = ease3(clamp(t * 1.6 - 0.45 - i * 0.12)); x.style.opacity = String(k); x.style.transform = `translateY(${(1 - k) * 18}px)`; }); }
  stand(y); lining.set(open, clamp((w.away - 0.93) / 0.05)); stage3d.style.translate = `0 ${-lining.up}px`;
  const s = clamp((w.film - 0.05) / 0.04) * (1 - clamp((w.film - 0.86) / 0.04)); skip.style.opacity = String(s); skip.style.visibility = s > 0 ? 'visible' : 'hidden';
}
/* ---------- the case at the top opens a little further for whoever comes near it, or near the way in ---------- */
{ const way = $('.hero .button.solid'), near = (on: boolean) => { const h = engine?.hand; if (!h || h.gone > 0.01 || h.grip > 0.01 || (on ? h.peek > 1.09 : h.peek < 0.81)) return; gsap.to(h, { peek: on ? 1.1 : 0.8, duration: on ? 0.55 : 0.9, ease: on ? 'back.out(1.8)' : 'power2.inOut', data: 'scene', overwrite: 'auto' }); }; let on = false;
  const set = (v: boolean) => { if (v !== on) { on = v; near(v); } }; for (const [n, v] of [['pointerenter', true], ['focus', true], ['pointerleave', false], ['blur', false]] as const) way.addEventListener(n, () => set(v));
  if (!coarse && !still) $('.film .hold').addEventListener('pointermove', (e) => { if (!engine || scroll.y > innerHeight * 0.1 || (e.target as Element).closest('.actions')) return; const p = engine.project('LID_SHELL', [0, 0, 0]), k = innerHeight; set(Math.abs(e.clientX - p.x) < k * 0.30 && Math.abs(e.clientY - p.y) < k * 0.42); }, { passive: true }); }

/* ---------- the evening: hold the sun ---------- */
const dial = $('[data-sundial]'), hourInput = $<HTMLInputElement>('[data-hour]'), orb = $('[data-orb]'), clockText = $('[data-clock]'); let TIME: typeof import('./scene/hour.ts') | null = null, HOURS: typeof import('./scene/shots.ts') | null = null, heldAt = 0, dialled = '';
function sundial(w: Where) {
  const on = (innerWidth > 860 ? clamp((w.film - 0.955) / 0.035) : clamp((w.dusk - 0.075) / 0.035)) * (1 - clamp((w.dusk - 0.575) / 0.045)); dial.style.opacity = String(on); dial.style.visibility = on > 0 && TIME ? 'visible' : 'hidden'; if (!on || !engine || !TIME || !HOURS) return; const e = engine.hand;
  if (e.held === 1 && Math.abs(scrollY - heldAt) > 90) { gsap.to(e, { held: 0, duration: 1.1, ease: 'power2.inOut', data: 'scene', overwrite: 'auto' }); }          // scroll on and the evening takes its own course again
  const h = HOURS.hourAt(w.dusk) * (1 - e.held) + e.hour * e.held, key = h.toFixed(3); if (key === dialled) return; dialled = key; if (document.activeElement !== hourInput || e.held < 1) hourInput.value = String(Math.round(h * 100));
  const t = clamp(h / 0.60), night = h > 0.60, u = night ? clamp((h - 0.60) / 0.40) : t, x = night ? 0.12 + 0.55 * u : 0.42 + 0.55 * u, q = 1 - x, bx = q ** 3 * 8 + 3 * q * q * x * 62 + 3 * q * x * x * 178 + x ** 3 * 232, by = q ** 3 * 68 + 3 * q * q * x * -8 + 3 * q * x * x * -8 + x ** 3 * 68;
  orb.style.left = `${(bx / 240) * 100}%`; orb.style.top = `${(by / 76) * 100}%`; orb.classList.toggle('moon', night); const c = TIME.clock(h); clockText.textContent = c; hourInput.setAttribute('aria-valuetext', c);
}
hourInput.addEventListener('input', () => { if (!engine) return; const e = engine.hand, v = Number(hourInput.value) / 100; heldAt = scrollY; if (e.held < 1) { e.hour = HOURS!.hourAt(where(scroll.y).dusk) * (1 - e.held) + e.hour * e.held; gsap.killTweensOf(e, 'held'); e.held = 1; } gsap.to(e, { hour: v, duration: 0.5, ease: 'power2.out', data: 'scene', overwrite: 'auto' }); });

/* ---------- the tests: drop it, open it, stretch it by hand ---------- */
const again = $<HTMLButtonElement>('[data-again]'), auto = $<HTMLButtonElement>('[data-auto]'), sizes = $$<HTMLInputElement>('[data-size]'), says = $$('[data-size-say]'), verdict = $('[data-verdict]'), kept = { auto: 0, size: 0 }; let told = '';
/** Scroll on and the page takes the case back from the visitor. */
const release = (k: 'auto' | 'size') => { const h = engine!.hand, n = `${k}Held` as const; if (h[n] === 1 && Math.abs(scrollY - kept[k]) > 90) gsap.to(h, { [n]: 0, duration: 1.1, ease: 'power2.inOut', data: 'scene', overwrite: 'auto' }); };
const take = (k: 'auto' | 'size', now: number) => { const h = engine!.hand, n = `${k}Held` as const; kept[k] = scrollY; if (h[n] < 1) { gsap.killTweensOf(h, n); h[k] = now; h[n] = 1; } };
function trials(w: Where) {
  if (!engine || w.toProof <= 0 || w.toConfig >= 1) return; release('auto'); release('size'); const t = engine.test; if (!t) return; const open = t.open > 0.5, v = Math.round(t.size * 100), key = `${open}${v}${w.proof > 0.8}${engine.hand.play}`; if (key === told) return; told = key;
  auto.setAttribute('aria-pressed', String(open)); auto.firstChild!.textContent = open ? 'Close it' : 'Open it'; again.setAttribute('aria-disabled', String(engine.hand.play > 0));
  const s = `${deep(v / 100)} cm deep, ${holds(v / 100)} litres`; says.forEach((o) => (o.textContent = s)); sizes.forEach((i) => { if (document.activeElement !== i || engine!.hand.sizeHeld < 1) i.value = String(v); i.setAttribute('aria-valuetext', s); }); const says_ = v < 12 ? 'Fits above your seat.' : 'Too deep for the bin. Push it slim, or check it in.'; if (w.proof > 0.8 && verdict.textContent !== says_) verdict.textContent = says_;
}
again.addEventListener('click', () => engine?.drop());
auto.addEventListener('click', () => { const t = engine?.test; if (!t) return; const to = t.open > 0.5 ? 0 : 1; take('auto', t.open); gsap.to(engine!.hand, { auto: to, duration: 1.9, ease: 'power2.inOut', data: 'scene', overwrite: 'auto' }); });
sizes.forEach((i) => i.addEventListener('input', () => { const t = engine?.test; if (!t) return; const v = Number(i.value) / 100; take('size', t.size); gsap.to(engine!.hand, { size: v, duration: 0.6, ease: 'power2.out', data: 'scene', overwrite: 'auto' }); }));

/* ---------- panels: each set of words arrives once its scene has, and is gone before the next one starts ---------- */
type Panel = { hold: HTMLElement; stage: number; lines: Element[]; items: Element[]; on: boolean; tl?: gsap.core.Timeline }; let panels: Panel[] = []; const shot = query.has('shot');
function setPanels() {
  panels = stages.map((s, k) => ({ s, k })).filter(({ s }) => $('.panel', s)).map(({ s, k }) => { const hold = $('.hold', s), h = $('h2', hold), split = SplitText.create(h, { type: 'lines', mask: 'lines', linesClass: 'split' }); const items = [...$('.panel', hold).children].filter((x) => x !== h).flatMap((x) => (x.matches('.places,.materials,.parts') ? [...x.children] : [x])); return { hold, stage: k, lines: split.lines, items: [...items, ...$$('.viewer-tools > *', hold)], on: false }; });
  for (const p of panels) { gsap.set(p.lines, { yPercent: 112 }); gsap.set(p.items, { opacity: 0, y: 26 }); } root.classList.add('set');
}
function show(p: Panel, on: boolean, down: boolean) {
  p.on = on; p.hold.classList.toggle('on', on); p.tl?.kill(); const t = shot ? 0 : 1, way = down ? 1 : -1;
  if (on) p.tl = gsap.timeline().fromTo(p.lines, { yPercent: 112 * way }, { yPercent: 0, duration: 1.05 * t, stagger: 0.08 * t, ease: 'power4.out' }).fromTo(p.items, { opacity: 0, y: 26 * way }, { opacity: 1, y: 0, duration: 0.85 * t, stagger: 0.045 * t, ease: 'power3.out' }, 0.12 * t);
  else p.tl = gsap.timeline().to(p.items, { opacity: 0, y: -16 * way, duration: 0.32 * t, stagger: { amount: 0.08 * t, from: down ? 'start' : 'end' }, ease: 'power2.in' }).to(p.lines, { yPercent: -112 * way, duration: 0.42 * t, stagger: 0.04 * t, ease: 'power2.in' }, 0);
}
let lastY = 0;
function stand(y: number) {
  const down = y >= lastY; lastY = y; const g = spots.map((s) => clamp((y - s.top + vh) / vh));
  for (const p of panels) { const on = g[p.stage] > 0.70 && (g[p.stage + 1] ?? 0) < 0.20; if (on !== p.on) show(p, on, down); }
}
/** Tabbing to something whose scene is not on stage takes you there. */
document.addEventListener('focusin', (e) => { if (still || !engine) return; const hold = (e.target as Element).closest?.('.hold'), p = panels.find((x) => x.hold === hold); if (p && !p.on) { scrollTo({ top: spots[p.stage].top, behavior: 'instant' }); settle(); } });

const navs = $$('[data-nav]'); let current = '';
function mark(w: Where) { const n = w.toFinale > 0.3 ? 'packing' : w.toConfig > 0.5 ? 'collection' : w.toProof > 0.5 ? 'tests' : w.toCraft > 0.5 ? 'craft' : w.toInside > 0.5 ? 'inside' : w.film > 0.03 ? 'experience' : ''; if (n === current) return; current = n; navs.forEach((a) => (a.dataset.nav === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); }

/* ---------- anchors: far jumps dim the lights instead of racing through every scene ---------- */
/** Put the scene exactly where the page is, without the smoothing in between. */
const settle = () => { ScrollTrigger.update(); scrub?.scrollTrigger?.getTween()?.progress(1); scroll.y = scrollY; };
function go(hash: string, push = true) {
  const el = document.getElementById(hash.slice(1)); if (!el) return false; const top = Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY)), far = Math.abs(top - scrollY) > innerHeight * 1.2, head = el.querySelector<HTMLElement>('h2,h1');
  if (push) try { history.pushState(null, '', hash); } catch { /* inside an editor's preview frame the address cannot change */ } const land = () => head?.tabIndex === -1 && head.focus({ preventScroll: true });
  if (still || !engine) { scrollTo({ top, behavior: 'auto' }); land(); return true; } if (!far) { scrollTo({ top, behavior: 'smooth' }); land(); return true; }
  const from = scrollY, h = engine.hand; gsap.timeline({ defaults: { data: 'scene' } }).to(h, { dip: 0, duration: 0.28, ease: 'power2.in' }).to('main,footer', { opacity: 0, duration: 0.24, ease: 'power2.in' }, 0).add(() => { const travel = push || Math.abs(scrollY - from) < 4; if (travel) scrollTo({ top, behavior: 'instant' }); settle(); if (travel) land(); })          // after Back, the browser or the visitor may have moved on already
    .to({}, { duration: 0.08 }).to(h, { dip: 1, duration: 0.6, ease: 'power2.out' }).to('main,footer', { opacity: 1, duration: 0.5, ease: 'power2.out', clearProps: 'opacity' }, '<'); return true;
}
document.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (a && !e.metaKey && !e.ctrlKey && go(a.hash)) e.preventDefault(); }); // the browser puts the page back by itself on Back and Forward: follow it, and only travel when it did not
addEventListener('popstate', () => { const before = scrollY; requestAnimationFrame(() => { const el = document.getElementById(location.hash.slice(1) || 'arrival'); if (el && Math.abs(scrollY - before) < 4 && Math.abs(el.getBoundingClientRect().top) > 4 && location.hash) go(location.hash, false); else settle(); }); });

/* ---------- the zip down the right edge ---------- */
const zip = still ? null : createZip((h) => go(h), (p) => { root.style.scrollBehavior = 'auto'; scrollTo({ top: p * story(), behavior: 'instant' }); });
const CHAPTERS: [string, string][] = [['#arrival', 'Arrival'], ['#destinations', 'Destinations'], ['#inside', 'Inside'], ['#craft', 'Craft'], ['#materials', 'Materials'], ['#tests', 'Tests'], ['#collection', 'Cabin 01'], ['#packing', 'Packing']];
const measureZip = () => { const max = Math.max(1, story()); zip?.measure(CHAPTERS.map(([hash, name]) => ({ hash, name, at: Math.min(1, $(hash).offsetTop / max) }))); };

let freeze = (_on: boolean) => {};                          // for taking pictures of the page
async function boot() {
  if (still) return pictures();
  gsap.set('.hero h1 .line > span', { yPercent: 112 }); gsap.set('.film [data-rise]', { y: 18, opacity: 0 }); gsap.timeline({ delay: 0.05 }).to('.hero h1 .line > span', { yPercent: 0, duration: 1.05, stagger: 0.075, ease: 'power3.out' }).to('.film [data-rise]', { y: 0, opacity: 1, duration: 0.85, stagger: 0.075, ease: 'power3.out' }, 0.3);
  lining.measure(); measure(); let tries = 0; ScrollTrigger.addEventListener('refreshInit', () => lining.measure()); document.fonts.ready.then(() => { if (!still) { lining.measure(); ScrollTrigger.refresh(); setPanels(); stand(scroll.y); } });
  scrub = gsap.to(scroll, { y: () => ScrollTrigger.maxScroll(window), ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: coarse ? 0.25 : 0.7, invalidateOnRefresh: true } });
  // the picture follows the window at once; the scroll positions follow when ScrollTrigger refreshes a moment later
  let wide = 0, high = 0; new ResizeObserver(([e]) => { const { width, height } = e.contentRect; if (width === wide && height === high) return; wide = width; high = height; if (!engine) return; engine.resize(); engine.frame(where(shot ? scrollY : scroll.y), 0, true); }).observe($('#stage'));
  measureZip(); ScrollTrigger.addEventListener('refresh', () => { measure(); measureZip(); engine?.resize(); });
  words(where(scrollY));
  try { const { createEngine } = await import('./scene/engine.ts'); PACK = await import('./scene/pack.ts'); TIME = await import('./scene/hour.ts'); HOURS = await import('./scene/shots.ts'); engine = await createEngine($<HTMLCanvasElement>('#stage'), BASE, destinations.map((d) => photo(d.image)), destinations.map((d, i) => ({ title: d.title, line: d.subtitle, no: `0${i + 1}`, place: d.map })), packing.title, { lite, still: query.has('shot') }); } catch (e) { console.warn('3D could not start, showing pictures instead.', e); return pictures(); }
  $('#stage').addEventListener('webglcontextlost', (e) => { e.preventDefault(); gsap.ticker.remove(tick); pictures(); });
  if (shot) { await engine.loadRest(() => {}); await engine.loadTests(() => true); await engine.loadPack(() => true); await expose(); document.title = 'ready'; return; }
  let slow = 0, quick = 0, seen = 0;
  const tick = (_t: number, ms: number) => {
    const w = where(scroll.y); words(w); mark(w); zip?.set(Math.min(1, scroll.y / story()), Math.min(0.05, ms / 1000), scroll.y > story() + 8); craftSection.style.setProperty('--near', (engine!.hand.part * clamp((w.craft - 0.30) / 0.1) * (1 - clamp((w.craft - 0.74) / 0.08))).toFixed(3)); const drew = engine!.frame(w, ms / 1000); drawLeader(w); if (!drew || document.hidden || seen++ < 60 || ms > 200) return;
    if (ms > 21) { slow++; quick = 0; } else if (ms < 17.5) { quick++; slow = Math.max(0, slow - 0.5); } if (slow > 22 && engine!.scale > 0.63) { engine!.setScale(engine!.scale * 0.86); slow = 0; tries++; } else if (quick > 420 && engine!.scale < 1 && tries < 4) { engine!.setScale(engine!.scale * 1.12); quick = 0; }
  };
  gsap.ticker.lagSmoothing(0); gsap.ticker.add(tick); freeze = (on) => (on ? gsap.ticker.remove(tick) : gsap.ticker.add(tick)); gsap.to(engine.hand, { light: 1, duration: 2.2, ease: 'power2.inOut', data: 'scene' }); if (scrollY < 40 && !(location.hash && location.hash !== '#arrival')) engine.enter(); else engine.hand.peek = 0.8;
  try { await engine.loadRest(() => {}); } catch (e) { console.warn('The coast could not load, showing pictures instead.', e); gsap.ticker.remove(tick); return pictures(); }
  let still_at = 0, last_at = -1; const resting = () => { if (scrollY !== last_at) { last_at = scrollY; still_at = performance.now(); } return performance.now() - still_at > 450; }; engine.loadTests(resting).catch((e) => console.warn('The tests could not load.', e)).then(() => engine!.loadPack(resting)).then(() => root.classList.add('packed')).catch((e) => console.warn('The things to pack could not load.', e));
  expose(); if (location.hash && location.hash !== '#arrival') go(location.hash, false); document.title === 'UNPACK: The Cabin 01' && root.classList.add('ready');
}
/** The same page as pictures. Used for reduced motion, for browsers without WebGL, and if 3D fails. */
function pictures() {
  still = true; root.classList.add('still'); zip?.el.remove(); engine = null; ScrollTrigger.getAll().forEach((s) => s.kill()); for (const p of panels) { p.tl?.kill(); p.hold.classList.remove('on'); gsap.set([...p.lines, ...p.items], { clearProps: 'all' }); } lining.lay(); stage3d.style.translate = ''; gsap.set('.hero h1 .line > span, .film [data-rise]', { clearProps: 'all' }); hero.removeAttribute('style'); hero.inert = false; $$('.end, .end *').forEach((x) => x.removeAttribute('style'));
  $$<HTMLImageElement>('[data-poster]').forEach((i, k) => { if (k) i.loading = 'lazy'; i.src = still_(i.dataset.poster!); }); [placePoster, matPoster, finPoster].forEach((i) => (i.loading = 'lazy')); choosePlace(state.place); chooseMaterial(state.material, false, true); finishPicture(); root.classList.add('ready');
}
async function expose() { if (query.has('debug') || query.has('shot')) Object.assign(window, { __up: { FINISH: (await import('./scene/engine.ts')).FINISH, freeze: (on: boolean) => freeze(on), engine, where, scroll, measure, words, go, state } }); }
boot();
