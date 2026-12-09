import gsap from 'gsap';
import { el, g as group, p as path, text, inkFor } from './draw.js';

/*
  Shared props for illustrated slides (svg units, 1600×900 frame).
  Everything is a group marked data-unit so the layout audit treats it as one piece.
  The finish: lit gradients (light top, the colour, dark bottom), a sheen on top, soft shadows as
  CSS drop-shadows (they never grow a unit's box, so the audit sees the same shapes as before),
  and pops with a little anticipation and overshoot.
*/

/*
  Paint: the shared lit gradients (paper, warm brown, phone glass, window chrome, glossy yellow,
  a sheen). One <defs class="paint"> per drawing, re-made when a slide's reset emptied the svg, so
  a url() never points at nothing.
    const k = paint(svg); el('rect', { style: `fill: ${k.paper}` })
    k.lit('#ff5a1f')   a lit version of any hex colour (var(--accent) and friends are mapped)
*/
const HEX = { 'var(--accent)': '#ff5a1f', 'var(--accent-2)': '#ffd23f', 'var(--note)': '#ff6f9c', 'var(--fg)': '#fff3e3', 'var(--muted)': '#c9ad92' };
export const hexOf = (c) => HEX[c] || (/^#[0-9a-f]{6}$/i.test(c) ? c : null);
const mixHex = (hex, to, k) => {
  const a = parseInt(hex.slice(1), 16), b = to === 'w' ? 0xfff6e8 : 0x0d0805;
  const c = (sh) => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};
let pseq = 0;
const GRADS = {
  paper: ['v', [[0, '#fffaf2'], [0.5, '#f3e9da'], [1, '#e0cfb6']]],
  brown: ['v', [[0, '#56422f'], [0.45, '#3d2f23'], [1, '#2b2018']]],
  card: ['v', [[0, '#3c2919'], [0.5, '#2a1c12'], [1, '#1d130c']]],
  phone: ['v', [[0, '#35281c'], [0.1, '#1a120c'], [1, '#0b0705']]],
  screen: ['v', [[0, '#2a1f16'], [0.35, '#1d150f'], [1, '#160f0a']]],
  win: ['v', [[0, '#271e17'], [0.4, '#1b1511'], [1, '#15100c']]],
  bar: ['v', [[0, '#3d2e22'], [1, '#221912']]],
  yellow: ['v', [[0, '#fff1a8'], [0.45, '#ffd23f'], [1, '#e29a12']]],
  pink: ['v', [[0, '#ffc6d8'], [0.45, '#ff6f9c'], [1, '#c43d68']]],
  track: ['v', [[0, '#040201'], [1, '#1f160f']]],
  tool: ['v', [[0, '#2b2119'], [1, '#1c1510']]],
  agent: ['v', [[0, '#29332c'], [1, '#191e1a']]],
  ask: ['v', [[0, '#3d3316'], [1, '#221c0c']]],
  user: ['v', [[0, '#4c3b2d'], [1, '#32261c']]],
  hi: ['h', [[0, '#3a2a1d'], [1, '#2a1f17']]],
  sheen: ['v', [[0, 'rgba(255,255,255,.36)'], [1, 'rgba(255,255,255,0)']]],
  sheenSoft: ['v', [[0, 'rgba(255,236,214,.13)'], [1, 'rgba(255,236,214,0)']]],
  glass: ['d', [[0, 'rgba(255,240,220,0)'], [0.4, 'rgba(255,240,220,0)'], [0.5, 'rgba(255,240,220,.06)'], [0.6, 'rgba(255,240,220,0)'], [1, 'rgba(255,240,220,0)']]],
  band: ['v', [[0, 'rgba(255,200,140,0)'], [0.5, 'rgba(255,214,160,.24)'], [1, 'rgba(255,200,140,0)']]],
};
const RADS = {
  ball: [0.36, 0.3, 0.75, [[0, 'rgba(255,255,255,.72)'], [0.28, 'rgba(255,255,255,0)'], [0.78, 'rgba(0,0,0,.08)'], [1, 'rgba(0,0,0,.42)']]],
  hot: [0.5, 0.5, 0.5, [[0, 'rgba(255,250,225,.95)'], [0.35, 'rgba(255,220,150,.5)'], [1, 'rgba(255,200,120,0)']]],
  // the characters' rounded shading: lit from the top left, falling into a warm shadow at the rim
  round: [0.36, 0.28, 0.8, [[0, 'rgba(255,244,226,.3)'], [0.32, 'rgba(255,244,226,0)'], [0.62, 'rgba(24,10,2,0)'], [1, 'rgba(24,10,2,.34)']]],
  body: [0.38, 0.12, 1, [[0, 'rgba(255,236,212,.22)'], [0.4, 'rgba(255,236,212,0)'], [0.7, 'rgba(14,6,0,.12)'], [1, 'rgba(14,6,0,.42)']]],
};
export function paint(node) {
  const svg = node.ownerSVGElement || node;
  const have = svg.__paint;
  if (have && have.defs.parentNode === svg) return have;
  const id = `pt${++pseq}`;
  const defs = el('defs', { class: 'paint' });
  svg.insertBefore(defs, svg.firstChild);
  const k = { defs, id };
  for (const [name, [dir, stops]] of Object.entries(GRADS)) {
    const g = el('linearGradient', { id: `${id}-${name}`, x1: 0, y1: 0, x2: dir === 'v' ? 0 : 1, y2: dir === 'h' ? 0 : 1 }, defs);
    stops.forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g));
    k[name] = `url(#${id}-${name})`;
  }
  for (const [name, [cx, cy, r, stops]] of Object.entries(RADS)) {
    const g = el('radialGradient', { id: `${id}-${name}`, cx, cy, r }, defs);
    stops.forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g));
    k[name] = `url(#${id}-${name})`;
  }
  const lits = {};
  k.lit = (color) => {
    const hex = hexOf(color);
    if (!hex) return color;
    if (lits[hex]) return lits[hex];
    const g = el('linearGradient', { id: `${id}-l${hex.slice(1)}`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [[0, mixHex(hex, 'w', 0.5)], [0.45, hex], [1, mixHex(hex, 'k', 0.35)]].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g));
    return (lits[hex] = `url(#${id}-l${hex.slice(1)})`);
  };
  svg.__paint = k;
  return k;
}
/** A glossy ball laid over a filled circle (lights, buttons, dots): the highlight and the round shade. */
export const gloss = (parent, cx, cy, r) => el('circle', { cx, cy, r, 'data-bg': '', style: `fill: ${paint(parent).ball}; pointer-events: none` }, parent);
// a soft shadow that never grows the unit's box (a CSS filter is not part of getBBox)
const SHADOW = (y = 10, b = 14, a = 0.55) => `filter: drop-shadow(0 ${y}px ${b}px rgba(0,0,0,${a}))`;

