/* The demo bag: add, change, remove, remember. Connect a real shop in `checkout`. */
import { gsap } from 'gsap';
import content from '../content.json';
type Line = { finish: string; qty: number };
const KEY = 'unpack-demo-bag', $ = <T extends Element>(q: string, r: ParentNode = document) => r.querySelector<T>(q)!;
export const MAX = 9;
export const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: content.product.currency, maximumFractionDigits: 0 }).format(n);
const finishes = content.product.finishes;

function read(): Line[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Line[]; return Array.isArray(v) ? v.filter((l) => finishes.some((f) => f.id === l.finish) && l.qty >= 1).map((l) => ({ finish: l.finish, qty: Math.min(MAX, Math.floor(l.qty)) })) : []; } catch { return []; }
}
export function createBag(still: boolean, base: string) {
  let lines = read(), back: HTMLElement | null = null, was = -1;
  const dlg = $<HTMLDialogElement>('[data-bag]'), list = $<HTMLElement>('[data-bag-items]'), count = $<HTMLElement>('[data-bag-count]'), opener = $<HTMLButtonElement>('[data-bag-open]'), note = $<HTMLElement>('[data-checkout-note]'), said = note.textContent!;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private window: the bag lasts for this visit */ } draw(); };
  function draw() {
    const n = lines.reduce((a, l) => a + l.qty, 0); if (n !== was) { count.innerHTML = `<span>${n}</span>`; if (!still && was >= 0) gsap.from(count.firstElementChild, { yPercent: n > was ? 130 : -130, duration: 0.5, ease: 'power3.out' }); was = n; } count.classList.toggle('full', n > 0); opener.setAttribute('aria-label', `Bag, ${n} ${n === 1 ? 'item' : 'items'}`);
    $<HTMLElement>('[data-bag-empty]').hidden = n > 0; $<HTMLElement>('[data-bag-foot]').hidden = n === 0; $('[data-bag-total]').textContent = money(n * content.product.price); note.textContent = said;
    list.replaceChildren(...lines.map((l) => {
      const f = finishes.find((x) => x.id === l.finish)!, li = document.createElement('li'); li.dataset.finish = l.finish;
      li.innerHTML = `<img src="${base}img/stills/bag-${f.id}.webp" alt="" width="184" height="232"><b>${content.product.name}</b><span>${money(l.qty * content.product.price)}</span><span class="muted">${f.label}</span><div class="row"><div class="quantity"><div role="group" aria-label="Quantity, ${f.label}"><button type="button" data-step="-1" aria-label="One fewer ${f.label}" ${l.qty <= 1 ? 'disabled' : ''}>&minus;</button><output>${l.qty}</output><button type="button" data-step="1" aria-label="One more ${f.label}" ${l.qty >= MAX ? 'disabled' : ''}>+</button></div></div><button class="remove" type="button" data-remove aria-label="Remove ${f.label}">Remove</button></div>`; return li;
    }));
  }
  function open(from?: HTMLElement) {
    if (dlg.open) return; back = from ?? (document.activeElement as HTMLElement); dlg.showModal(); document.documentElement.style.overflow = 'hidden'; $<HTMLElement>('#bag-title').focus();
    if (!still) gsap.fromTo(dlg, { xPercent: 100, opacity: 0.4, '--veil': 0 }, { xPercent: 0, opacity: 1, '--veil': 1, duration: 0.32, ease: 'power3.out' });
  }
  function close(focus = true) { const end = () => { dlg.close(); document.documentElement.style.overflow = ''; if (focus) back?.focus(); }; if (still) end(); else gsap.to(dlg, { xPercent: 100, opacity: 0.4, '--veil': 0, duration: 0.26, ease: 'power2.in', onComplete: end }); }
  opener.addEventListener('click', () => open(opener)); $('[data-bag-close]').addEventListener('click', () => close());
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); $('[data-bag-shop]').addEventListener('click', () => close(false));
  list.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button'), id = (b?.closest('li') as HTMLElement | null)?.dataset.finish; if (!b || !id) return; const i = lines.findIndex((l) => l.finish === id);
    if ('remove' in b.dataset) { lines.splice(i, 1); save(); ($('[data-remove]', list) as HTMLElement | null ?? $<HTMLElement>('#bag-title')).focus(); }
    else { const d = Number(b.dataset.step); lines[i].qty = Math.min(MAX, Math.max(1, lines[i].qty + d)); save(); const again = list.querySelector<HTMLButtonElement>(`[data-finish="${id}"] [data-step="${d}"]`)!; (again.disabled ? list.querySelector<HTMLButtonElement>(`[data-finish="${id}"] [data-step="${-d}"]`)! : again).focus(); }
  });
  $('[data-checkout]').addEventListener('click', () => { note.textContent = 'This is a template, so there is no checkout behind this button. Nothing was charged or sent.'; });
  addEventListener('storage', (e) => { if (e.key === KEY) { lines = read(); draw(); } });
  draw();
  return { open, add(finish: string, qty: number) { const l = lines.find((x) => x.finish === finish); if (l) l.qty = Math.min(MAX, l.qty + qty); else lines.push({ finish, qty }); save(); } };
}
