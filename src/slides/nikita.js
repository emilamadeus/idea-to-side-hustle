import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { figure } from '../engine/characters.js';
import { FILL } from '../engine/props.js';

/*
  Nikita and the CLAUDE.md that does not fit (11 md-files, step 3). Versions of the gag, picked in
  the address: ?combo (the default), ?squeeze, ?suitcase, ?sofa, ?vacuum or ?stomp.

    combo     he carries the file overhead and rams it sideways into the terminal; PIVOT!; on end
              it jams half in; forced in, it lies too wide for the window; he jumps on the file,
              each landing squashing it; the lid bursts and the spring shoots him out, the file
              after him; then the API's refusal.

    squeeze   the file is soft and a size too big: he pushes it into the terminal and it bulges out
              the other side, he pushes that side and it bulges back, he bear-hugs it in until the
              meter reads 199k for one smug beat, and it springs out onto the terminal's roof and
              throws him on his back; then the API's refusal. No sticky note. All four share the same terminal
  with the messages Claude Code really shows: the startup warning about a large CLAUDE.md, the
  prompt, and the API's refusal; and the same payoff: /compact, and the only thing left is a sticky
  note on Nikita's forehead, «ALDRI RØR PRODUKSJON!!!».

    suitcase  stuffed in, he sits on the lid and bounces, the sides bulge, the lid bursts open
    sofa      carried overhead like a sofa through a door, PIVOT!, stuck, it falls back on him
    vacuum    vacuum-packed small enough to fit, shoved in, and the bag bursts back to full size
    stomp     he stamps it flat in the terminal, the meter overflows and drips, it springs back up

  Layout (svg units; the desk, chat and file tree step aside for this step):
    Nikita    stands on the floor (y 780), x 560–900
    terminal  x 1000–1440, y 290–690: title bar y 290–330, lines y 362–582, meter y 642–666
*/

export const NIKITA_VARIANTS = ['combo', 'squeeze', 'suitcase', 'sofa', 'vacuum', 'stomp'];
export function nikitaVariant() {
  try { const q = new URLSearchParams(location.search); return NIKITA_VARIANTS.find((k) => q.has(k)) || 'combo'; } catch { return 'combo'; }
}

// Nikita as he looks: short dark hair swept back, a short dark beard going grey on the chin, an open
// black zip hoodie over a grey T-shirt
const LOOK = { hair: 'swept', hairColor: '#2e231c', beard: '#33271f', beardGrey: '#7d756d', skin: '#e8bf9c', outfit: 'hoodie', color: '#1c1a19', inner: '#6e6e72', slim: true };
const S = 0.7, FLOOR = 780, NECK = FLOOR - 252 * S; // a standing figure's neck, feet on the floor
const TX = 1000, TY = 290, TW = 440, TH = 400;
const INK = '#1a120c';