// filled object: dark ink outline (see inkFor in draw.js)
export const FILL = (fill, w = 2.6) => ({ style: `fill: ${fill}; stroke: ${inkFor(fill)}`, 'stroke-width': w, 'stroke-linejoin': 'round' });

export const wrap = (str, max) => {
  const out = [];
  let line = '';
  for (const w of String(str).split(' ')) {
    if ((line + ' ' + w).trim().length > max) { out.push(line.trim()); line = w; } else line += ' ' + w;
  }
  if (line.trim()) out.push(line.trim());
  return out;
};

/** Rounded rectangle path with per-corner radii [tl, tr, br, bl]. */
export function rr(x, y, w, h, [tl, tr, br, bl]) {
  return `M${x + tl} ${y} H${x + w - tr} Q${x + w} ${y} ${x + w} ${y + tr} V${y + h - br} Q${x + w} ${y + h} ${x + w - br} ${y + h} `
    + `H${x + bl} Q${x} ${y + h} ${x} ${y + h - bl} V${y + tl} Q${x} ${y} ${x + tl} ${y} Z`;
}

// the drawn width of a text, measured (fonts are loaded before the deck starts); the estimate is
// only a fallback for a drawing that is not in the page yet
function measure(t, str, size, k = 0.52) {
  let w = 0;
  try { w = t.getComputedTextLength(); } catch { /* not rendered */ }
  return w > 0 ? w : String(str).length * size * k;
}

/**
 * Speech bubble (what people say out loud): warm lit paper, no outline, a seamless tail that
 * stops just short of the speaker, a soft drop shadow, display type. Sized from the measured text.
 */
export function speech(parent, x, y, str, tailTo, { size = 21 } = {}) {
  const k = paint(parent);
  const grp = group(parent, { 'data-unit': '' });
  const shadow = group(grp, { transform: 'translate(0 7)', opacity: 0.42, 'data-bg': '' });
  const body = group(grp);
  const h = size + 32;
  const t = text(grp, x + 22, y + h / 2 + size * 0.36, str, 'say', { style: `font: 600 ${size}px var(--font-display); fill: #1a120c` });
  const w = Math.round(measure(t, str, size) + 44);
  const shape = (g, fill, isBody) => {
    path(g, rr(x, y, w, h, [18, 18, 18, 18]), '', { style: `fill: ${fill}`, 'data-body': isBody ? '' : null });
    if (!tailTo) return;
    const [tx, ty] = tailTo;
    const below = ty > y + h / 2;
    const ey = below ? y + h - 1 : y + 1;
    const bx = Math.max(x + 26, Math.min(x + w - 26, tx));
    // stop the tail a little short of its target so it never touches the face
    const dx = tx - bx, dy = ty - ey, len = Math.hypot(dx, dy) || 1, cut = Math.min(14, len * 0.3);
    const px = tx - (dx / len) * cut, py = ty - (dy / len) * cut;
    path(g, `M${bx - 11} ${ey} Q${bx - 2} ${ey + (py - ey) * 0.4} ${px} ${py} Q${bx + 4} ${ey + (py - ey) * 0.5} ${bx + 11} ${ey} Z`, '', { style: `fill: ${isBody ? '#ece0ce' : fill}` });
  };
  shape(shadow, '#000');
  shape(body, k.paper, true);
  // the sheen along the top edge
  path(body, rr(x + 4, y + 3, w - 8, h * 0.42, [15, 15, 8, 8]), '', { style: `fill: ${k.sheen}; opacity: .8`, 'data-bg': '' });
  grp.width = w; grp.height = h;
  return grp;
}

