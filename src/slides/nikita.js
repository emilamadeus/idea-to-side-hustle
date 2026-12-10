import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { figure } from '../engine/characters.js';

/*
  Nikita and the CLAUDE.md that does not fit (11 md-files, step 3), one continuous take: he carries
  the file overhead and rams it sideways into the terminal; PIVOT!; on end it jams half in; forced in,
  it lies too wide for the window; he jumps on the file, each landing squashing it, and the API
  refuses; the lid bursts and the spring shoots him out. Then Claude compacts: its ✻ draws a hose and
  a basket, a nozzle takes the file's important sections down the hose into the basket, and a small
  CLAUDE.md is left inside the terminal. The terminal shows what Claude Code really shows: the
  startup warning about a large CLAUDE.md, the prompt, and the API's refusal.

  Layout (svg units; the desk, chat and file tree step aside for this step, the case list stays):
    Nikita    stands on the floor (y 780), x 560–1000, clear of the case list (x 80–520)
    terminal  x 1000–1440, y 290–690: title bar y 290–330, lines y 362–582, meter y 642–666
    basket    x 780–980 on the floor, after the spring
*/

// Nikita as he looks: short dark hair swept back, a short dark beard going grey on the chin, an open
// black zip hoodie over a grey T-shirt
const LOOK = { hair: 'swept', hairColor: '#2e231c', beard: '#33271f', beardGrey: '#7d756d', skin: '#e8bf9c', outfit: 'blazer', color: '#2a3d68', pants: '#4f74a6', slim: true }; // a blue suit jacket, white shirt, blue jeans
const S = 0.7, FLOOR = 780, NECK = FLOOR - 252 * S; // a standing figure's neck, feet on the floor
const TX = 1000, TY = 290, TW = 440, TH = 400;
const INK = '#1a120c';

export function nikitaScene(tl, svg) {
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

  const parts = { g, term };

  {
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
  }

  return parts;
}