export function nikitaScene(tl, svg, variant = nikitaVariant()) {
  const g = D.g(svg);
  D.p(g, `M300 ${FLOOR} H1460`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'data-bg': '' });

  // ---- the terminal ----
  const term = D.g(g, { 'data-unit': '', 'data-overlap-ok': '' }); // Nikita and the file get into it on purpose
  const box = D.g(term);
  const frame = D.el('rect', { x: TX, y: TY, width: TW, height: TH, rx: 12, style: 'fill: #120c08; stroke: var(--deco)', 'stroke-width': 2.5, 'data-body': '' }, box);
  const lid = D.g(term);
  D.el('rect', { x: TX, y: TY, width: TW, height: 40, rx: 12, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2.5 }, lid);
  [0, 1, 2].forEach((k) => D.el('circle', { cx: TX + 22 + k * 18, cy: TY + 20, r: 5.5, style: `fill: ${['#ff6f9c', '#ffd23f', '#8fe3a2'][k]}` }, lid));
  const title = D.text(lid, TX + TW / 2 + 20, TY + 26, 'nikita — claude', 'nt', { 'text-anchor': 'middle', style: 'font: 700 13px var(--font-mono); fill: var(--muted)' });
  const lines = D.g(term);
  const line = (y, text, fill, at) => {
    const t = D.text(lines, TX + 20, y, text, 'nl', { style: `font: 700 14px var(--font-mono); fill: ${fill}` });
    gsap.set(t, { opacity: 0 });
    tl.to(t, { opacity: 1, duration: 0.15 }, at);
    return t;
  };
  D.text(term, TX + 20, 642, 'KONTEKST', 'km', { style: 'font: 700 12px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
  D.el('rect', { x: TX + 20, y: 652, width: 400, height: 14, rx: 4, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, term);
  const fill = D.el('rect', { x: TX + 22, y: 654, width: 0, height: 10, rx: 3, style: 'fill: #ffd23f', 'data-bg': '' }, term);
  const num = D.text(term, TX + TW - 20, 642, '0 / 200k', 'kn', { 'text-anchor': 'end', style: 'font: 700 13px var(--font-mono); fill: var(--fg)' });
  const meter = (from, to, at, d) => {
    const o = { v: from };
    tl.to(o, { v: to, duration: d, ease: 'power1.in', onUpdate: () => {
      fill.setAttribute('width', (Math.min(o.v, 262) / 200) * 396);
      fill.setAttribute('style', `fill: ${o.v > 200 ? '#ff6f9c' : o.v > 140 ? '#ffb25e' : o.v < 10 ? '#8fe3a2' : '#ffd23f'}`);
      num.textContent = `${Math.round(o.v)}k / 200k`;
    } }, at);
  };
  tl.fromTo(term, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3);
  // what Claude Code says: the startup warning, the prompt, and later the API's refusal
  line(362, '✻ Welcome to Claude Code', '#ff7a2f', 0.6);
  line(390, '⚠ Large CLAUDE.md will impact performance', '#ffd23f', 0.9);
  line(412, '  (961.2k chars > 40.0k) • /memory to edit', '#c9a14a', 0.9);
  line(444, '> Legg til en ny bydel.', '#fff3e3', 1.3);
  const refuse = (at) => {
    line(474, 'API Error: 400 prompt is too long:', '#ff6f9c', at);
    line(498, '243112 tokens > 200000 maximum', '#ff6f9c', at + 0.1);
  };

  // ---- Nikita ----
  const nik = (x, arms = 'down', extra = {}) => {
    const f = figure(g, { x, y: NECK, s: S, pose: 'stand', arms, ...LOOK, ...extra });
    gsap.set(f.root, { opacity: 0 });
    return f;
  };
  const show = (f, at, d = 0.25) => tl.to(f.root, { opacity: 1, duration: d }, at);
  const hide = (f, at, d = 0.2) => tl.to(f.root, { opacity: 0, duration: d }, at);

  // ---- the file: a cream sheet, far too big ----
  const sheet = (parent, w, h) => {
    const s = D.g(parent);
    D.el('rect', { x: 0, y: 0, width: w, height: h, rx: 6, style: `fill: #fff3e3; stroke: ${INK}`, 'stroke-width': 2.5 }, s);
    // the heading lines are part of the drawing: turned on end, their boxes overlap though the text doesn't
    D.text(s, 16, 30, 'CLAUDE.md', 'dh', { 'data-bg': '', style: `font: 800 19px var(--font-display); fill: ${INK}` });
    s.size = D.text(s, w - 14, 30, '240k', 'dk', { 'text-anchor': 'end', style: 'font: 700 14px var(--font-mono); fill: #c4405e' });
    D.text(s, 16, 56, 'ALDRI RØR PRODUKSJON!!!', 'd1', { 'data-bg': '', style: 'font: 700 12px var(--font-mono); fill: #c4562a' });
    for (let k = 0; k * 22 + 78 < h - 12; k++) D.p(s, `M16 ${78 + k * 22} H${40 + ((k * 61) % (w - 70))}`, '', { style: 'fill: none; stroke: #c9b79c', 'stroke-width': 5, 'stroke-linecap': 'round', 'data-bg': '' });
    return s;
  };
  // a section torn loose: a paper strip with a heading
  const strip = (parent, text) => {
    const s = D.g(parent, { opacity: 0, 'data-unit': '' }); // its text sits on its own paper
    D.el('rect', { x: -6, y: -15, width: 20 + text.length * 8.2, height: 24, rx: 3, style: `fill: #fff3e3; stroke: ${INK}`, 'stroke-width': 2 }, s);
    D.text(s, 4, 2, text, 'st', { style: 'font: 700 13px var(--font-mono); fill: #c4562a' });
    return s;
  };

  // ---- the payoff, the same in all four: /compact, and one line is all that is left ----
  const payoff = (at, f, fx, clear = []) => {
    if (clear.length) tl.to(clear, { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.45, ease: 'power2.in', stagger: 0.04 }, at);
    line(530, '> /compact', '#fff3e3', at + 0.3);
    line(556, '✻ Compacting conversation…', '#ff7a2f', at + 0.6);
    meter(243, 3, at + 0.7, 0.7);
    line(582, '⎿ Compacted', '#8fe3a2', at + 1.4);
    // a yellow sticky note flies out of the terminal onto his forehead
    const note = D.g(g, { 'data-unit': '', 'data-overlap-ok': '' });
    const nb = D.g(note, { 'data-overlap-ok': '', 'data-picture': '' }); // a prop stuck on his forehead, over the hair, on purpose
    D.el('rect', { x: -66, y: -28, width: 132, height: 56, rx: 2, style: `fill: #ffd23f; stroke: ${INK}`, 'stroke-width': 2 }, nb);
    D.text(nb, 0, -6, 'ALDRI RØR', 'n1', { 'text-anchor': 'middle', 'data-overlap-ok': '', style: `font: 800 14px var(--font-display); fill: ${INK}` });
    D.text(nb, 0, 16, 'PRODUKSJON!!!', 'n2', { 'text-anchor': 'middle', 'data-overlap-ok': '', style: `font: 800 14px var(--font-display); fill: ${INK}` });
    const hx = fx, hy = NECK - 78 * S; // his forehead
    tl.fromTo(note, { x: TX + 200, y: 560, rotation: 20, opacity: 0, scale: 0.4 },
      { x: hx, y: hy, rotation: -8, opacity: 1, scale: 0.72, duration: 0.6, ease: 'back.out(1.6)' }, at + 1.7);
    tl.to(note, { scaleY: 0.66, duration: 0.08, yoyo: true, repeat: 1, transformOrigin: '50% 50%' }, at + 2.3); // splat
    f.expr(tl, { eyes: 'open', mouth: 'neutral', brows: 'tired' }, at + 2.3);
  };

  const parts = { g, term };
  const v = variant;

  if (v === 'combo') {
    // One continuous piece of acting. Nothing moves by itself: the file moves only when Nikita moves
    // it, and the spring in the terminal is what throws him. He is one person throughout; where his
    // arms change pose, the new pose takes over at exactly the same spot.
    const FW = 470, FH = 230; // the suitcase's document, wider than the window (440)
    const pos = D.g(g, { 'data-picture': '', 'data-overlap-ok': '' }); // where the file is (gsap x/y)
    const rot = D.g(pos);                                                  // how it is turned and squashed
    const sizeTxt = sheet(rot, FW, FH).size;
    const HX = 640, HY = NECK - 122 * S; // his hands, overhead: the bottom middle of the file
    gsap.set(pos, { x: HX - FW / 2, y: HY - FH });
    // the same Nikita in the arm poses he needs, all moved together so a pose change is seamless
    const poses = { up: nik(HX, 'up', { mouth: 'grin', brows: 'annoyed' }), push: nik(HX, 'push', { mouth: 'grin', brows: 'annoyed' }), open: nik(HX, 'open', { mouth: 'grin', brows: 'annoyed' }) };
    const roots = Object.values(poses).map((f) => f.root);
    const pose = (name, at) => {
      roots.forEach((r) => tl.set(r, { opacity: r === poses[name].root ? 1 : 0 }, at));
    };
    const walk = (dx, at, d, ease = 'power1.inOut') => tl.to(roots, { x: `+=${dx}`, duration: d, ease }, at);

    // 0. he walks in with it overhead
    //    (a short walk that fades in: the case list on the left stays clear)
    const IN = 70;
    tl.fromTo([pos, ...roots], { x: (i) => (i === 0 ? HX - FW / 2 : 0) - IN }, { x: (i) => (i === 0 ? HX - FW / 2 : 0), duration: 1.1, ease: 'power1.out', immediateRender: false }, 0.3);
    gsap.set([pos, ...roots], { x: (i) => (i === 0 ? HX - FW / 2 : 0) - IN });
    tl.fromTo([pos, poses.up.root], { opacity: 0 }, { opacity: 1, duration: 0.45, immediateRender: false }, 0.3);
    gsap.set([pos, poses.up.root], { opacity: 0 });
    tl.fromTo(roots, { y: 0 }, { y: -7, duration: 0.14, yoyo: true, repeat: 7, ease: 'sine.inOut', immediateRender: false }, 0.3);

    // 1. into the side of the terminal, edge first: the end hits the frame and bounces him back
    tl.to(roots, { x: '-=14', duration: 0.22, ease: 'power2.out' }, 1.5);                 // wind-up
    tl.to(pos, { x: `-=14`, duration: 0.22, ease: 'power2.out' }, 1.5);
    walk(184, 1.72, 0.38, 'power3.in');
    tl.to(pos, { x: '+=184', duration: 0.38, ease: 'power3.in' }, 1.72);
    walk(-34, 2.1, 0.3, 'back.out(3)');
    tl.to(pos, { x: '-=34', duration: 0.3, ease: 'back.out(3)' }, 2.1);
    tl.to(term, { x: 7, duration: 0.05, yoyo: true, repeat: 5 }, 2.1);
    poses.up.expr(tl, { eyes: 'wide', mouth: 'frown', brows: 'raised' }, 2.12);

    // 2. PIVOT! — he turns it on end, to his right
    const bub = D.g(g, { 'data-unit': '' });
    D.el('rect', { x: 560, y: 150, width: 150, height: 56, rx: 18, style: `fill: #fff3e3; stroke: ${INK}`, 'stroke-width': 2.5, 'data-body': '' }, bub);
    D.p(bub, 'M650 206 L662 228 L674 206', '', { style: `fill: #fff3e3; stroke: ${INK}`, 'stroke-width': 2.5 });
    D.text(bub, 635, 188, 'PIVOT!', 'pv', { 'text-anchor': 'middle', style: `font: 800 28px var(--font-display); fill: ${INK}` });
    gsap.set(bub, { opacity: 0 });
    tl.fromTo(bub, { opacity: 0, scale: 0.6, transformOrigin: '50% 100%' }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(3)', immediateRender: false }, 2.45);
    poses.up.expr(tl, { eyes: 'open', mouth: 'grin', brows: 'annoyed' }, 2.5);
    tl.to(rot, { rotation: 90, transformOrigin: '50% 100%', duration: 0.65, ease: 'power2.inOut' }, 2.65);
    tl.to(roots, { rotation: 4, transformOrigin: '50% 100%', duration: 0.32, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 2.65); // his body follows the turn
    tl.to(bub, { opacity: 0, duration: 0.3 }, 3.4);

    // 3. on end, he shoves it in sideways: half in, and stuck. The terminal bulges.
    pose('push', 3.45);
    walk(150, 3.5, 0.45, 'power3.in');
    tl.to(pos, { x: '+=150', duration: 0.45, ease: 'power3.in' }, 3.5);
    tl.to(frame, { attr: { x: TX - 10, width: TW + 20 }, duration: 0.12, yoyo: true, repeat: 3 }, 3.95);
    tl.to([pos, ...roots], { x: '+=4', duration: 0.04, yoyo: true, repeat: 9, ease: 'none' }, 4.0); // straining
    poses.push.expr(tl, { eyes: 'closed', mouth: 'grin', brows: 'annoyed' }, 4.0);
    meter(0, 140, 3.7, 0.7);
    // one more heave: it tips over into the window, lying down, too wide, its ends past both edges
    const IX = TX + TW / 2 - FW / 2, IY = 630 - FH;
    walk(30, 4.6, 0.25, 'power3.in');
    tl.to(rot, { rotation: 0, duration: 0.5, ease: 'power2.in' }, 4.62);
    tl.to(pos, { x: IX, y: IY, duration: 0.5, ease: 'power2.in' }, 4.62);
    tl.to(rot, { scaleY: 0.92, transformOrigin: '50% 100%', duration: 0.1, yoyo: true, repeat: 1 }, 5.12); // it lands
    tl.to(frame, { attr: { y: TY + 4 }, duration: 0.08, yoyo: true, repeat: 1 }, 5.12);
    walk(-20, 4.85, 0.3, 'power2.out');
    meter(140, 175, 4.7, 0.5);

    // 4. he jumps up onto the file itself (one arc), and stamps: each landing squashes it, sections
    //    squeeze out of the sides. He stands to the right, so the messages stay readable.
    pose('open', 5.35);
    poses.open.expr(tl, { eyes: 'open', mouth: 'grin', brows: 'annoyed' }, 5.35);
    const onX = 1350 - HX;           // his x on the file, relative to where his figure is drawn
    const onY = IY - FLOOR;          // feet on the file's top
    tl.to(roots, { keyframes: [{ y: onY - 120, duration: 0.3, ease: 'power2.out' }, { y: onY, duration: 0.25, ease: 'power2.in' }] }, 5.45);
    tl.to(roots, { x: onX, duration: 0.55, ease: 'none' }, 5.45);
    tl.to(rot, { scaleY: 0.9, transformOrigin: '50% 100%', duration: 0.08, yoyo: true, repeat: 1 }, 6.0);
    const squash = [0.84, 0.7, 0.58, 0.5];
    squash.forEach((k, j) => {
      const t = 6.25 + j * 0.44;
      const was = j ? (1 - squash[j - 1]) * FH : 0, now = (1 - k) * FH;
      tl.to(roots, { y: onY + was - 46, duration: 0.18, ease: 'power2.out' }, t);
      tl.to(roots, { y: onY + now, duration: 0.17, ease: 'power3.in' }, t + 0.18);
      tl.to(rot, { scaleY: k, transformOrigin: '50% 100%', duration: 0.1, ease: 'power3.in' }, t + 0.3);
      tl.to(frame, { attr: { x: TX - 6 - j * 3, width: TW + 12 + j * 6 }, duration: 0.1, yoyo: true, repeat: 1 }, t + 0.32);
    });
    poses.open.expr(tl, { eyes: 'closed', mouth: 'grin', brows: 'annoyed' }, 6.3);
    meter(175, 243, 6.3, 1.5);
    refuse(7.7); // squashed flat, the window is clear above it: the refusal

    // 5. the spring: the lid bursts open, the file springs back up, and it fires him out in one arc;
    //    he tumbles and lands on his feet on the floor, dazed.
    const T = 8.7;
    tl.to(lid, { y: -70, rotation: -9, transformOrigin: '0% 100%', duration: 0.22, ease: 'power3.out' }, T); // its own corner (svgOrigin drifts on a nested group)
    tl.to(rot, { scaleY: 1.1, transformOrigin: '50% 100%', duration: 0.45, ease: 'elastic.out(1, 0.35)' }, T);
    poses.open.expr(tl, { eyes: 'wide', mouth: 'frown', brows: 'raised' }, T);
    const landX = 0; // back where he started, clear of the case list
    tl.to(roots, { keyframes: [{ y: onY - 140, duration: 0.42, ease: 'power2.out' }, { y: 0, duration: 0.48, ease: 'power2.in' }] }, T); // an arc that stays on screen
    tl.to(roots, { x: landX, duration: 0.9, ease: 'none' }, T);
    tl.to(roots, { rotation: -360, transformOrigin: '50% 60%', duration: 0.9, ease: 'none' }, T);
    tl.set(roots, { rotation: 0 }, T + 0.9);
    tl.to(roots, { scaleY: 0.86, transformOrigin: '50% 100%', duration: 0.09, yoyo: true, repeat: 1 }, T + 0.9); // lands
    tl.to(roots, { rotation: -6, transformOrigin: '50% 100%', duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' }, T + 1.1); // wobbles, dazed
    tl.to(lid, { y: 0, rotation: 0, transformOrigin: '0% 100%', duration: 0.5, ease: 'bounce.out' }, T + 0.3); // and bangs shut

    // 6. Claude compacts. Its ✻ pops out through the terminal's left wall and, like a pen, draws a hose
    //    down to the floor and a wire basket at its end, then settles at the joint. A nozzle reaches
    //    in from there, takes the file's sections one at a time and sends them down the hose into the
    //    basket, where they stay readable. Then the hose winds back into the wall and the ✻ goes with
    //    it; what is left is a small CLAUDE.md inside the terminal, and the basket.
    const C0 = T + 2.0;                              // the ✻ appears
    const busy = D.text(lid, TX + TW / 2 + 20, TY + 26, '✻ Compacting conversation…', 'nc', { 'text-anchor': 'middle', style: 'font: 700 13px var(--font-mono); fill: #ff7a2f', opacity: 0 });
    const BX = 880, BY = FLOOR, BW = 200, BH = 130; // the basket: bottom middle, top width, height
    const NY = 600;                                  // the nozzle's height in the window
    const DROP = [BX, BY - BH - 18];                 // where the hose lets go, over the basket
    const BL = BX - BW / 2, BR = BX + BW / 2, BT = BY - BH;
    const back = D.g(g, { opacity: 0, 'data-picture': '', 'data-overlap-ok': '' });
    D.p(back, `M${BL} ${BT} L${BL + 12} ${BY} H${BR - 12} L${BR} ${BT} Z`, '', { style: 'fill: #241a14; stroke: none' });
    const kit = D.g(g, { 'data-picture': '', 'data-overlap-ok': '' });
    const hose = `M${TX} ${NY} C ${TX - 40} ${NY - 70}, ${BX} ${NY - 60}, ${BX} ${DROP[1] - 8}`;
    const hoses = [D.p(kit, hose, '', { style: `fill: none; stroke: ${INK}`, 'stroke-width': 22, 'stroke-linecap': 'round' }),
      D.p(kit, hose, '', { style: 'fill: none; stroke: #5a4636', 'stroke-width': 15, 'stroke-linecap': 'round' })];
    const tube = D.el('rect', { x: TX + 2, y: NY - 9, width: 0, height: 18, rx: 4, style: `fill: #5a4636; stroke: ${INK}`, 'stroke-width': 2.5 }, kit);
    const tip = D.g(kit, { opacity: 0 });            // the nozzle's mouth, at the tube's end
    D.p(tip, `M0 ${NY - 9} L16 ${NY - 18} V${NY + 18} L0 ${NY + 9} Z`, '', { style: `fill: #ff5a1f; stroke: ${INK}`, 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
    gsap.set(tip, { x: TX + 2 });
    const bits = D.g(g, { 'data-picture': '', 'data-overlap-ok': '' }); // the sections, in front of the basket's back
    const front = D.g(g, { 'data-picture': '', 'data-overlap-ok': '' });
    const outline = D.p(front, `M${BL} ${BT} L${BL + 12} ${BY} H${BR - 12} L${BR} ${BT}`, '', { style: 'fill: none; stroke: #8a7360', 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    const rim = D.el('rect', { x: BL - 8, y: BT - 6, width: BW + 16, height: 12, rx: 5, style: `fill: #8a7360; stroke: ${INK}`, 'stroke-width': 2.5 }, front);
    gsap.set(rim, { scaleX: 0, transformOrigin: '100% 50%', opacity: 0 });
    const pen = D.g(g, { 'data-picture': '', 'data-overlap-ok': '' }); // Claude's ✻, on top of what it draws
    const badge = D.g(pen);
    D.el('circle', { cx: TX, cy: NY, r: 22, style: `fill: #1d1510; stroke: ${INK}`, 'stroke-width': 3 }, badge);
    D.el('circle', { cx: TX, cy: NY, r: 22, style: 'fill: none; stroke: #ff5a1f', 'stroke-width': 2.5 }, badge);
    const spark = D.text(badge, TX, NY + 10, '✻', 'sp', { 'text-anchor': 'middle', style: 'font: 700 30px var(--font-mono); fill: #ff7a2f' });
    gsap.set(badge, { scale: 0, transformOrigin: '50% 50%' });

    // the drawing: a stroke appears behind the ✻ as it moves (a dash that shortens), never by itself
    const undrawn = (el) => { const L = el.getTotalLength(); gsap.set(el, { attr: { 'stroke-dasharray': `${L} ${L + 40}`, 'stroke-dashoffset': L } }); return L; };
    const HL = undrawn(hoses[0]); undrawn(hoses[1]);
    undrawn(outline);
    const route = (el, n = 14) => { const L = el.getTotalLength(); return Array.from({ length: n + 1 }, (_, k) => el.getPointAtLength((L * k) / n)); };
    const ride = (pts, at, d) => tl.to(badge, { keyframes: pts.slice(1).map((q) => ({ x: q.x - TX, y: q.y - NY, duration: d / (pts.length - 1), ease: 'none' })) }, at);
    tl.to(title, { opacity: 0, duration: 0.15 }, C0);
    tl.to(busy, { opacity: 1, duration: 0.15 }, C0 + 0.1);
    poses.open.expr(tl, { eyes: 'open', mouth: 'frown', brows: 'raised' }, C0);
    tl.to(badge, { scale: 1, duration: 0.35, ease: 'back.out(2.5)' }, C0);                 // out through the wall
    const H0 = C0 + 0.4, HD = 0.65;                                                        // the hose
    ride(route(hoses[0]), H0, HD);
    tl.to(hoses, { attr: { 'stroke-dashoffset': 0 }, duration: HD, ease: 'none' }, H0);
    const B0 = H0 + HD;                                                                    // over to the basket's corner
    tl.to(badge, { x: BL - TX, y: BT - NY, duration: 0.2, ease: 'power2.inOut' }, B0);
    const O0 = B0 + 0.2, OD = 0.7;                                                         // its sides and bottom
    ride(route(outline, 16), O0, OD);
    tl.to(outline, { attr: { 'stroke-dashoffset': 0 }, duration: OD, ease: 'none' }, O0);
    const R0 = O0 + OD, RD = 0.3;                                                          // its rim, back along the top
    tl.set(rim, { opacity: 1 }, R0);
    tl.to(rim, { scaleX: 1, duration: RD, ease: 'none' }, R0);
    tl.to(badge, { x: BL - TX, y: BT - NY, duration: RD, ease: 'none' }, R0);
    tl.to(back, { opacity: 1, duration: 0.25 }, R0 + RD - 0.05);
    const J0 = R0 + RD + 0.05;                                                             // home to the joint
    tl.to(badge, { x: 0, y: 0, duration: 0.35, ease: 'power2.inOut' }, J0);
    tl.to(tip, { opacity: 1, duration: 0.2 }, J0 + 0.3);
    const C = J0 + 0.45;                                                                   // the vacuuming starts

    // what it throws away is what mattered; the first lands at the bottom
    const labels = ['## Deploy', '## Kundedata', '## Vipps-nøkler', '## ALDRI RØR PROD'];
    const steps = [0.86, 0.72, 0.58, 0.46];          // the file's size after each section
    const P = 0.95;                                  // one section's cycle
    steps.forEach((k, j) => {
      const t = C + 0.1 + j * P, was = j ? steps[j - 1] : 1;
      const w = 20 + labels[j].length * 8.2;         // the strip's width (strip(): x -6 … w - 6, y -15 … 9)
      const left = Math.max(IX + FW * (1 - was), TX + 14) + 6;
      const cx = left + w / 2, reach = left - 12;    // the nozzle stops at the section's left end
      const bit = strip(bits, labels[j]);
      const at = (x, y) => ({ x: x - w / 2 + 6, y: y + 3 });
      // reach out, take it, pull back
      tl.to(tube, { attr: { width: reach - TX - 2 }, duration: 0.25, ease: 'power2.out' }, t);
      tl.to(tip, { x: reach, duration: 0.25, ease: 'power2.out' }, t);
      tl.set(bit, { ...at(cx, NY), opacity: 1, rotation: 0, scale: 1, transformOrigin: '50% 50%' }, t + 0.25); // one origin throughout (gsap keeps SVG elements in place when it changes)
      tl.to(rot, { scaleX: k, scaleY: 1.1 * k, transformOrigin: '100% 100%', duration: 0.25, ease: 'power3.out' }, t + 0.25);
      tl.to(tube, { attr: { width: 0 }, duration: 0.28, ease: 'power3.in' }, t + 0.32);
      tl.to(tip, { x: TX + 2, duration: 0.28, ease: 'power3.in' }, t + 0.32);
      tl.to(bit, { x: at(TX + 16, NY).x, scale: 0.3, duration: 0.28, ease: 'power3.in' }, t + 0.32);
      tl.set(bit, { opacity: 0 }, t + 0.6);
      tl.to(badge, { scale: 1.18, duration: 0.08, yoyo: true, repeat: 1 }, t + 0.58); // a gulp
      // out of the hose and into the basket, on top of the last one
      const row = BY - 22 - j * 26;
      tl.set(bit, { ...at(DROP[0], DROP[1]), scale: 0.5, rotation: 0, opacity: 1 }, t + 0.72);
      tl.to(bit, { ...at(BX + (j % 2 ? 4 : -4), row), scale: 1, rotation: j % 2 ? 2 : -2, duration: 0.22, ease: 'power2.in' }, t + 0.72);
    });
    const done = C + 0.1 + steps.length * P;
    const inside = TX + TW - 14 - (IX + FW);         // what is left slides in until its right edge is inside the frame
    tl.to(pos, { x: IX + inside, duration: done - C - 0.1, ease: 'power2.inOut' }, C + 0.1);
    tl.to(spark, { rotation: 360 * 4, transformOrigin: '50% 50%', duration: done + 0.9 - C0, ease: 'none' }, C0);
    meter(243, 31, C + 0.35, done - C - 0.4);
    tl.to(sizeTxt, { opacity: 0, duration: 0.12 }, done);
    const small = sizeTxt.cloneNode(true);
    small.textContent = '31k';
    small.setAttribute('opacity', 0);
    sizeTxt.after(small);
    tl.to(small, { opacity: 1, duration: 0.2 }, done + 0.12);
    // the hose winds back into the wall, and the ✻ goes in after it
    tl.to(tip, { opacity: 0, duration: 0.2 }, done);
    tl.to(hoses, { attr: { 'stroke-dashoffset': HL }, duration: 0.55, ease: 'power2.in' }, done + 0.1);
    tl.to(badge, { scale: 0, duration: 0.3, ease: 'back.in(2)' }, done + 0.65);
    tl.to(busy, { opacity: 0, duration: 0.15 }, done + 0.8);
    tl.to(title, { opacity: 1, duration: 0.2 }, done + 0.95);
    poses.open.expr(tl, { eyes: 'open', mouth: 'smile', brows: 'neutral' }, done + 0.2);
    Object.assign(parts, { f: poses.open });
    return parts;
  }

  if (v === 'squeeze') {
    // the bundle: a soft, quilted CLAUDE.md, a size too big for the window. Its outline is drawn
    // from a few numbers (centre, half-sizes, and how far each side bulges), so pressing one side
    // in visibly pushes another side out.
    const CW = { x0: TX + 10, x1: TX + TW - 10, y0: 444, y1: 630 }; // the window the file must fit in
    const B = { cx: 700, cy: FLOOR - 112, rx: 236, ry: 106, bl: 0, br: 0, bt: 0, sq: 0 };
    // a soft, padded material: shaded from a warm cream centre to a toasted edge, quilted, with a
    // fabric tag; sections of the file poke out wherever it bulges; a soft shadow under it
    const uid = `nk${Math.random().toString(36).slice(2, 7)}`;
    const defs = D.el('defs', {}, g);
    const grad = D.el('radialGradient', { id: `${uid}g`, cx: '42%', cy: '36%', r: '70%' }, defs);
    D.el('stop', { offset: '0%', 'stop-color': '#fffaf2' }, grad);
    D.el('stop', { offset: '70%', 'stop-color': '#fbefdc' }, grad);
    D.el('stop', { offset: '100%', 'stop-color': '#ead6b6' }, grad);
    const bun = D.g(g, { 'data-picture': '', 'data-overlap-ok': '' });
    const shadow = D.el('ellipse', { cx: 0, cy: 0, rx: 0, ry: 0, style: 'fill: #000', opacity: 0.28 }, bun);
    const pokes = ['## Vipps', '## Gamle notater', '## Release'].map((t) => {
      const s = D.g(bun, { opacity: 0 });
      D.el('rect', { x: -8, y: -14, width: 22 + t.length * 8.4, height: 26, rx: 3, style: `fill: #fff3e3; stroke: ${INK}`, 'stroke-width': 2 }, s);
      D.text(s, 4, 4, t, 'pk', { style: 'font: 700 13px var(--font-mono); fill: #c4562a' });
      return s;
    });
    const body = D.p(bun, '', '', { style: `fill: url(#${uid}g); stroke: ${INK}`, 'stroke-width': 3, 'stroke-linejoin': 'round' });
    // page edges along the bottom and right: a document thick with pages
    const seam = D.p(bun, '', '', { style: 'fill: none; stroke: #cdb08a', 'stroke-width': 2 });
    const seam2 = D.p(bun, '', '', { style: 'fill: none; stroke: #d9c19e', 'stroke-width': 2 });
    const shine = D.el('ellipse', { cx: 0, cy: 0, rx: 60, ry: 14, style: 'fill: #ffffff', opacity: 0.45 }, bun);
    // its first page: the title, the shouted line, the sections
    const lab = D.g(bun);
    D.text(lab, -190, -66, 'CLAUDE.md', 'bl', { style: `font: 800 26px var(--font-display); fill: ${INK}` });
    D.text(lab, 190, -66, '240k tokens', 'bk', { 'text-anchor': 'end', style: 'font: 700 15px var(--font-mono); fill: #c4405e' });
    D.text(lab, -190, -36, 'ALDRI RØR PRODUKSJON!!! ALDRI!!!', 'b1', { style: 'font: 700 14px var(--font-mono); fill: #c4562a' });
    ['## Vipps', '## Release', '## Design', '## Bydeler'].forEach((t, k) => {
      const y = -6 + k * 24;
      D.text(lab, -190, y, t, 'b2', { style: 'font: 700 13px var(--font-mono); fill: #7a5a3a' });
      D.p(lab, `M-70 ${y - 5} H${-40 + ((k * 67) % 200)}`, '', { style: 'fill: none; stroke: #d2bd9c', 'stroke-width': 5, 'stroke-linecap': 'round' });
    });
    const outline = (k) => {
      const pts = [];
      // a document: a rectangle with soft corners (a superellipse), whose sides bow out when squeezed
      const N = 36, E = 2 / 7;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const sx = Math.sign(c) * Math.abs(c) ** E, sy = Math.sign(s) * Math.abs(s) ** E;
        const bow = (w) => Math.cos(w * Math.PI / 2); // a side bows most in its middle
        const ex = c > 0 ? B.br * bow(Math.abs(sy)) : B.bl * bow(Math.abs(sy));
        const ey = s < 0 ? B.bt * bow(Math.abs(sx)) : 0;
        const rx = B.rx * (1 - B.sq * 0.06), ry = B.ry * (1 + B.sq * 0.05);
        pts.push([B.cx + (sx * rx + Math.sign(c) * ex) * k, B.cy + (sy * ry + (s < 0 ? -ey : 0)) * k]);
      }
      // a smooth closed curve through the points (Catmull-Rom as cubic Béziers)
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[(i + pts.length - 1) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
        d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
      }
      return d + ' Z';
    };
    const draw = () => {
      body.setAttribute('d', outline(1));
      seam.setAttribute('d', outline(0.975));
      seam2.setAttribute('d', outline(0.95));
      // the page's text squeezes with the document
      const lx = B.cx + (B.br - B.bl) * 0.2, ly = B.cy - B.bt * 0.25;
      const kx = (B.rx / 236) * (1 - B.sq * 0.06), ky = (B.ry / 110) * (1 + B.sq * 0.05);
      lab.setAttribute('transform', `translate(${lx.toFixed(1)} ${ly.toFixed(1)}) scale(${kx.toFixed(3)} ${ky.toFixed(3)})`);
      shine.setAttribute('cx', (B.cx - B.rx * 0.32).toFixed(1));
      shine.setAttribute('cy', (B.cy - B.ry * 0.55 - B.bt * 0.5).toFixed(1));
      shadow.setAttribute('cx', B.cx.toFixed(1)); shadow.setAttribute('cy', (B.cy + B.ry + 6).toFixed(1));
      shadow.setAttribute('rx', ((B.rx + (B.bl + B.br) / 2) * 0.85).toFixed(1)); shadow.setAttribute('ry', '12');
      // sections poke out where it bulges: right, left, top
      const ends = [
        [B.cx + (B.rx + B.br) * (1 - B.sq * 0.08) - 30, B.cy - 6, 8, B.br],
        [B.cx - (B.rx + B.bl) * (1 - B.sq * 0.08) - 130, B.cy + 14, -10, B.bl],
        [B.cx - 40, B.cy - (B.ry + B.bt) - 4, -4, B.bt],
      ];
      pokes.forEach((s, k) => {
        const [x, y, r, b] = ends[k];
        s.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r})`);
        s.setAttribute('opacity', Math.max(0, Math.min(1, (b - 24) / 26)).toFixed(2));
      });
    };
    // cartoon impact lines at a point, fanning away from the push
    const impact = (x, y, dir, at) => {
      const k = D.g(g, { 'data-bg': '' });
      [-26, 0, 26].forEach((a) => {
        const r = ((a + (dir > 0 ? 0 : 180)) * Math.PI) / 180;
        D.p(k, `M${x + Math.cos(r) * 16} ${y + Math.sin(r) * 16} L${x + Math.cos(r) * 40} ${y + Math.sin(r) * 40}`, '', { style: 'fill: none; stroke: #fff3e3', 'stroke-width': 4, 'stroke-linecap': 'round' });
      });
      gsap.set(k, { opacity: 0 });
      tl.fromTo(k, { opacity: 1, scale: 0.6, transformOrigin: `${x}px ${y}px` }, { scale: 1.15, duration: 0.25, ease: 'power2.out', immediateRender: false }, at);
      tl.to(k, { opacity: 0, duration: 0.2 }, at + 0.2);
    };
    // sweat: two drops fly off his head
    const sweat = (x, at) => {
      [[-1, 0], [1, 0.08]].forEach(([d, dt]) => {
        const s = D.el('path', { d: 'M0 -7 C4 -2 5 2 0 5 C-5 2 -4 -2 0 -7 Z', style: 'fill: #9fd8ef; stroke: #1a120c', 'stroke-width': 1.5, opacity: 0 }, g);
        tl.fromTo(s, { x: x + d * 24, y: NECK - 100 * S, opacity: 1 }, { x: x + d * 58, y: NECK - 70 * S, opacity: 0, duration: 0.5, ease: 'power1.out', immediateRender: false }, at + dt);
      });
    };
    // straining: a fast shiver
    const strain = (f, at, n = 10) => tl.to(f.root, { x: '+=3', duration: 0.035, yoyo: true, repeat: n, ease: 'none' }, at);
    draw();
    gsap.set(bun, { opacity: 0 });
    tl.to(bun, { opacity: 1, duration: 0.3 }, 0.5);
    const shape = (vars, at, d = 0.45, ease = 'power2.inOut') => tl.to(B, { ...vars, duration: d, ease, onUpdate: draw }, at);

    // Nikita, cut between spots rather than walking through things
    const left = nik(400, 'push', { eyes: 'open', mouth: 'neutral', brows: 'annoyed' });
    show(left, 0.4);
    // 1. wind up, and shove it into the window: it squeezes in, and bulges out the right side
    tl.to(left.root, { x: -18, duration: 0.3, ease: 'power2.out' }, 1.5);
    tl.to(left.root, { x: 500, duration: 0.55, ease: 'power3.in' }, 1.8);
    shape({ cx: (CW.x0 + CW.x1) / 2 + 40, cy: 540, rx: 236, ry: 110 }, 1.85, 0.5, 'power3.in');
    shape({ bl: -40, br: 70, bt: 26, sq: 0.6 }, 2.3, 0.35, 'back.out(3)');
    left.expr(tl, { eyes: 'closed', mouth: 'grin', brows: 'annoyed' }, 1.85);
    impact(CW.x1 + 30, 540, 1, 2.32);
    strain(left, 2.4);
    sweat(900, 2.5);
    meter(0, 208, 1.9, 0.6);
    // 2. he goes round to the right and shoves the bulge back: it pops out the left and the top
    hide(left, 2.9);
    const right = nik(1520, 'push', { flip: true, eyes: 'open', mouth: 'frown', brows: 'annoyed' });
    show(right, 3.0, 0.2);
    tl.to(right.root, { x: 14, duration: 0.25, ease: 'power2.out' }, 3.1);
    tl.to(right.root, { x: -20, duration: 0.35, ease: 'power3.in' }, 3.35);
    shape({ cx: (CW.x0 + CW.x1) / 2 - 40, br: -36, bl: 78, bt: 40, sq: 0.7 }, 3.45, 0.4, 'back.out(3)');
    right.expr(tl, { eyes: 'closed', mouth: 'grin' }, 3.4);
    impact(CW.x0 - 40, 530, -1, 3.5);
    impact(1180, 380, -1, 3.55);
    strain(right, 3.6);
    sweat(1520, 3.7);
    meter(208, 214, 3.45, 0.4);
    // 3. the bear hug: arms round it, everything squeezed in at once
    hide(right, 4.2);
    const hug = nik(1220, 'hug', { eyes: 'closed', mouth: 'grin', brows: 'annoyed' });
    show(hug, 4.3, 0.2);
    shape({ cx: (CW.x0 + CW.x1) / 2, cy: (CW.y0 + CW.y1) / 2, bl: 0, br: 0, bt: 0, sq: 0, rx: (CW.x1 - CW.x0) / 2 - 8, ry: (CW.y1 - CW.y0) / 2 - 6 }, 4.5, 0.7, 'power3.inOut');
    tl.to(hug.root, { scaleX: 0.94, transformOrigin: '50% 100%', duration: 0.15, yoyo: true, repeat: 3 }, 4.5);
    strain(hug, 4.6, 14);
    sweat(1220, 4.8);
    meter(214, 199, 4.6, 0.6);
    // the beat: it fits. 199k, green. He looks at the room, pleased with himself.
    tl.call(() => { num.textContent = '199k / 200k'; fill.setAttribute('style', 'fill: #8fe3a2'); }, null, 5.25);
    hug.expr(tl, { eyes: 'open', mouth: 'smile', brows: 'raised' }, 5.3);
    // 4. a tremble in the file (it is not going to stay), a held breath ... then boing: it springs
    // out, the same size as before, up onto the terminal's roof, and throws him
    tl.to(B, { rx: '-=6', ry: '+=3', duration: 0.05, yoyo: true, repeat: 7, ease: 'none', onUpdate: draw }, 5.9);
    shape({ cx: TX + TW / 2, cy: TY - 96, rx: 236, ry: 100, sq: 0 }, 6.4, 0.55, 'back.out(1.8)');
    impact(TX + TW / 2, TY + 10, 1, 6.42);
    shape({ sq: 1 }, 6.95, 0.12, 'power2.out');
    shape({ sq: 0 }, 7.07, 0.5, 'elastic.out(1, 0.4)');
    meter(199, 243, 6.4, 0.25);
    tl.to(hug.root, { x: -180, y: -90, rotation: -50, transformOrigin: '50% 100%', opacity: 0, duration: 0.35, ease: 'power2.out' }, 6.45);
    hug.expr(tl, { eyes: 'wide', mouth: 'frown', brows: 'raised' }, 6.45);
    // flat on his back on the floor, feet toward the terminal
    const flat = nik(820, 'down', { eyes: 'wide', mouth: 'frown', brows: 'raised' });
    gsap.set(flat.root, { rotation: -90, svgOrigin: `820 ${FLOOR}`, y: -46 });
    tl.fromTo(flat.root, { opacity: 0, y: -110 }, { opacity: 1, y: -46, duration: 0.35, ease: 'bounce.out' }, 6.75);
    refuse(6.9);
    Object.assign(parts, { f: flat });
    return parts;
  }

  if (v === 'suitcase') {
    // stuffed in, sat on, bounced on: the sides bulge and the lid bursts
    const a = nik(700, 'push');
    show(a, 0.4);
    const doc = D.g(g, { 'data-unit': '', 'data-overlap-ok': '' });
    const inner = D.g(doc);
    sheet(inner, 260, 320);
    tl.fromTo(doc, { x: 800, y: 440, opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.5);
    // in it goes: it stands in the terminal, far taller than it
    tl.to(doc, { x: TX + 90, y: 630 - 320, duration: 0.7, ease: 'power2.inOut' }, 1.5);
    tl.to(inner, { scaleY: 0.85, transformOrigin: '50% 100%', duration: 0.7 }, 1.5);
    // he sits on the lid: a sitting figure with legs over the front, and bounces
    hide(a, 2.2);
    const seat = D.g(g, { 'data-overlap-ok': '' });
    const sx = TX + TW / 2, sy = TY - 10;
    D.p(seat, `M${sx - 14} ${sy} Q${sx - 20} ${sy + 40} ${sx - 26} ${sy + 66} M${sx + 14} ${sy} Q${sx + 18} ${sy + 40} ${sx + 22} ${sy + 66}`, '', { style: 'fill: none; stroke: #2c3550', 'stroke-width': 17, 'stroke-linecap': 'round' });
    D.el('ellipse', { cx: sx - 30, cy: sy + 72, rx: 13, ry: 6, ...FILL(INK) }, seat);
    D.el('ellipse', { cx: sx + 26, cy: sy + 72, rx: 13, ry: 6, ...FILL(INK) }, seat);
    const b = figure(seat, { x: sx, y: sy - 124 * S, s: S, pose: 'sit', arms: 'open', ...LOOK, eyes: 'closed', mouth: 'grin', brows: 'annoyed' });
    tl.fromTo(seat, { opacity: 0, y: -60 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.in' }, 2.25);
    tl.to(inner, { scaleY: 0.32, scaleX: 1.14, transformOrigin: '50% 100%', duration: 0.35, ease: 'power2.in' }, 2.25);
    // the bounce: he goes up, the lid and the file go down with him, the sides bulge
    for (let k = 0; k < 4; k++) {
      const t = 2.7 + k * 0.32;
      tl.to(seat, { y: -22, duration: 0.14, ease: 'power1.out' }, t);
      tl.to(seat, { y: 6, duration: 0.14, ease: 'power1.in' }, t + 0.14);
      tl.to(lid, { y: 6, duration: 0.08, yoyo: true, repeat: 1 }, t + 0.24);
      tl.to(frame, { attr: { x: TX - 6 - k * 3, width: TW + 12 + k * 6 }, duration: 0.1, yoyo: true, repeat: 1 }, t + 0.24);
    }
    // sections squeeze out of both sides
    const sec = ['## Vipps', '## Release', '## Design', '## Gamle notater'];
    const outs = sec.map((s, k) => {
      const st = strip(g, s);
      const left = k % 2 === 0, y = 470 + k * 44;
      tl.fromTo(st, { x: left ? TX + 20 : TX + TW - 120, y, opacity: 0 }, { x: left ? TX - 110 - k * 6 : TX + TW + 4, opacity: 1, rotation: left ? -6 : 7, duration: 0.3, ease: 'back.out(2)' }, 2.9 + k * 0.25);
      return st;
    });
    meter(0, 243, 2.6, 1.4);
    refuse(4.1);
    // BANG: the lid flies open, he is thrown off, the file springs up, the strips fly
    tl.to(lid, { rotation: -100, svgOrigin: `${TX + 8} ${TY + 20}`, duration: 0.35, ease: 'back.out(2)' }, 4.4);
    tl.to(seat, { y: -260, x: -180, rotation: -40, opacity: 0, duration: 0.5, ease: 'power2.out' }, 4.4);
    tl.to(inner, { scaleY: 1.1, scaleX: 1, duration: 0.4, ease: 'elastic.out(1, 0.4)' }, 4.4);
    const land = [[800, -8], [1060, 6], [880, -4], [1250, 9]]; // on the floor, clear of Nikita and the corner box
    outs.forEach((st, k) => tl.to(st, { y: FLOOR - 16, x: land[k][0], rotation: land[k][1], duration: 0.8, ease: 'bounce.out' }, 4.45 + k * 0.05));
    const c = nik(700, 'down', { eyes: 'wide', mouth: 'frown', brows: 'raised' });
    show(c, 4.9, 0.15);
    // "## Gamle notater" lands on his head
    const hat = strip(g, '## Gamle notater');
    tl.fromTo(hat, { x: 900, y: 120, rotation: 50, opacity: 0 }, { x: 650, y: NECK - 112 * S, rotation: -8, opacity: 1, duration: 0.7, ease: 'bounce.out' }, 5.0);
    tl.to(lid, { rotation: 0, svgOrigin: `${TX + 8} ${TY + 20}`, duration: 0.3 }, 6.0);
    payoff(6.1, c, 700, [doc, ...outs, hat]);
    Object.assign(parts, { f: c });
  }

  if (v === 'sofa') {
    // carried overhead like a sofa through a door that is too small
    const carry = D.g(g, { 'data-overlap-ok': '' });
    const sofaG = D.g(carry, { 'data-picture': '' }); // a prop: it lands on him on purpose
    const sofa = D.g(sofaG);
    const SW = 520, SH = 150, SX = 700 - SW / 2, SY = NECK - 124 * S - SH + 6;
    D.el('rect', { x: SX + 20, y: SY, width: SW - 40, height: 80, rx: 18, ...FILL('#9a4a22') }, sofa);
    D.el('rect', { x: SX, y: SY + 50, width: 70, height: 100, rx: 22, ...FILL('#8a4020') }, sofa);
    D.el('rect', { x: SX + SW - 70, y: SY + 50, width: 70, height: 100, rx: 22, ...FILL('#8a4020') }, sofa);
    D.el('rect', { x: SX + 50, y: SY + 74, width: SW - 100, height: 60, rx: 12, ...FILL('#b5592a') }, sofa);
    D.text(sofa, SX + SW / 2, SY + 46, 'CLAUDE.md · 240k', 'sf', { 'text-anchor': 'middle', style: 'font: 800 24px var(--font-display); fill: #fff3e3' });
    const a = figure(carry, { x: 700, y: NECK, s: S, pose: 'stand', arms: 'up', ...LOOK, mouth: 'grin', brows: 'annoyed' });
    tl.fromTo(carry, { x: -260, opacity: 0 }, { x: 0, opacity: 1, duration: 1.0, ease: 'power1.out' }, 0.3);
    tl.to(carry, { y: -6, duration: 0.12, yoyo: true, repeat: 7 }, 0.3);
    // into the door: the end hits the terminal, bump
    tl.to(carry, { x: 130, duration: 0.5, ease: 'power2.in' }, 1.5);
    tl.to(carry, { x: 100, duration: 0.25, ease: 'back.out(3)' }, 2.0);
    tl.to(term, { x: 8, duration: 0.05, yoyo: true, repeat: 5 }, 2.0);
    // PIVOT!
    const bub = D.g(g, { 'data-unit': '' });
    D.el('rect', { x: 560, y: 150, width: 150, height: 56, rx: 18, style: 'fill: #fff3e3; stroke: #1a120c', 'stroke-width': 2.5, 'data-body': '' }, bub);
    D.p(bub, 'M640 206 L650 226 L664 206', '', { style: 'fill: #fff3e3; stroke: #1a120c', 'stroke-width': 2.5 });
    D.text(bub, 635, 188, 'PIVOT!', 'pv', { 'text-anchor': 'middle', style: `font: 800 28px var(--font-display); fill: ${INK}` });
    tl.fromTo(bub, { opacity: 0, scale: 0.6, transformOrigin: '50% 100%' }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(3)' }, 2.3);
    tl.to(sofaG, { rotation: -80, transformOrigin: '50% 50%', duration: 0.6, ease: 'power2.inOut' }, 2.5);
    tl.to(bub, { opacity: 0, duration: 0.3 }, 3.2);
    // and again, standing up: half in, stuck; the terminal bulges, the meter runs over
    tl.to(carry, { x: 300, duration: 0.6, ease: 'power2.in' }, 3.2);
    tl.to(frame, { attr: { x: TX - 10, width: TW + 20 }, duration: 0.12, yoyo: true, repeat: 5 }, 3.75);
    tl.to(carry, { x: 290, duration: 0.06, yoyo: true, repeat: 7 }, 3.8);
    meter(0, 243, 3.4, 1.0);
    // it tips back and lands on him: he is squashed flat under the sofa
    tl.to(sofaG, { rotation: 10, transformOrigin: '50% 50%', y: 210, duration: 0.45, ease: 'bounce.out' }, 4.7);
    refuse(4.9);
    tl.to(a.root, { scaleY: 0.45, transformOrigin: '50% 100%', duration: 0.3, ease: 'power3.in' }, 4.75);
    a.expr(tl, { eyes: 'closed', mouth: 'frown', brows: 'tired' }, 4.8);
    // /compact: the sofa shrinks to a footstool, he pops back up
    tl.to(sofaG, { scale: 0, opacity: 0, transformOrigin: '50% 100%', duration: 0.6, ease: 'power2.in' }, 6.3);
    tl.to(a.root, { scaleY: 1, transformOrigin: '50% 100%', duration: 0.5, ease: 'elastic.out(1, 0.5)' }, 6.7);
    a.expr(tl, { eyes: 'wide', mouth: 'neutral', brows: 'raised' }, 6.7);
    tl.to(carry, { x: 0, duration: 0.6, ease: 'power2.inOut' }, 7.1); // he steps back from the terminal
    payoff(6.2, a, 700, []);
    Object.assign(parts, { f: a });
  }

  if (v === 'vacuum') {
    // vacuum-packed small enough to fit, shoved in, and the bag bursts back to full size
    const a = nik(640, 'push');
    show(a, 0.4);
    const bag = D.g(g, { 'data-unit': '', 'data-overlap-ok': '' });
    const inner = D.g(bag);
    sheet(inner, 220, 280);
    const film = D.el('rect', { x: -10, y: -10, width: 240, height: 300, rx: 16, style: 'fill: rgba(191,228,239,.18); stroke: #bfe4ef', 'stroke-width': 2.5, 'data-bg': '' }, inner);
    tl.fromTo(bag, { x: 740, y: FLOOR - 300, opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.5);
    // the vacuum: a canister on the floor, the hose to the bag
    const vac = D.g(g, { 'data-unit': '' });
    D.el('rect', { x: 468, y: FLOOR - 56, width: 86, height: 50, rx: 18, ...FILL('#c4405e') }, vac);
    D.el('circle', { cx: 486, cy: FLOOR - 4, r: 7, ...FILL(INK) }, vac);
    D.el('circle', { cx: 536, cy: FLOOR - 4, r: 7, ...FILL(INK) }, vac);
    const hose = D.p(vac, `M554 ${FLOOR - 40} C620 ${FLOOR - 30} 700 ${FLOOR - 40} 740 ${FLOOR - 150}`, '', { style: 'fill: none; stroke: #2b1e16', 'stroke-width': 9, 'stroke-linecap': 'round' });
    tl.fromTo(vac, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.6);
    // whoosh: the bag shrinks and wrinkles, the size tag drops
    tl.to(vac, { x: 2, duration: 0.04, yoyo: true, repeat: 21 }, 1.2);
    tl.to(inner, { scale: 0.42, transformOrigin: '0% 100%', duration: 1.0, ease: 'power2.inOut' }, 1.3);
    tl.to(film, { attr: { rx: 40 }, duration: 1.0 }, 1.3);
    tl.to(hose, { opacity: 0, duration: 0.2 }, 2.4);
    tl.to(vac, { opacity: 0.35, duration: 0.3 }, 2.4);
    // small enough: in it goes, and it fits (for a moment)
    tl.to(bag, { x: TX + 160, y: 630 - 280, duration: 0.6, ease: 'power2.inOut' }, 2.6);
    meter(0, 120, 2.9, 0.4);
    // BANG: the bag bursts, the file springs back to full size and the terminal spits it out at him
    tl.to(inner, { scale: 1, transformOrigin: '0% 100%', duration: 0.3, ease: 'back.out(3)' }, 3.6);
    tl.to(film, { opacity: 0, duration: 0.1 }, 3.6);
    tl.to(frame, { attr: { x: TX - 14, width: TW + 28, y: TY - 10, height: TH + 20 }, duration: 0.15, yoyo: true, repeat: 3 }, 3.6);
    meter(120, 243, 3.6, 0.3);
    tl.to(bag, { x: 730, y: FLOOR - 280, rotation: -14, duration: 0.45, ease: 'power2.in' }, 3.95);
    // it hits him and knocks him back
    tl.to(a.root, { x: -24, rotation: -20, transformOrigin: '50% 100%', duration: 0.25, ease: 'power2.out' }, 4.35);
    a.expr(tl, { eyes: 'wide', mouth: 'frown', brows: 'raised' }, 4.35);
    refuse(4.4);
    tl.to(a.root, { x: 0, rotation: 0, duration: 0.5, ease: 'power2.inOut' }, 5.0);
    payoff(5.6, a, 640, [bag, vac]);
    Object.assign(parts, { f: a });
  }

  if (v === 'stomp') {
    // stamped flat in the terminal: the meter overflows and drips, then it springs back up
    const stack = D.g(g, { 'data-unit': '', 'data-overlap-ok': '' });
    const inner = D.g(stack);
    for (let k = 0; k < 4; k++) D.el('rect', { x: TX + 50 + (k % 2) * 8, y: 512 + k * 26, width: TW - 100, height: 24, rx: 4, style: `fill: #fff3e3; stroke: ${INK}`, 'stroke-width': 2 }, inner);
    D.text(inner, TX + TW / 2, 530, 'CLAUDE.md · 240k', 'sk', { 'text-anchor': 'middle', style: `font: 800 16px var(--font-display); fill: ${INK}` });
    tl.fromTo(stack, { y: -400, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'bounce.out' }, 0.9);
    const a = nik(760, 'down');
    show(a, 0.4);
    // he climbs on top (a cut), and stamps
    hide(a, 1.7);
    const top = figure(g, { x: TX + TW / 2, y: 512 - 252 * S, s: S, pose: 'stand', arms: 'open', ...LOOK, mouth: 'grin', brows: 'annoyed' });
    gsap.set(top.root, { opacity: 0 });
    tl.to(top.root, { opacity: 1, duration: 0.2 }, 1.8);
    for (let k = 0; k < 4; k++) {
      const t = 2.1 + k * 0.42;
      tl.to(top.root, { y: -60, duration: 0.18, ease: 'power2.out' }, t);
      tl.to(top.root, { y: 10 + k * 8, duration: 0.16, ease: 'power3.in' }, t + 0.18);
      tl.to(inner, { scaleY: 0.9 - k * 0.08, transformOrigin: '50% 100%', duration: 0.1, ease: 'power3.in' }, t + 0.3);
      tl.to(frame, { attr: { x: TX - 8 - k * 5, width: TW + 16 + k * 10 }, duration: 0.1, yoyo: true, repeat: 1 }, t + 0.32);
    }
    meter(0, 262, 2.2, 1.7);
    // over the top: the meter drips onto the floor
    const drips = D.g(g, { 'data-bg': '' });
    const puddle = D.el('ellipse', { cx: TX + TW + 6, cy: FLOOR - 2, rx: 0, ry: 0, style: 'fill: #ff6f9c', opacity: 0.85 }, drips);
    for (let k = 0; k < 6; k++) {
      const d = D.el('circle', { cx: TX + TW + 6, cy: 660, r: 5, style: 'fill: #ff6f9c', opacity: 0 }, drips);
      tl.fromTo(d, { attr: { cy: 668 }, opacity: 1 }, { attr: { cy: FLOOR - 4 }, duration: 0.45, ease: 'power2.in' }, 3.6 + k * 0.22);
      tl.to(d, { opacity: 0, duration: 0.05 }, 4.05 + k * 0.22);
    }
    tl.to(puddle, { attr: { rx: 40, ry: 7 }, duration: 1.3 }, 4.0);
    refuse(5.0); // after he is thrown off, so nothing covers it
    // it springs back up and launches him off
    tl.to(inner, { scaleY: 1.2, transformOrigin: '50% 100%', duration: 0.3, ease: 'back.out(3)' }, 4.7);
    tl.to(top.root, { y: -300, x: -320, rotation: -60, opacity: 0, duration: 0.55, ease: 'power2.out' }, 4.7);
    const c = nik(700, 'down', { eyes: 'wide', mouth: 'frown', brows: 'raised' });
    show(c, 5.2, 0.15);
    payoff(6.0, c, 700, [stack]);
    tl.to(puddle, { opacity: 0, duration: 0.6 }, 6.6);
    Object.assign(parts, { f: c });
  }
  return parts;
}