/** Claude message card (orange border, CLAUDE label). */
export function claudeCard(parent, x, y, w, msg, { label = 'CLAUDE', size = 21, max } = {}) {
  const k = paint(parent);
  const lines = wrap(msg, max ?? Math.floor((w - 40) / (size * 0.52)));
  const h = 50 + lines.length * (size + 7);
  const grp = group(parent, { 'data-unit': '' });
  el('rect', { x, y, width: w, height: h, rx: 14, style: `fill: ${k.card}; stroke: var(--accent); filter: drop-shadow(0 8px 12px rgba(0,0,0,.5)) drop-shadow(0 0 10px rgba(255,90,31,.28))`, 'stroke-width': 2.5 }, grp);
  el('rect', { x: x + 4, y: y + 4, width: w - 8, height: Math.min(h * 0.4, 46), rx: 10, style: `fill: ${k.sheenSoft}`, 'data-bg': '' }, grp);
  text(grp, x + 18, y + 28, label, 'lbl', { style: 'font: 700 14px var(--font-mono); letter-spacing: .14em; fill: var(--accent)' });
  lines.forEach((l, i) => text(grp, x + 18, y + 56 + i * (size + 7), l, 'msg', { style: `font: 600 ${size}px var(--font-display); fill: var(--fg)` }));
  grp.height = h;
  return grp;
}

/** Paper card with a small caps header and lines (task cards, specs, lists). */
export function paperCard(parent, x, y, w, header, lines, { size = 20, lineGap = 10 } = {}) {
  const k = paint(parent);
  const first = 46 + size; // baseline of the first row, clear of the header
  const h = first + (lines.length - 1) * (size + lineGap) + 20;
  const grp = group(parent, { 'data-unit': '' });
  el('rect', { x, y, width: w, height: h, rx: 6, style: `fill: ${k.paper}; stroke: none; ${SHADOW(9, 12, 0.5)}` }, grp);
  // a ruled header band, like a printed index card
  path(grp, `M${x + 14} ${y + 36} H${x + w - 14}`, '', { style: 'fill: none; stroke: rgba(255,90,31,.45)', 'stroke-width': 2, 'data-bg': '' });
  text(grp, x + 18, y + 26, header, 'hdr', { style: 'font: 700 13px var(--font-mono); letter-spacing: .14em; fill: #7a5a3a' });
  const rows = lines.map((l, i) => text(grp, x + 18, y + first + i * (size + lineGap), l, 'row', { style: `font: 600 ${size}px var(--font-mono); fill: #1a120c` }));
  grp.height = h; grp.rows = rows;
  return grp;
}

/** Checkbox with a tick that can be animated (returns { grp, tick }). */
export function checkbox(parent, x, y, s = 26) {
  const grp = group(parent);
  el('rect', { x, y, width: s, height: s, rx: 4, style: 'fill: rgba(255,255,255,.35); stroke: #1a120c', 'stroke-width': 2.5 }, grp);
  const tick = path(grp, `M${x + 5} ${y + s * 0.55} l${s * 0.25} ${s * 0.25} l${s * 0.45} ${-s * 0.6}`, '', { style: 'fill: none; stroke: #1f9d63; filter: drop-shadow(0 1px 0 rgba(0,0,0,.35))', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 });
  return { grp, tick };
}

/** Horizontal meter with a label (returns { grp, fill, value }). */
export function meter(parent, x, y, w, label, color = 'var(--accent)') {
  const k = paint(parent);
  const grp = group(parent, { 'data-unit': '' });
  text(grp, x, y - 10, label, 'mlbl', { style: 'font: 400 15px var(--font-mono); letter-spacing: .12em; fill: var(--muted)' });
  el('rect', { x, y, width: w, height: 16, rx: 4, style: `fill: ${k.track}; stroke: var(--deco)`, 'stroke-width': 2 }, grp);
  const fill = el('rect', { x: x + 2, y: y + 2, width: 0, height: 12, rx: 3, style: `fill: ${k.lit(color)}` }, grp);
  const value = text(grp, x + w + 12, y + 14, '', 'mval', { style: 'font: 700 16px var(--font-mono); fill: var(--fg)' });
  return { grp, fill, value, w: w - 4 };
}

/**
 * Prompt box: what was typed to the AI. Optional image attachment drawn by a callback
 * attach(grp, x, y, w, h). Returns the group with .rows (text lines), .height and .chip.
 */
