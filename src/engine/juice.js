import gsap from 'gsap';
import * as D from './draw.js';

/*
  Juice: the shared finish for every slide, scene and game. The talk keeps its Arbeidstegning colours
  (warm near-black, orange, yellow, cream, pink pencil); this adds depth, light and payoff on top.

    defs(node)                         shared gradients for an svg (gold, card face, sheen, ball, coin, light, flash)
    goldText(parent, x, y, str, size)  the yellow display lettering for a result: flat yellow, a dark ink rim (GOLD_STYLE(size))
    glow(svg)                          switched off (the stage light behind slides was removed); kept so callers work
    card3d(parent, x, y, w, h, opts)   a lit card: a slab under it, a warm gradient face, a coloured rim, a sheen
    lit(node, color, opts)             a vertical (or 'h') gradient fill for any shape: light top, the colour, dark bottom
    shine(parent, x, y, w, h)          the glossy streak over a lit shape; floor(parent, cx, cy, rx) a soft floor shadow
    marble(parent, cx, cy, r, color)   a glossy ball;  coin(parent, cx, cy, r, label) a gold coin
    burst(tl, parent, x, y, at, opts)  a quiet ring of light; { party: true } adds the flash, confetti, coins and sparks,
                                       kept for the real payoffs only (awards, the finish line, the games, the delivery)
    slam(tl, node, x, y, at, opts)     lands hard, overshoots, shakes `shake`, bursts, swells the particles; returns the hit time
    countUp(tl, el, to, at, opts)      a number that counts up
  Motion rule of thumb: anticipation (a small wind-up), overshoot (back/elastic), settle, then a payoff.
*/
const T = (parent, x, y, str, style, attrs = {}) => D.text(parent, x, y, str, '', { style, ...attrs });
const INK = '#16100b';
export function rand(seed = 7) { let s = seed; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
export const GOLD = '#ffd23f';
let kseq = 0;
export function defs(node) {
  const svg = node.ownerSVGElement || node;
  // a slide that empties its svg on reset deletes the defs too: rebuild them then
  if (svg.__k && svg.__kd?.isConnected) return svg.__k;
  const id = `k${++kseq}`;
  const d = D.el('defs', {}, svg);
  d.innerHTML = `
    <linearGradient id="${id}-gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffe27a"/><stop offset=".62" stop-color="#ffb020"/><stop offset="1" stop-color="#c66a12"/></linearGradient>
    <linearGradient id="${id}-face" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3e2a1c" stop-opacity=".96"/><stop offset=".55" stop-color="#24180f" stop-opacity=".96"/><stop offset="1" stop-color="#170f09" stop-opacity=".97"/></linearGradient>
    <linearGradient id="${id}-sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}-ball" cx=".38" cy=".3" r=".8">
      <stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></radialGradient>
    <radialGradient id="${id}-coin" cx=".35" cy=".3" r=".85">
      <stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffd23f"/><stop offset=".85" stop-color="#f0960f"/><stop offset="1" stop-color="#b85e0c"/></radialGradient>
    <radialGradient id="${id}-stage" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ff7a2f" stop-opacity=".34"/><stop offset=".55" stop-color="#c2410c" stop-opacity=".14"/><stop offset="1" stop-color="#c2410c" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}-pink" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ff6f9c" stop-opacity=".16"/><stop offset="1" stop-color="#ff3ea5" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}-ray" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ffe9b8" stop-opacity=".5"/><stop offset=".6" stop-color="#ffb27a" stop-opacity=".12"/><stop offset="1" stop-color="#ffb27a" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}-flash" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="#fff3c4" stop-opacity=".35"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient>`;
  const k = { gold: `url(#${id}-gold)`, face: `url(#${id}-face)`, sheen: `url(#${id}-sheen)`, ball: `url(#${id}-ball)`, coin: `url(#${id}-coin)`,
    stage: `url(#${id}-stage)`, pink: `url(#${id}-pink)`, ray: `url(#${id}-ray)`, flash: `url(#${id}-flash)` };
  svg.__k = k; svg.__kd = d;
  return k;
}

// gold 3D lettering, like the covers' titles: a dark rim, a stacked drop for depth, a warm glow
// (it was gold 3D lettering with an extrusion and a glow: too much of a game show for the drawing sheet)
export const GOLD_STYLE = (size) => `font: 800 ${size}px var(--font-display); letter-spacing: -.02em; stroke: #16100b; stroke-width: ${Math.max(2, size / 28).toFixed(1)}px; stroke-linejoin: round; paint-order: stroke fill`;
export function goldText(parent, x, y, str, size = 60, attrs = {}) {
  const k = defs(parent);
  return T(parent, x, y, str, `${GOLD_STYLE(size)}; fill: ${GOLD}`, attrs);
}

// The stage light (a warm pool with turning rays behind the slide) is switched off: the talk keeps
// its plain drawing-sheet background. glow() stays so callers keep working; it adds nothing visible.
export function glow(svg) {
  if (svg.__glow) return svg.__glow;
  const g = document.createElement('div');
  g.className = 'kglow';
  g.hidden = true;
  svg.__glow = g;
  return g;
}

// a lit card: a darker slab under it for depth, a purple gradient face, a coloured rim, a sheen on top
export function card3d(parent, x, y, w, h, { color = '#ff5a1f', rx = 28, depth = 10, glow: gl = 0.4, unit = true, face, stroke = 4 } = {}) {
  const k = defs(parent);
  const g = D.g(parent, unit ? { 'data-unit': '' } : {});
  D.el('rect', { x, y: y + depth, width: w, height: h, rx, style: `fill: ${color}; filter: brightness(.38) saturate(1.2)` }, g);
  g.face = D.el('rect', { x, y, width: w, height: h, rx, style: `fill: ${face || k.face}; stroke: ${color}; stroke-width: ${stroke}; filter: drop-shadow(0 0 ${Math.round(22 * gl + 4)}px ${color}${Math.round(gl * 160).toString(16).padStart(2, '0')})` }, g);
  D.el('rect', { x: x + 8, y: y + 6, width: w - 16, height: Math.min(h * 0.42, 120), rx: Math.max(4, rx - 8), style: `fill: ${k.sheen}; pointer-events: none` }, g);
  return g;
}

export function marble(parent, cx, cy, r, color, attrs = {}) {
  const k = defs(parent);
  const g = D.g(parent, attrs);
  D.el('circle', { cx, cy, r, style: `fill: ${color}; stroke: ${INK}; stroke-width: ${r > 20 ? 3.5 : 2.5}` }, g);
  D.el('circle', { cx, cy, r: r - 1.5, style: `fill: ${k.ball}` }, g);
  return g;
}

export function coin(parent, cx, cy, r, label = '', attrs = {}) {
  const k = defs(parent);
  const g = D.g(parent, attrs);
  D.el('circle', { cx, cy: cy + r * 0.14, r, style: 'fill: #8a4a08; stroke: #3a1a00; stroke-width: 2.5' }, g);
  D.el('circle', { cx, cy, r, style: `fill: ${k.coin}; stroke: #7a3a00; stroke-width: 2.5` }, g);
  D.el('circle', { cx, cy, r: r * 0.72, style: 'fill: none; stroke: rgba(122,58,0,.55); stroke-width: 2' }, g);
  if (label) T(g, cx, cy + r * 0.34, label, `font: 900 ${Math.round(r * 0.95)}px var(--font-display); fill: #6a3000`, { 'text-anchor': 'middle' });
  return g;
}

const CONF = ['#ff5a1f', '#ffd23f', '#fff3e3', '#ff6f9c', '#ff9a3d', '#ffe9b8'];
// a moment at (x, y). By default a quiet ring of light that opens and fades; with { party: true } a
// celebration: a flash, the ring, confetti, a few coins and sparks. All of it background art (data-bg),
// so it never counts as a collision. Confetti is for the real payoffs only.
export function burst(tl, parent, x, y, at = 0, { n = 26, spread = 300, colors = CONF, coins = 4, ring = '#ffd23f', up = 1, party = false } = {}) {
  const k = defs(parent);
  const g = D.g(parent, { 'data-bg': '', 'data-fx': '', 'pointer-events': 'none' });
  if (!party) {
    const q = D.el('circle', { cx: x, cy: y, r: 18, opacity: 0, style: `fill: none; stroke: ${ring}; stroke-width: 3` }, g);
    tl.fromTo(q, { opacity: 0.85, attr: { r: 16 } }, { opacity: 0, attr: { r: Math.min(90, 30 + spread * 0.2) }, duration: 0.6, ease: 'power2.out', immediateRender: false }, at);
    return g;
  }
  const flash = D.el('circle', { cx: x, cy: y, r: 120, style: `fill: ${k.flash}`, opacity: 0 }, g);
  tl.fromTo(flash, { opacity: 0, scale: 0.3, svgOrigin: `${x} ${y}` }, { opacity: 1, scale: 1.3, svgOrigin: `${x} ${y}`, duration: 0.14, ease: 'power2.out', immediateRender: false }, at);
  tl.to(flash, { opacity: 0, duration: 0.6, ease: 'power2.in' }, at + 0.14);
  const rg = D.el('circle', { cx: x, cy: y, r: 30, opacity: 0, style: `fill: none; stroke: ${ring}; stroke-width: 6` }, g);
  tl.fromTo(rg, { opacity: 1, attr: { r: 24 } }, { opacity: 0, attr: { r: spread * 0.75 }, duration: 0.8, ease: 'power3.out', immediateRender: false }, at);
  const r = rand(Math.round(x * 7 + y * 3) || 7);
  for (let i = 0; i < n + coins; i++) {
    const isCoin = i >= n;
    let piece;
    if (isCoin) { piece = coin(g, 0, 0, 11); }
    else if (i % 5 === 4) piece = D.el('path', { d: 'M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 L0 10 L-2.6 2.6 L-10 0 L-2.6 -2.6 Z', style: 'fill: #fff8e0' }, g);
    else piece = D.el('rect', { x: -8, y: -4, width: 16, height: 8, rx: 2, style: `fill: ${colors[i % colors.length]}` }, g);
    const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * (up ? 1.7 : 2);
    const v = spread * (0.45 + r() * 0.6);
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v * 0.8;
    const fall = 140 + r() * 160;
    const d = 1.1 + r() * 0.6;
    gsap.set(piece, { x, y, opacity: 0 });
    tl.set(piece, { opacity: 1 }, at);
    tl.to(piece, { x: x + dx * 1.15, rotation: (r() - 0.5) * 720, duration: d, ease: 'power2.out' }, at);
    tl.to(piece, { y: y + dy, duration: d * 0.4, ease: 'power2.out' }, at);
    tl.to(piece, { y: y + dy + fall, duration: d * 0.6, ease: 'power1.in' }, at + d * 0.4);
    tl.to(piece, { opacity: 0, duration: 0.35 }, at + d - 0.35);
  }
  return g;
}

// a stamp, tag or marker lands: it drops in large and hard, the slide's body shakes a little on the
// hit, a burst goes off, the particle field swells
export function slam(tl, node, x, y, at = 0, { from = 2.4, shake = null, burst: b = {}, milestone = 1 } = {}) {
  tl.fromTo(node, { opacity: 0, scale: from, svgOrigin: `${x} ${y}` }, { opacity: 1, scale: 1, svgOrigin: `${x} ${y}`, duration: 0.42, ease: 'power4.in', immediateRender: true }, at);
  const hit = at + 0.42;
  tl.to(node, { scale: 1.06, svgOrigin: `${x} ${y}`, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.out' }, hit);
  if (shake) {
    // relative, and an even number of legs, so the shaken thing ends exactly where it was
    tl.to(shake, { x: '+=4', duration: 0.045, repeat: 5, yoyo: true, ease: 'sine.inOut' }, hit);
  }
  if (b) burst(tl, node.parentNode, x, y, hit, b);
  if (milestone) tl.call(() => D.milestone(milestone), null, hit);
  return hit;
}

export function countUp(tl, el, to, at = 0, { duration = 1, fmt = (n) => String(n), from = 0 } = {}) {
  const o = { v: from };
  el.textContent = fmt(from);
  tl.to(o, { v: to, duration, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(Math.round(o.v)); } }, at);
}


const mix = (hex, to, k) => { const a = parseInt(hex.slice(1), 16), b = to === 'w' ? 0xffffff : 0x16100b;
  const c = (sh) => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k); return `rgb(${c(16)},${c(8)},${c(0)})`; };
let lseq = 0;
export function lit(node, color, { hi = 0.45, lo = 0.4, dir = 'v' } = {}) {
  const svg = node.ownerSVGElement || node, id = `lit${++lseq}`;
  let d = svg.querySelector('defs.lit'); if (!d) d = D.el('defs', { class: 'lit' }, svg);
  const g = D.el('linearGradient', { id, x1: 0, y1: 0, x2: dir === 'v' ? 0 : 1, y2: dir === 'v' ? 1 : 0 }, d);
  D.el('stop', { offset: '0', 'stop-color': mix(color, 'w', hi) }, g);
  D.el('stop', { offset: '.45', 'stop-color': color }, g);
  D.el('stop', { offset: '1', 'stop-color': mix(color, 'k', lo) }, g);
  return `url(#${id})`;
}
export const shine = (parent, x, y, w, h, r = 10) => D.el('rect', { x: x + w * 0.08, y: y + h * 0.06, width: w * 0.84, height: h * 0.28, rx: r, 'data-bg': '', style: 'fill: #fff; opacity: .26; pointer-events: none' }, parent);
export const floor = (parent, cx, cy, rx) => D.el('ellipse', { cx, cy, rx, ry: rx * 0.12, 'data-bg': '', style: 'fill: #000; opacity: .45; filter: blur(6px)' }, parent);
