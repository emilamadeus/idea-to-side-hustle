// The delivery on the phone (go-live, "Kjør"): when the truck on the TV's map reaches this phone's
// stop, the phone plays it full screen: the truck drives in, unloads this order's sacks at the door,
// LEVERT. The TV is unchanged. Several deliveries (orders at more than one stop) play one after the
// other. A phone with the page in the background gets the banner (index.html) and plays the delivery
// when the page comes to the front.
//   relay → { type: 'notify', deliver: { sekker, adresse, sted, navn } }
// Parcel mode (the talk's handoff, js/recap.js): vedDeliver({ parcel: true, navn, onDone }) brings
// one parcel, Grepene, to a door with your name; onDone opens it.
import gsap from 'gsap';
import { TIPS } from './tips.js';

const NS = 'http://www.w3.org/2000/svg';
const INK = '#1a120c';
const css = document.createElement('style');
css.textContent = `
  .dl { position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column; justify-content: center; gap: 22px;
    padding: 36px 22px calc(30px + env(safe-area-inset-bottom)); color: #fff3e3; font-family: 'Bricolage Grotesque', system-ui, sans-serif;
    background-color: #17100b;
    background-image: linear-gradient(rgba(255,190,120,.07) 2px, transparent 2px), linear-gradient(90deg, rgba(255,190,120,.07) 2px, transparent 2px);
    background-size: 40px 40px; animation: dl-in .35s ease-out both; }
  .dl.out { transition: opacity .45s; opacity: 0; }
  @keyframes dl-in { from { opacity: 0; } }
  .dl small { display: block; font: 700 13px 'Space Mono', monospace; letter-spacing: .24em; text-transform: uppercase; color: #ffd23f; }
  .dl h2 { margin: 10px 0 6px; font-weight: 800; font-size: clamp(30px, 9.5vw, 42px); line-height: 1; letter-spacing: -.03em; overflow-wrap: anywhere; }
  .dl p { margin: 0; font: 700 15px 'Space Mono', monospace; color: #d9c6b0; }
  .dl svg { width: 100%; height: auto; max-height: 52vh; overflow: visible; }
  .dl .tap { text-align: center; font: 700 12px 'Space Mono', monospace; letter-spacing: .2em; text-transform: uppercase; color: #8a7663; }
`;
document.head.append(css);

const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e);
  return e;
};
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sacksText = (n) => `${n} ${n === 1 ? 'sekk' : 'sekker'}`;