export function promptBox(parent, x, y, w, str, { attach = null, size = 20, label = 'PROMPT' } = {}) {
  const k = paint(parent);
  const lines = Array.isArray(str) ? str : wrap(str, Math.floor((w - 76) / (size * 0.5)));
  const attH = attach ? 76 : 0;
  const h = 46 + attH + lines.length * (size + 9) + 14;
  const grp = group(parent, { 'data-unit': '' });
  el('rect', { x, y, width: w, height: h, rx: 18, style: `fill: ${k.screen}; stroke: var(--deco); ${SHADOW(10, 14, 0.5)}`, 'stroke-width': 2 }, grp);
  el('rect', { x: x + 4, y: y + 4, width: w - 8, height: Math.min(40, h * 0.4), rx: 14, style: `fill: ${k.sheenSoft}`, 'data-bg': '' }, grp);
  text(grp, x + 20, y + 26, label, 'plbl', { style: 'font: 700 12px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
  let chip = null;
  if (attach) {
    chip = { x: x + 20, y: y + 38, w: 100, h: 64 };
    el('rect', { x: chip.x, y: chip.y, width: chip.w, height: chip.h, rx: 8, style: 'fill: #0f0a07; stroke: var(--deco)', 'stroke-width': 2 }, grp);
    attach(grp, chip.x, chip.y, chip.w, chip.h);
  }
  const top = y + 46 + attH;
  const rows = lines.map((l, i) => text(grp, x + 20, top + i * (size + 9) + size * 0.8, l, 'ptxt', { style: `font: 600 ${size}px var(--font-display); fill: var(--fg)` }));
  el('circle', { cx: x + w - 28, cy: y + h - 28, r: 15, style: `fill: ${k.lit('#ff5a1f')}; filter: drop-shadow(0 0 6px rgba(255,90,31,.55))` }, grp);
  gloss(grp, x + w - 28, y + h - 28, 15);
  path(grp, `M${x + w - 28} ${y + h - 20} V${y + h - 36} M${x + w - 35} ${y + h - 29} l7 -7 l7 7`, '', { style: 'fill: none; stroke: #1a0d05', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  grp.rows = rows; grp.height = h; grp.chip = chip;
  return grp;
}

/**
 * Chat phone: a prompt conversation with Claude or ChatGPT on a phone screen.
 *   const chat = chatPhone(svg, x, y, w, h, { app: 'Claude' | 'ChatGPT', compact })
 *   chat.user(tl, text | [lines], at, { attach, label })   your message (right)
 *   chat.think(tl, at, dur, { label })                       "Tenker" animation (or another label), returns end time
 *   chat.reply(tl, text, at, { list })                       the answer (left); list → checkbox rows, returns .ticks
 *   chat.clear(tl, at)                                       start a new conversation
 * Messages scroll up when the screen fills. Positions are computed at build time; bubbles are
 * sized from the measured text.
 */
export function chatPhone(parent, x, y, w, h, { app = 'Claude', compact = false, size = 18 } = {}) {
  const k = paint(parent);
  const root = group(parent, { 'data-unit': '', 'data-carry': 'phone' }); // survives the cut to the next slide's phone (carry.js)
  const accent = app === 'ChatGPT' ? '#74aa9c' : 'var(--accent)';
  const accentHex = app === 'ChatGPT' ? '#74aa9c' : '#ff5a1f';
  const R = compact ? 24 : 34;
  // data-body: the phone's frame is what it occupies (scrolled-out messages don't count)
  el('rect', { x, y, width: w, height: h, rx: R, style: `fill: ${k.phone}; stroke: var(--deco); ${SHADOW(16, 20, 0.6)}`, 'stroke-width': 3, 'data-body': '' }, root);
  // the metal rim catching the light, just inside the outline
  el('rect', { x: x + 3.5, y: y + 3.5, width: w - 7, height: h - 7, rx: R - 3, style: 'fill: none; stroke: rgba(255,226,190,.16)', 'stroke-width': 2, 'data-bg': '' }, root);
  const sx = x + 10, sy = y + 10, sw = w - 20, sh = h - 20;
  el('rect', { x: sx, y: sy, width: sw, height: sh, rx: compact ? 16 : 24, style: `fill: ${k.screen}` }, root);
  const head = compact ? 34 : 70;
  // the app bar, a shade lighter, with its own sheen
  path(root, rr(sx, sy, sw, head, [compact ? 16 : 24, compact ? 16 : 24, 0, 0]), '', { style: `fill: ${k.sheenSoft}`, 'data-bg': '' });
  if (!compact) el('rect', { x: x + w / 2 - 36, y: y + 18, width: 72, height: 14, rx: 7, style: 'fill: #070403; stroke: rgba(255,226,190,.12)', 'stroke-width': 1.5 }, root);
  text(root, x + w / 2, sy + head - 12, app.toUpperCase(), 'app', { 'text-anchor': 'middle', style: `font: 700 13px var(--font-mono); letter-spacing: .18em; fill: ${accent}; filter: drop-shadow(0 0 5px ${accentHex}88)` });
  path(root, `M${sx + 14} ${sy + head} H${sx + sw - 14}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 1.5 });
  const id = `chat-${Math.random().toString(36).slice(2, 8)}`;
  const cp = el('clipPath', { id }, root);
  el('rect', { x: sx, y: sy + head + 2, width: sw, height: sh - head - 6 }, cp);
  // an invisible twin of the clip area, so the layout audit can tell what is scrolled out of view
  el('rect', { id: `${id}-box`, x: sx, y: sy + head + 2, width: sw, height: sh - head - 6, style: 'fill: none; stroke: none', 'data-bg': '' }, root);
  const view = group(root, { 'clip-path': `url(#${id})`, 'data-clip': `${id}-box` });
  let content = group(view);
  // the glass: one faint diagonal reflection over the whole screen
  el('rect', { x: sx, y: sy, width: sw, height: sh, rx: compact ? 16 : 24, style: `fill: ${k.glass}; pointer-events: none`, 'data-bg': '' }, root);
  const pad = 14, maxW = sw - pad * 2 - 30, top = sy + head + 14, bottom = sy + sh - 12;
  let cursor = top, scroll = 0;
  const per = size * 0.5;
  const font = `font: 600 ${size}px var(--font-display)`;
  // the widest of some lines, measured in the phone's own font
  const widest = (lines, g) => {
    const probe = text(g, -9999, -9999, '', 'probe', { style: font, 'data-bg': '' });
    const ws = lines.map((l) => { probe.textContent = l; return measure(probe, l, size, 0.52); });
    probe.remove();
    return Math.max(0, ...ws);
  };

  const ensure = (tl, at, needBottom) => {
    if (needBottom - scroll > bottom) {
      scroll = needBottom - bottom;
      tl.to(content, { y: -scroll, duration: 0.5, ease: 'power3.inOut' }, at);
    }
  };
  // a message arrives: a small wind-up below its place, then it springs up and settles
  const pop = (tl, node, at, origin) => {
    tl.fromTo(node, { opacity: 0, scale: 0.55, y: 14, transformOrigin: origin }, { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(2.2)' }, at);
  };

  const api = {
    root,
    get scroll() { return scroll; },
    user(tl, str, at, { attach = null, label = null } = {}) {
      // a new prompt: the earlier exchange steps back so the newest reads first
      const older = [...content.children].filter((n) => !n.classList.contains('chat-think'));
      if (older.length) tl.to(older, { opacity: 0.32, duration: 0.4 }, at);
      const lines = Array.isArray(str) ? str : wrap(str, Math.floor((maxW - 28) / per));
      const attH = attach ? 76 : 0;
      const g = group(content);
      const bw = Math.min(maxW, Math.max(attach ? 140 : 0, widest(lines, g) + 30));
      const bh = 18 + attH + lines.length * (size + 8);
      let by = cursor;
      if (label) { text(g, sx + sw - pad, by + 12, label, 'clbl', { 'text-anchor': 'end', style: 'font: 700 12px var(--font-mono); letter-spacing: .12em; fill: var(--muted)' }); by += 20; }
      const bx = sx + sw - pad - bw;
      path(g, rr(bx, by, bw, bh, [18, 18, 5, 18]), '', { style: `fill: ${k.paper}; filter: drop-shadow(0 4px 5px rgba(0,0,0,.45))` });
      path(g, rr(bx + 3, by + 2, bw - 6, Math.min(bh * 0.45, 26), [15, 15, 6, 6]), '', { style: `fill: ${k.sheen}; opacity: .75`, 'data-bg': '' });
      let chip = null;
      if (attach) {
        chip = { x: bx + 12, y: by + 10, w: 100, h: 64 };
        attach(g, chip.x, chip.y, chip.w, chip.h);
      }
      const rows = lines.map((l, i) => text(g, bx + 14, by + 12 + attH + (i + 1) * (size + 8) - 8, l, 'cu', { style: `${font}; fill: #1a120c` }));
      cursor = by + bh + 12;
      ensure(tl, at, cursor);
      pop(tl, g, at, '100% 100%');
      g.rows = rows;
      g.chip = chip && { ...chip, y: chip.y - scroll };
      g.top = label ? by - 20 : by;
      return g;
    },
    // room under the last message for something hung below it (reactions), so the next one clears it
    space(px) { cursor += px; },
    think(tl, at, dur = 1.3, { label = 'Tenker' } = {}) {
      const g = group(content, { opacity: 0, class: 'chat-think' });
      const cx = sx + pad + 12, cy = cursor + 16;
      // a soft halo behind the spark, breathing while it thinks
      const halo = el('circle', { cx, cy, r: 17, style: `fill: ${k.hot}; opacity: .35`, 'data-bg': '' }, g);
      const spark = path(g, Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return `M${cx} ${cy} L${cx + Math.cos(a) * 11} ${cy + Math.sin(a) * 11}`;
      }).join(' '), '', { style: `fill: none; stroke: ${accent}; filter: drop-shadow(0 0 4px ${accentHex})`, 'stroke-width': 3.5, 'stroke-linecap': 'round' });
      const lt = text(g, cx + 22, cy + 6, label, 'th', { style: 'font: 600 16px var(--font-mono); fill: var(--muted)' });
      const lw = measure(lt, label, 16, 0.6);
      const dots = [0, 1, 2].map((i) => el('circle', { cx: cx + 32 + lw + i * 12, cy: cy + 1, r: 3.5, style: 'fill: var(--muted)' }, g));
      ensure(tl, at, cursor + 40);
      tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.2, immediateRender: false }, at);
      tl.fromTo(spark, { scale: 0.4, svgOrigin: `${cx} ${cy}` }, { scale: 1, svgOrigin: `${cx} ${cy}`, duration: 0.35, ease: 'back.out(3)', immediateRender: false }, at);
      tl.to(spark, { rotation: 360 * Math.max(1, Math.round(dur)), svgOrigin: `${cx} ${cy}`, duration: dur, ease: 'none' }, at);
      const n = Math.max(1, Math.round(dur / 0.6));
      tl.fromTo(halo, { scale: 0.7, svgOrigin: `${cx} ${cy}` }, { scale: 1.25, svgOrigin: `${cx} ${cy}`, duration: dur / (n + 1) / 2, repeat: n * 2 + 1, yoyo: true, ease: 'sine.inOut', immediateRender: false }, at);
      tl.fromTo(dots, { opacity: 0.25, y: 0 }, { opacity: 1, y: -4, duration: 0.25, stagger: 0.12, repeat: n, yoyo: true, ease: 'sine.inOut', immediateRender: false }, at);
      tl.to(g, { opacity: 0, duration: 0.15 }, at + dur - 0.15);
      return at + dur;
    },
    reply(tl, str, at, { list = null } = {}) {
      const lines = str ? wrap(str, Math.floor((maxW - 28) / per)) : [];
      const listH = list ? list.length * (size + 14) + 6 : 0;
      const g = group(content);
      g.top = cursor;
      const bw = Math.min(maxW, Math.max(widest(lines, g) + 34, list ? widest(list, g) + size + 44 : 0));
      const bh = 18 + lines.length * (size + 8) + listH;
      const bx = sx + pad;
      path(g, rr(bx, cursor, bw, bh, [18, 18, 18, 5]), '', { style: `fill: ${k.brown}; filter: drop-shadow(0 4px 5px rgba(0,0,0,.45))` });
      path(g, rr(bx + 3, cursor + 2, bw - 6, Math.min(bh * 0.45, 26), [15, 15, 6, 6]), '', { style: `fill: ${k.sheenSoft}`, 'data-bg': '' });
      lines.forEach((l, i) => text(g, bx + 14, cursor + 12 + (i + 1) * (size + 8) - 8, l, 'cr', { style: `${font}; fill: var(--fg)` }));
      const ticks = [];
      if (list) {
        const ly = cursor + 12 + lines.length * (size + 8);
        list.forEach((item, i) => {
          const ry = ly + i * (size + 14);
          el('rect', { x: bx + 14, y: ry, width: size, height: size, rx: 3, style: 'fill: rgba(0,0,0,.25); stroke: var(--fg)', 'stroke-width': 2 }, g);
          ticks.push(path(g, `M${bx + 17} ${ry + size * 0.55} l${size * 0.25} ${size * 0.25} l${size * 0.45} ${-size * 0.6}`, '', { style: 'fill: none; stroke: #8fe3a2; filter: drop-shadow(0 0 4px rgba(143,227,162,.7))', 'stroke-width': 3.5, 'stroke-linecap': 'round', opacity: 0 }));
          text(g, bx + 22 + size, ry + size * 0.82, item, 'cl', { style: `${font}; fill: var(--fg)` });
        });
      }
      cursor += bh + 12;
      ensure(tl, at, cursor);
      pop(tl, g, at, '0% 100%');
      g.ticks = ticks;
      return g;
    },
    // rewind (Esc Esc): the conversation goes back to just before `node` (a message from user()
    // or reply()). That message and everything after it fold away, newest first, and the next
    // message lands where `node` was. Same session: no sweep, no band of light.
    rewind(tl, at, node, { gap = 0.12 } = {}) {
      const kids = [...content.children];
      const i = kids.indexOf(node);
      if (i < 0) return at;
      const gone = kids.slice(i).filter((n) => !n.classList.contains('chat-think')).reverse();
      gone.forEach((n, k) => tl.to(n, { opacity: 0, y: 18, duration: 0.25, ease: 'power2.in' }, at + k * gap));
      const end = at + gone.length * gap + 0.25;
      tl.set(gone, { display: 'none' }, end);
      const before = kids.slice(0, i).filter((n) => !n.classList.contains('chat-think'));
      if (before.length) tl.to(before, { opacity: 1, duration: 0.3 }, end);
      cursor = node.top;
      const want = Math.max(0, cursor + 120 - bottom);
      if (want < scroll) { scroll = want; tl.to(content, { y: -scroll, duration: 0.5, ease: 'power3.inOut' }, end); }
      return end;
    },
    // a new conversation, which on these slides always means a new session: the old one dips,
    // is swept up and away, and a band of light runs down the empty screen (the same motion on
    // every slide, so the room learns to read it as "ny session")
    clear(tl, at) {
      const old = content;
      tl.to(old, { y: '+=10', duration: 0.1, ease: 'power1.out' }, at);
      tl.to(old, { y: `-=${sh * 0.4 + 10}`, opacity: 0, duration: 0.32, ease: 'power3.in' }, at + 0.1);
      const band = el('rect', { x: sx, y: sy, width: sw, height: 90, style: `fill: ${k.band}`, opacity: 0, 'data-bg': '' }, view);
      tl.fromTo(band, { opacity: 0, y: -40 }, { opacity: 1, duration: 0.12 }, at + 0.22);
      tl.to(band, { y: sh - 50, duration: 0.45, ease: 'power2.inOut' }, at + 0.25);
      tl.to(band, { opacity: 0, duration: 0.2 }, at + 0.62);
      content = group(view);
      cursor = top; scroll = 0;
    },
  };
  return api;
}

/**
 * Attempt badge for slides that compare two tries: "FORSØK 1" → "FORSØK 2 · NY SESSION".
 *   const a = attempt(svg, x, y); a.show(tl, 'FORSØK 1', at); a.show(tl, 'FORSØK 2 · NY SESSION', at)
 * Sits at the top-left of the scene it labels; the old attempt is cleared before the new one starts.
 * A glossy yellow pill; a change flips it over like a card, with weight.
 */
export function attempt(parent, x, y) {
  const k = paint(parent);
  const g = group(parent, { 'data-unit': '', opacity: 0, 'data-carry': 'attempt', 'data-carry-mode': 'flip' }); // flips over into the next slide's badge (carry.js)
  const box = el('rect', { x, y, width: 10, height: 34, rx: 17, style: `fill: ${k.yellow}; stroke: #8a5a08; filter: drop-shadow(0 5px 6px rgba(0,0,0,.5)) drop-shadow(0 0 10px rgba(255,210,63,.35))`, 'stroke-width': 1.5 }, g);
  const sheen = el('rect', { x: x + 6, y: y + 3, width: 0, height: 12, rx: 6, style: `fill: ${k.sheen}`, 'data-bg': '' }, g);
  const t = text(g, x + 16, y + 23, '', 'att', { style: 'font: 700 17px var(--font-mono); letter-spacing: .12em; fill: #1a120c' });
  const set = (label) => {
    t.textContent = label;
    const tw = measure(t, label, 17, 0.72);
    box.setAttribute('width', tw + 32);
    sheen.setAttribute('width', Math.max(0, tw + 20));
  };
  let shown = false;
  return {
    g,
    // the first label pops in; every change after that flips the badge over, like a card
    show(tl, label, at) {
      if (!shown) {
        shown = true;
        tl.call(() => set(label), null, at);
        tl.fromTo(g, { opacity: 0, scale: 0.4, rotation: -8, transformOrigin: '0% 50%' }, { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(3)', immediateRender: false }, at);
        return;
      }
      tl.to(g, { scaleY: 1.12, transformOrigin: '50% 50%', duration: 0.07, ease: 'power1.out' }, at);
      tl.to(g, { scaleY: 0, transformOrigin: '50% 50%', duration: 0.13, ease: 'power2.in' }, at + 0.07);
      tl.call(() => set(label), null, at + 0.2);
      tl.to(g, { scaleY: 1, opacity: 1, duration: 0.42, ease: 'back.out(3.2)' }, at + 0.2);
    },
  };
}

/**
 * Token meter: how much context/usage a way of working burns.
 *   const t = tokenMeter(svg, x, y, w, { max: 50 }); t.set(tl, 38, at)   // values in k tokens
 * Bar turns pink near the top (and the count kicks once as it crosses). Label "TOKENS" left,
 * count right (e.g. "38k"). A glossy bar in a sunken track, a hot glow at its leading edge.
 */
export function tokenMeter(parent, x, y, w, { max = 50, label = 'TOKENS' } = {}) {
  const k = paint(parent);
  const grp = group(parent, { 'data-unit': '' });
  text(grp, x, y - 12, label, 'tkl', { style: 'font: 700 15px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
  const val = text(grp, x + w, y - 12, '0k', 'tkv', { 'text-anchor': 'end', style: 'font: 800 22px var(--font-display); fill: var(--fg)' });
  // the track is a real shape so the audit catches other text running into the meter
  el('rect', { x, y, width: w, height: 22, rx: 6, style: `fill: ${k.track}; stroke: var(--deco)`, 'stroke-width': 2 }, grp);
  const fill = el('rect', { x: x + 3, y: y + 3, width: 0, height: 16, rx: 4, style: `fill: ${k.yellow}`, 'data-bg': '' }, grp);
  const shine = el('rect', { x: x + 5, y: y + 4.5, width: 0, height: 5, rx: 2.5, style: 'fill: #fff; opacity: .45', 'data-bg': '' }, grp);
  const tip = el('circle', { cx: x + 3, cy: y + 11, r: 10, style: `fill: ${k.hot}`, opacity: 0, 'data-bg': '' }, grp);
  const state = { v: 0 };
  let hot = null;
  const paint2 = () => {
    const f = Math.min(1, state.v / max);
    const fw = (w - 6) * f;
    fill.setAttribute('width', fw);
    shine.setAttribute('width', Math.max(0, fw - 6));
    tip.setAttribute('cx', Math.min(x + w - 10, x + 3 + fw));
    tip.setAttribute('opacity', f > 0.02 ? 0.85 : 0);
    const h2 = f > 0.8;
    if (h2 !== hot) { hot = h2; fill.setAttribute('style', `fill: ${h2 ? k.pink : k.yellow}; filter: drop-shadow(0 0 6px ${h2 ? 'rgba(255,111,156,.6)' : 'rgba(255,210,63,.45)'})`); }
    val.textContent = `${Math.round(state.v)}k`;
  };
  let target = 0;
  return {
    grp,
    set(tl, v, at, d = 0.8) {
      const crossing = target / max <= 0.8 && v / max > 0.8;
      if (crossing) {
        // when it tips into the red, the count kicks once
        const c = Math.max(0, Math.min(1, (0.8 * max - target) / Math.max(0.001, v - target)));
        tl.fromTo(val, { scale: 1 }, { scale: 1.35, svgOrigin: `${x + w} ${y - 20}`, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.out', immediateRender: false }, at + d * (0.25 + c * 0.6));
      }
      target = v;
      tl.to(state, { v, duration: d, ease: 'power2.inOut', onUpdate: paint2, onComplete: paint2 }, at);
    },
    reset(tl, at) { target = 0; tl.to(state, { v: 0, duration: 0.3, onUpdate: paint2, onComplete: paint2 }, at); },
  };
}

/**
 * The firewood truck: an orange cab, a flatbed with logs, ink outlines. Faces right; its origin is
 * where the rear of the wheels meets the road, about 80 wide and 48 tall. load: logs on the bed
 * (0–6). Returns the group.
 */
export function vedTruck(parent, attrs = {}, { load = 5, tree = false } = {}) {
  const INK = '#1a120c';
  const k = paint(parent);
  const g = group(parent, attrs);
  const f = (fill) => ({ style: `fill: ${k.lit(fill)}; stroke: ${INK}; stroke-linejoin: round`, 'stroke-width': 2.5 });
  el('rect', { x: 2, y: -24, width: 48, height: 14, rx: 2, ...f('#7a4a2a') }, g);
  [[10, -30], [22, -30], [34, -30], [42, -30], [16, -40], [28, -40]].slice(0, load).forEach(([x, y]) => {
    el('circle', { cx: x, cy: y, r: 6.5, style: `fill: #b07a4a; stroke: ${INK}`, 'stroke-width': 2.5 }, g);
    el('circle', { cx: x, cy: y, r: 3, style: 'fill: none; stroke: #7a4a2a', 'stroke-width': 1.5 }, g); // the rings in the log's end
  });
  // December's last run: a small Christmas tree tied on top of the logs
  if (tree) {
    el('rect', { x: 24, y: -48, width: 5, height: 6, ...f('#6b4a2e') }, g);
    path(g, 'M26.5 -78 L15 -60 H20 L11 -46 H42 L33 -60 H38 Z', '', f('#3f7a46'));
    path(g, 'M26.5 -84 l2 4 h4.5 l-3.5 3 l1.5 4.5 l-4.5 -2.8 l-4.5 2.8 l1.5 -4.5 l-3.5 -3 h4.5 Z', '', f('#ffd23f'));
  }
  path(g, 'M50 -10 V-34 H68 L76 -22 V-10 Z', '', f('#ff7a2f'));
  path(g, 'M55 -29 H66 L71 -22 H55 Z', '', { ...f('#7fd0ff') });
  path(g, 'M57 -27 L61 -27 L58 -23 Z', '', { style: 'fill: #fff; opacity: .55' }); // glint on the window
  el('rect', { x: 0, y: -12, width: 78, height: 6, rx: 2, ...f('#3a2a1e') }, g);
  [14, 62].forEach((x) => { el('circle', { cx: x, cy: -4, r: 7, ...f('#2a1d14') }, g); el('circle', { cx: x, cy: -4, r: 2.5, style: 'fill: #9b8f83' }, g); });
  return g;
}

/*
  The room's reactions to a message (react-start on the relay): one chip per button with its
  count, side by side from (x, y); every tap pops the chip and floats its emoji up. Live only:
  the chips update straight from relay messages, not from a timeline.
    const r = reactions(svg, x, y, [{ k: 'up', label: '👍' }]);
    r.vote('up', prev)    one tap (prev: the voter's earlier choice, if they changed their mind)
    r.g                   the group (fade it in with the step)
*/
export function reactions(parent, x, y, buttons, { size = 26 } = {}) {
  const k = paint(parent);
  const g = group(parent, { 'data-unit': '' });
  const W = size * 3.4, H = size * 1.7, GAP = 12;
  const chips = {};
  buttons.forEach((b, i) => {
    const cx = x + i * (W + GAP);
    const c = group(g);
    el('rect', { x: cx, y, width: W, height: H, rx: H / 2, style: `fill: ${k.user}; stroke: var(--deco); ${SHADOW(5, 6, 0.45)}`, 'stroke-width': 2 }, c);
    el('rect', { x: cx + 5, y: y + 3, width: W - 10, height: H * 0.4, rx: H * 0.2, style: `fill: ${k.sheenSoft}`, 'data-bg': '' }, c);
    text(c, cx + size * 0.9, y + H * 0.7, b.label, 're', { 'text-anchor': 'middle', style: `font-size: ${size}px` });
    const n = text(c, cx + W - size * 0.55, y + H * 0.7, '0', 'rn', { 'text-anchor': 'end', style: `font: 800 ${size}px var(--font-display); fill: var(--fg)` });
    chips[b.k] = { c, n, v: 0, cx, label: b.label };
  });
  const fly = group(parent, { 'data-bg': '' });
  return {
    g,
    vote(b, prev) {
      const ch = chips[b];
      if (!ch) return;
      ch.v += 1; ch.n.textContent = String(ch.v);
      if (prev && chips[prev]) { chips[prev].v = Math.max(0, chips[prev].v - 1); chips[prev].n.textContent = String(chips[prev].v); }
      gsap.fromTo(ch.c, { scale: 1.22, svgOrigin: `${ch.cx + W / 2} ${y + H / 2}` }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.1, 0.45)' });
      gsap.fromTo(ch.n, { scale: 1.5, svgOrigin: `${ch.cx + W - size * 0.9} ${y + H / 2}` }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
      const e = text(fly, ch.cx + size * 0.9 + (Math.random() - 0.5) * W * 0.6, y, ch.label, 'rf', { 'text-anchor': 'middle', style: `font-size: ${size * 1.1}px` });
      gsap.fromTo(e, { opacity: 1, y: 0, scale: 0.6 }, { opacity: 0, y: -110 - Math.random() * 60, x: (Math.random() - 0.5) * 50, scale: 1.2, duration: 1.6, ease: 'power1.out', onComplete: () => e.remove() });
    },
  };
}