// a sack of birch: burlap with a tie at the top and two log ends showing; (x, y) is its top-left
function sack(parent, x, y) {
  const g = el('g', { transform: `translate(${x} ${y})` }, parent);
  el('path', { d: 'M3 10 Q2 4 8 3 L22 3 Q28 4 27 10 L29 32 Q29 36 25 36 L5 36 Q1 36 1 32 Z', fill: '#c89a5b', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g);
  el('path', { d: 'M9 3 L12 -3 L18 -3 L21 3', fill: '#c89a5b', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g);
  el('circle', { cx: 11, cy: 20, r: 4.5, fill: '#e9c98f', stroke: INK, 'stroke-width': 2 }, g);
  el('circle', { cx: 19, cy: 26, r: 4, fill: '#e9c98f', stroke: INK, 'stroke-width': 2 }, g);
  return g;
}

// the scene, 400 × 300: ground at y 250, the house on the right, the truck stops at x 10
const BED = [[22, 162], [56, 162], [90, 162], [39, 126]];       // sacks on the truck's bed (the truck's own units)
const DROP = [[178, 214], [210, 214], [242, 214], [194, 178]];  // where they land by the door
const STOP = 10;
const PARCEL_BED = [44, 156], PARCEL_DROP = [214, 208];

// the parcel of the handoff: a cardboard box with tape and a label; (x, y) is its top-left
function parcel(parent, x, y) {
  const g = el('g', { transform: `translate(${x} ${y})` }, parent);
  el('rect', { x: 0, y: 0, width: 50, height: 42, rx: 3, fill: '#c89a5b', stroke: INK, 'stroke-width': 2.8 }, g);
  el('path', { d: 'M0 12 H50', stroke: INK, 'stroke-width': 2.2 }, g);
  el('rect', { x: 21, y: 0, width: 8, height: 42, fill: '#e9c98f', stroke: INK, 'stroke-width': 2 }, g);
  el('rect', { x: 4, y: 19, width: 15, height: 15, rx: 2, fill: '#fff3e3', stroke: INK, 'stroke-width': 2 }, g);
  el('path', { d: 'M7 24 H16 M7 29 H13', stroke: '#ff5a1f', 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
  return g;
}

function scene(svg, n, navn, isParcel = false) {
  // ground
  el('path', { d: 'M-40 250 H440', stroke: '#6b5a48', 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
  // the house: lit window, yellow door, the name on the door plate
  const house = el('g', {}, svg);
  el('path', { d: 'M268 120 L330 72 L392 120 Z', fill: '#2b1e16', stroke: '#6b5a48', 'stroke-width': 3, 'stroke-linejoin': 'round' }, house);
  el('rect', { x: 276, y: 118, width: 108, height: 132, fill: '#5a3d2b', stroke: INK, 'stroke-width': 3 }, house);
  el('rect', { x: 290, y: 176, width: 36, height: 74, rx: 3, fill: '#ffd23f', stroke: INK, 'stroke-width': 3 }, house);
  el('circle', { cx: 318, cy: 214, r: 3, fill: INK }, house);
  el('rect', { x: 340, y: 140, width: 32, height: 32, rx: 3, fill: '#ffb347', stroke: INK, 'stroke-width': 3 }, house);
  el('path', { d: 'M356 140 V172 M340 156 H372', stroke: INK, 'stroke-width': 2.5 }, house);
  if (navn) {
    el('rect', { x: 284, y: 150, width: 48, height: 16, rx: 2, fill: '#fff3e3', stroke: INK, 'stroke-width': 2 }, house);
    const t = el('text', { x: 308, y: 162, 'text-anchor': 'middle', style: "font: 700 10px 'Space Mono', monospace; fill: #1a120c" }, house);
    t.textContent = navn.length > 7 ? `${navn.slice(0, 6)}…` : navn;
  }
  // the truck, facing right: flatbed with the sacks, orange cab, two wheels
  const truck = el('g', {}, svg);
  el('rect', { x: 10, y: 198, width: 112, height: 16, rx: 2, fill: '#8a5a3a', stroke: INK, 'stroke-width': 3 }, truck);
  const load = el('g', {}, truck);
  const onBed = isParcel ? [parcel(load, PARCEL_BED[0], PARCEL_BED[1])] : BED.slice(0, n).map(([x, y]) => sack(load, x, y));
  el('path', { d: 'M122 214 V160 Q122 152 130 152 L150 152 Q158 152 162 160 L172 184 Q174 190 174 196 V214 Z', fill: '#ff5a1f', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }, truck);
  el('path', { d: 'M134 162 H150 L160 184 H134 Z', fill: '#bfe4ef', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, truck);
  el('rect', { x: 168, y: 200, width: 8, height: 6, rx: 1, fill: '#ffd23f', stroke: INK, 'stroke-width': 2 }, truck);
  const wheels = [[42, 224], [148, 224]].map(([cx, cy]) => {
    const w = el('g', { transform: `translate(${cx} ${cy})` }, truck);
    el('circle', { r: 17, fill: '#2b1e16', stroke: INK, 'stroke-width': 3 }, w);
    el('circle', { r: 6, fill: '#d9c6b0', stroke: INK, 'stroke-width': 2 }, w);
    const spoke = el('path', { d: 'M0 -12 V-7 M0 7 V12', stroke: '#d9c6b0', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, w);
    return spoke;
  });
  // the stamp, up in the sky between the truck and the house
  const stampAt = el('g', { transform: 'translate(130 70) rotate(-8)' }, svg);
  const stamp = el('g', { opacity: 0 }, stampAt);
  el('rect', { x: -78, y: -26, width: 156, height: 52, rx: 6, fill: 'none', stroke: '#ff5a1f', 'stroke-width': 4.5 }, stamp);
  const st = el('text', { x: 0, y: 13, 'text-anchor': 'middle', style: "font: 800 36px 'Bricolage Grotesque', sans-serif; letter-spacing: .06em; fill: #ff5a1f" }, stamp);
  st.textContent = 'LEVERT';
  return { svg, truck, onBed, wheels, stamp };
}

const queue = [];
let shown = null, hideT = 0, current = null;

function play(d) {
  if (shown) { queue.push(d); return; }
  const n = Math.max(1, Math.min(4, Number(d.sekker) || 1));
  const box = document.createElement('div');
  box.className = 'dl';
  box.innerHTML = d.parcel
    ? `<div><small>${esc(d.navn ? `En pakke til ${d.navn}` : 'En pakke til deg')}</small><h2>Grepene</h2><p>${TIPS.length} grep fra foredraget</p></div><svg viewBox="0 0 400 300"></svg><div class="tap">Trykk for å åpne</div>`
    : `<div><small>${esc(d.navn ? `Hei ${d.navn}! Veden er her` : 'Veden er her')}</small><h2>${esc(d.adresse || '')}</h2><p>${esc([d.sted, sacksText(n)].filter(Boolean).join(' · '))}</p></div><svg viewBox="0 0 400 300"></svg><div class="tap">Trykk for å lukke</div>`;
  document.body.append(box);
  shown = box;
  current = d;
  const s = scene(box.querySelector('svg'), n, d.navn || '', !!d.parcel);
  const tl = gsap.timeline();
  box.addEventListener('click', () => close(tl));
  // drive in from the left and brake at the stop, the wheels turning with the distance
  const from = -260, roll = { x: from };
  const place = () => {
    s.truck.setAttribute('transform', `translate(${roll.x - STOP} 0)`);
    s.wheels.forEach((w) => w.setAttribute('transform', `rotate(${(roll.x * 360) / (2 * Math.PI * 17)})`));
  };
  place();
  tl.to(roll, { x: STOP, duration: 1.5, ease: 'power2.out', onUpdate: place });
  // unload: each sack hops off the bed, over the cab, onto its spot by the door (top of the stack last)
  s.onBed.slice().reverse().forEach((g, r) => {
    const k = s.onBed.length - 1 - r;
    const [bx, by] = d.parcel ? PARCEL_BED : BED[k];
    const [dx, dy] = d.parcel ? PARCEL_DROP : DROP[r];
    const p = { t: 0 };
    tl.to(p, {
      t: 1, duration: 0.5, ease: 'none',
      onStart: () => { s.svg.appendChild(g); }, // above the cab while it flies
      onUpdate: () => {
        const t = p.t, e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const x = bx + (dx - bx) * e, y = by + (dy - by) * t - 120 * 4 * t * (1 - t);
        g.setAttribute('transform', `translate(${x} ${y})`);
      },
    }, r ? '>-0.15' : '>0.15');
  });
  // LEVERT, with a buzz
  tl.fromTo(s.stamp, { opacity: 0, scale: 1.6, svgOrigin: '0 0' }, { opacity: 1, scale: 1, duration: 0.28, ease: 'back.out(2)', onStart: () => { try { navigator.vibrate?.([200]); } catch {} } }, '>0.2');
  tl.call(() => { hideT = setTimeout(() => close(tl), d.parcel ? 1600 : 4200); });
}

function close(tl) {
  if (!shown) return;
  clearTimeout(hideT);
  tl?.progress(1).kill();
  const b = shown, d = current;
  shown = null; current = null;
  d?.onDone?.(); // what it opens (Grepene) is already under it as the parcel fades
  b.classList.add('out');
  setTimeout(() => { b.remove(); if (queue.length) play(queue.shift()); }, 450);
}

// a delivery that arrives while the page is in the background plays when it comes to the front
const waiting = [];
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') while (waiting.length) play(waiting.shift());
});
const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  if (m.type !== 'notify' || !m.deliver) return;
  if (document.visibilityState === 'visible') play(m.deliver); else waiting.push(m.deliver);
};
window.vedDeliver = play; // for checks: play a delivery without the relay
