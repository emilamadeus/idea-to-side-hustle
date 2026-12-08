import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { relaySend, relayState } from '../engine/relay.js';
import { defs, glow, lit, burst as rawBurst, slam, coin, card3d, floor } from '../engine/juice.js';

// juice.burst's ring renders at full opacity from the moment it is built (its fromTo renders
// immediately); hide it until the burst goes off
const burst = (tl, parent, x, y, at, o) => { const g = rawBurst(tl, parent, x, y, at, o); gsap.set(g.children[1], { opacity: 0 }); return g; };

/*
  The evening's awards, from what the room did on its phones tonight: who joined first, the
  fastest bug finder, the shop's orders, the arena's winner. Nothing is staged: an award nobody
  earned stays empty.
    0. Seven medals unroll from a brass rail on their ribbons and swing to rest, face down: a dark
       medal with a question mark, the award's name and what it is for.
    1. The relay works out the winners. An award show, one medal at a time: the follow spot swings
       to the medal, a drumroll (the medal trembles harder and harder, rings of light close in),
       then the reveal: it flips to gold with weight, confetti goes off, the winner's name slams in
       under it in their colour, and that column's own light stays on. Under the medals the
       medal table re-sorts after every award (a chip per winner, a gold coin with their count;
       a chip that climbs lifts out of the row and drops into its place; the leader wears a gold
       rim). The last award gets the longest drumroll and the biggest burst; then the leader's
       chip takes a bow. The winners' phones light up gold.

  Layout zones (svg units):
    tip      x 80–540, y 110–240
    spot     apex (800, -80), swings over the columns (background)
    rail     y 286, x 80–1520 (background)
    medals   seven columns 206 wide, centres x 183 … 1417; ribbon y 286–392, medal centre y 448 (r 56)
    words    title y 560, name y 612, detail y 648 (each column 186 wide)
    table    step 1: chips y 704–744, x 80–1140; a chip that climbs lifts to y 662 while it passes
*/

const AWARDS = [
  ['Først inne', 'Først til å bli med'],
  ['Stolte på AI-en', '👍 til «Alt fungerer»'],
  ['Skarpeste øye', 'Fant feilen raskest'],
  ['Første kunde', 'Første bestilling'],
  ['Lengst unna', 'Lengst fra lageret'],
  ['Mest ved', 'Flest sekker'],
  ['Sist igjen', 'Vant arenaen'],
];
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const RAIL = 286, MY = 448, MR = 56;
const COL = 1440 / 7; // seven columns across the rail
const cxOf = (k) => 80 + COL * (k + 0.5);
const INK = '#1a120c';
const APEX = [800, -80];
const TY = 704, TH = 40, TW = 146, TG = 10, TX = 80; // the medal table

export default {
  id: 'awards',
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: 'Dagens priser',
  steps: 2,
  notes: [
    'Prisene kommer fra det salen faktisk gjorde i dag.',
    'Medaljene snus. Vinnerne får beskjed på telefonen, og kortet står til vi går videre.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Salen</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Dagens <em>priser</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 800, cy: 470 });
    const tip = ctx.$('.tip');
    let P = {};

    // ---------- the art ----------
    // a ribbon: two lit straps from the rail to the medal; dark until it is won, then orange and gold
    const ribbon = (g, cx, won) => {
      [[-1, '#ff5a1f'], [1, '#ffb25e']].forEach(([side, fill]) => {
        const x0 = cx + side * 34, x1 = cx + side * 6;
        const d = `M${x0 - 11} ${RAIL} L${x0 + 11} ${RAIL} L${x1 + 9} ${MY - MR + 6} L${x1 - 9} ${MY - MR + 6} Z`;
        D.p(g, d, '', { style: `fill: ${lit(svg, won ? fill : '#4a3626', { dir: 'h', hi: 0.35, lo: 0.45 })}; stroke: ${INK}; stroke-linejoin: round`, 'stroke-width': 2.5 });
        // a centre stripe, like a real medal ribbon
        D.p(g, `M${x0} ${RAIL + 2} L${x1} ${MY - MR + 4}`, '', { style: `fill: none; stroke: ${won ? '#fff3c0' : '#5e4732'}; stroke-width: 3; opacity: ${won ? 0.75 : 0.6}` });
      });
    };
    // the medal: face down (dark bronze, a question mark pressed in), gold with a star, or blank
    const medal = (g, cx, state) => {
      const k = defs(svg);
      // the slab under it gives the disc its thickness
      D.el('circle', { cx, cy: MY + 6, r: MR, style: `fill: ${state === 'won' ? '#8a4a08' : '#120c08'}; stroke: ${INK}; stroke-width: 3` }, g);
      if (state === 'won') {
        D.el('circle', { cx, cy: MY, r: MR, style: `fill: ${k.coin}; stroke: #5a2600; stroke-width: 3.5` }, g);
        D.el('circle', { cx, cy: MY, r: MR - 13, style: 'fill: none; stroke: rgba(138,60,6,.6); stroke-width: 3' }, g);
        const s = 1.55;
        const star = [[0, -15], [5, -5], [16, -4], [8, 4], [10, 15], [0, 9], [-10, 15], [-8, 4], [-16, -4], [-5, -5]]
          .map(([x, y], i) => `${i ? 'L' : 'M'}${cx + x * s} ${MY + y * s}`).join(' ') + 'Z';
        D.p(g, star, '', { style: `fill: ${k.gold}; stroke: #7a3a00; stroke-linejoin: round; stroke-width: 2.5` });
      } else {
        D.el('circle', { cx, cy: MY, r: MR, style: `fill: ${lit(svg, state === 'none' ? '#2c241e' : '#4a3524', { hi: 0.3, lo: 0.5 })}; stroke: #6b5a48; stroke-width: 3` }, g);
        D.el('circle', { cx, cy: MY, r: MR - 14, style: 'fill: none; stroke: #6b5a48; stroke-dasharray: 4 6; stroke-width: 2' }, g);
        // pressed in: a dark edge above, a light one below
        D.text(g, cx, MY + 14, state === 'none' ? '–' : '?', 'mq', { 'text-anchor': 'middle', style: 'font: 800 46px var(--font-display); fill: #8a7560; filter: drop-shadow(0 -2px 0 #120c08) drop-shadow(0 2px 0 #7a6450)' });
      }
      // the glossy sheen of polished metal
      D.el('ellipse', { cx: cx - 14, cy: MY - 26, rx: 30, ry: 13, transform: `rotate(-24 ${cx - 14} ${MY - 26})`, style: `fill: ${k.sheen}; opacity: ${state === 'won' ? 1 : 0.5}` }, g);
      D.p(g, `M${cx - 40} ${MY - 14} A42 42 0 0 1 ${cx - 16} ${MY - 40}`, '', { style: `fill: none; stroke: #fff8d8; stroke-linecap: round; opacity: ${state === 'won' ? 0.9 : 0.18}`, 'stroke-width': 4 });
    };

    const personOf = (a) => {
      const id = a?.voter ? String(a.voter).slice(0, 6) : null;
      return (id && (relayState.people || []).find((q) => q.id === id)) || null;
    };
    const colorOf = (a) => { const p = personOf(a); return p ? DOT[(p.n - 1) % DOT.length] : '#fff3e3'; };
    const keyOf = (a) => (a?.voter ? String(a.voter).slice(0, 6) : `n:${a?.name}`);
    const fit = (str, px, w) => Math.min(px, Math.floor((w / Math.max(1, String(str).length)) * 1.85));

    const build = () => {
      const k = defs(svg);
      // the follow spot, far up in the rig; it swings to each medal in turn
      P.spot = D.g(svg, { 'data-bg': '', opacity: 0 });
      const sg = D.el('linearGradient', { id: 'awd-spot', x1: 0, y1: 0, x2: 0, y2: 1 }, P.spot);
      D.el('stop', { offset: 0, 'stop-color': '#fff3d0', 'stop-opacity': 0 }, sg);
      D.el('stop', { offset: 0.45, 'stop-color': '#ffe9b8', 'stop-opacity': 0.1 }, sg);
      D.el('stop', { offset: 0.85, 'stop-color': '#ffd23f', 'stop-opacity': 0.2 }, sg);
      D.el('stop', { offset: 1, 'stop-color': '#ffd23f', 'stop-opacity': 0 }, sg);
      const L = MY + 300 - APEX[1];
      D.p(P.spot, `M${APEX[0] - 8} ${APEX[1]} L${APEX[0] + 8} ${APEX[1]} L${APEX[0] + 120} ${APEX[1] + L} L${APEX[0] - 120} ${APEX[1] + L} Z`, '', { style: 'fill: url(#awd-spot)' });
      P.pool = D.el('ellipse', { cx: 800, cy: 676, rx: 120, ry: 16, style: `fill: ${k.ray}`, opacity: 0, 'data-bg': '' }, svg);
      // the brass rail and its end caps
      const bg = D.g(svg, { 'data-bg': '' });
      P.rail = D.g(bg);
      D.el('rect', { x: 80, y: RAIL - 6, width: 1440, height: 12, rx: 6, style: `fill: ${lit(svg, '#c9ad92', { hi: 0.55, lo: 0.55 })}; stroke: ${INK}; stroke-width: 2.5` }, P.rail);
      D.el('rect', { x: 92, y: RAIL - 4, width: 1416, height: 3, rx: 1.5, style: 'fill: #fff3e3; opacity: .45' }, P.rail);
      [80, 1520].forEach((x) => D.el('circle', { cx: x, cy: RAIL, r: 11, style: `fill: ${lit(svg, '#c9ad92')}; stroke: ${INK}; stroke-width: 2.5` }, P.rail));
      P.light = D.g(svg, { 'data-bg': '' });
      P.cols = AWARDS.map(([title, what], j) => {
        const cx = cxOf(j);
        const col = { k: j, cx };
        // the column's own light, which stays on once its medal is won (behind everything else in it)
        const lg = D.g(P.light, { opacity: 0 });
        const grad = D.el('linearGradient', { id: `awd-l${j}`, x1: 0, y1: 0, x2: 0, y2: 1 }, lg);
        D.el('stop', { offset: 0, 'stop-color': '#ffd23f', 'stop-opacity': 0.0 }, grad);
        D.el('stop', { offset: 0.35, 'stop-color': '#ffd23f', 'stop-opacity': 0.17 }, grad);
        D.el('stop', { offset: 1, 'stop-color': '#ffd23f', 'stop-opacity': 0 }, grad);
        D.p(lg, `M${cx - 30} ${RAIL} L${cx + 30} ${RAIL} L${cx + 112} 690 L${cx - 112} 690 Z`, '', { style: `fill: url(#awd-l${j})` });
        floor(lg, cx, 676, 90);
        col.light = lg;
        // ribbon and medal hang together from the rail, so they swing together
        col.hang = D.g(svg);
        col.rib = D.g(col.hang, { 'data-bg': '' }); ribbon(col.rib, cx, false);
        col.med = D.g(col.hang, { 'data-unit': '' }); medal(col.med, cx, 'down');
        D.el('circle', { cx, cy: RAIL, r: 6, style: `fill: ${lit(svg, '#c9ad92')}; stroke: ${INK}; stroke-width: 2` }, D.g(col.hang, { 'data-bg': '' }));
        // the drumroll's rings of light, closing in on the medal
        col.rings = [0, 1, 2].map(() => D.el('circle', { cx, cy: MY, r: MR + 60, opacity: 0, 'data-bg': '', style: 'fill: none; stroke: #ffd23f; stroke-width: 3' }, svg));
        col.words = D.g(svg, { 'data-unit': '' });
        D.text(col.words, cx, 560, title.toUpperCase(), 'at', { 'text-anchor': 'middle', style: 'font: 700 15px var(--font-mono); letter-spacing: .12em; fill: var(--accent-2)' });
        col.what = D.text(col.words, cx, 600, what, 'aw', { 'text-anchor': 'middle', style: 'font: 600 17px var(--font-display); fill: var(--muted)' });
        return col;
      });
      P.table = D.g(svg);
      P.chips = new Map(); // winner key → { g, face, coinG, n, first, slot }
    };

    // ---------- the medal table ----------
    const chip = (a, order) => {
      const g = D.g(P.table, { 'data-unit': '' });
      const c = card3d(g, 0, 0, TW, TH, { color: '#6b5a48', rx: 20, depth: 6, glow: 0, unit: false, stroke: 3 });
      const color = colorOf(a);
      D.el('circle', { cx: 22, cy: TH / 2, r: 9, style: `fill: ${color}; stroke: ${INK}; stroke-width: 2.5` }, g);
      const name = String(a.name || 'Gjest');
      const short = name.length > 9 ? name.slice(0, 8) + '…' : name;
      D.text(g, 38, TH / 2 + 6, short, 'cn', { style: `font: 800 ${fit(short, 18, 66)}px var(--font-display); fill: ${color}` });
      return { g, face: c.face, coinG: D.g(g), n: 0, first: order, slot: -1 };
    };
    const setCoin = (it, n = it.n) => { it.coinG.innerHTML = ''; coin(it.coinG, TW - 22, TH / 2, 14, String(n)); };
    const slotX = (s) => TX + s * (TW + TG);
    const ranked = () => [...(P.chips?.values() || [])].sort((a, b) => b.n - a.n || a.first - b.first);
    const rimOf = (it, lead) => { it.face.style.stroke = lead ? '#ffd23f' : '#6b5a48'; it.face.style.filter = lead ? 'drop-shadow(0 0 14px #ffd23f88)' : ''; };
    // re-sort: a chip that climbs lifts out of the row, passes over the others and drops in;
    // the rest slide along the row; the leader gets a gold rim
    const resort = (tl, at, animate) => {
      ranked().forEach((it, s) => {
        const x = slotX(s), lead = s === 0 && it.n > 0;
        if (!animate || it.slot < 0) { gsap.set(it.g, { x, y: TY }); rimOf(it, lead); }
        else {
          if (it.slot !== s && s < it.slot) {
            tl.to(it.g, { y: TY - 42, duration: 0.25, ease: 'power2.out' }, at);
            tl.to(it.g, { x, duration: 0.5, ease: 'power3.inOut' }, at + 0.2);
            tl.to(it.g, { y: TY, duration: 0.4, ease: 'bounce.out' }, at + 0.7);
          } else if (it.slot !== s) tl.to(it.g, { x, duration: 0.5, ease: 'power3.inOut' }, at + 0.2);
          tl.call(() => rimOf(it, lead), null, at + 0.7);
        }
        it.slot = s;
      });
    };
    const award = (tl, a, at, animate) => {
      const key = keyOf(a);
      let it = P.chips.get(key);
      const fresh = !it;
      if (fresh) { it = chip(a, P.chips.size); P.chips.set(key, it); }
      it.n += 1;
      if (!animate) { setCoin(it); return; }
      const n = it.n; // later beats may count on before this one's coin turns
      if (fresh) {
        // a new chip grows in at its place in the table, after the others have made room
        gsap.set(it.g, { x: slotX(ranked().indexOf(it)), y: TY, opacity: 0 });
        tl.call(() => setCoin(it, n), null, at);
        tl.fromTo(it.g, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, transformOrigin: '50% 50%', duration: 0.6, ease: 'elastic.out(1, 0.5)', immediateRender: false }, at + 0.6);
      } else {
        // one more medal: the coin bumps
        tl.call(() => setCoin(it, n), null, at + 0.15);
        tl.fromTo(it.coinG, { scale: 1.8, transformOrigin: '50% 50%' }, { scale: 1, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(3)', immediateRender: false }, at + 0.15);
      }
      resort(tl, at, true);
    };

    // ---------- one award ----------
    const reveal = (tl, col, a, at, animate, { last = false, first = false } = {}) => {
      const won = !!a;
      const turn = () => {
        col.med.innerHTML = ''; medal(col.med, col.cx, won ? 'won' : 'none');
        if (won) { col.rib.innerHTML = ''; ribbon(col.rib, col.cx, true); }
        col.what.remove();
        if (won) {
          const name = String(a.name || 'Gjest');
          col.name = D.text(col.words, col.cx, 612, name, 'an', { 'text-anchor': 'middle', style: `font: 800 ${fit(name, 36, COL - 20)}px var(--font-display); letter-spacing: -.02em; fill: ${colorOf(a)}; stroke: ${INK}; stroke-width: 5px; paint-order: stroke fill; stroke-linejoin: round` });
          const det = String(a.detail || '').slice(0, 28);
          if (det) col.det = D.text(col.words, col.cx, 648, det, 'ad', { 'text-anchor': 'middle', style: `font: 700 ${fit(det, 14, COL - 20)}px var(--font-mono); fill: var(--muted)` });
        } else {
          col.name = D.text(col.words, col.cx, 612, 'Ingen', 'an', { 'text-anchor': 'middle', style: 'font: 800 28px var(--font-display); fill: var(--muted)' });
        }
      };
      if (!animate) {
        turn();
        if (won) { gsap.set(col.light, { opacity: 1 }); award(tl, a, 0, false); }
        return;
      }
      const cx = col.cx;
      const angle = (x) => -Math.atan2(x - APEX[0], MY - APEX[1]) * 180 / Math.PI;
      // the follow spot swings over from the last medal
      if (first) tl.fromTo(P.spot, { opacity: 0, rotation: angle(cx) * 0.4, svgOrigin: `${APEX[0]} ${APEX[1]}` }, { opacity: 1, rotation: angle(cx), svgOrigin: `${APEX[0]} ${APEX[1]}`, duration: 0.7, ease: 'power3.out' }, at);
      else tl.to(P.spot, { rotation: angle(cx), svgOrigin: `${APEX[0]} ${APEX[1]}`, duration: 0.55, ease: 'back.inOut(1.4)' }, at);
      tl.to(P.pool, { attr: { cx }, opacity: 1, duration: 0.55, ease: 'power3.inOut' }, at);
      // drumroll: the medal trembles harder and harder, rings of light close in
      const roll = last ? 1.5 : 0.9, t0 = at + 0.45;
      const amps = last ? [1, 1.5, 2, 2.5, 3, 3.5, 4.5, 5.5, 6.5, 7.5] : [1, 1.6, 2.4, 3.2, 4.2, 5.2];
      const per = roll / amps.length;
      amps.forEach((A, n) => tl.to(col.hang, { rotation: n % 2 ? -A : A, svgOrigin: `${cx} ${RAIL}`, duration: per, ease: 'sine.inOut' }, t0 + n * per));
      col.rings.forEach((r, n) => tl.fromTo(r, { attr: { r: MR + 80 }, opacity: 0 }, { attr: { r: MR + 4 }, opacity: 0.85, duration: roll * 0.55, ease: 'power2.in', immediateRender: false }, t0 + n * roll * 0.2));
      tl.to(col.rings, { opacity: 0, duration: 0.1 }, t0 + roll);
      const hit = t0 + roll;
      // the reveal: it stops dead, flips with weight, and turns over at the edge
      tl.to(col.hang, { rotation: 0, svgOrigin: `${cx} ${RAIL}`, duration: 0.1, ease: 'power2.out' }, hit - 0.06);
      tl.to(col.med, { scaleX: 0, scaleY: 1.12, svgOrigin: `${cx} ${MY}`, duration: 0.16, ease: 'power2.in' }, hit);
      tl.call(turn, null, hit + 0.16);
      tl.fromTo(col.med, { scaleX: 0, scaleY: 1.12, svgOrigin: `${cx} ${MY}` }, { scaleX: 1, scaleY: 1, svgOrigin: `${cx} ${MY}`, duration: 0.6, ease: 'elastic.out(1, 0.45)', immediateRender: false }, hit + 0.16);
      if (won) {
        tl.fromTo(col.hang, { y: -12 }, { y: 0, duration: 0.55, ease: 'bounce.out', immediateRender: false }, hit + 0.16);
        tl.to(col.light, { opacity: 1, duration: 0.4 }, hit + 0.1);
        tl.to(P.pool, { opacity: 0, duration: 0.4 }, hit + 0.3);
        burst(tl, svg, cx, MY, hit + 0.2, last ? { n: 48, spread: 460, coins: 8, party: true } : { n: 28, spread: 300, coins: 3, party: true });
        tl.call(() => D.milestone(last ? 1.4 : 0.9), null, hit + 0.2);
        // the name lands hard; the column shakes on the hit
        tl.call(() => {
          if (!col.name?.isConnected) return;
          const t3 = gsap.timeline();
          slam(t3, col.name, cx, 600, 0, { from: 2.2, shake: col.words, burst: null, milestone: 0 });
          if (col.det) t3.fromTo(col.det, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.45);
          ctx.track(t3);
        }, null, hit + 0.17);
        award(tl, a, hit + 0.55, true);
      } else {
        // nobody: it turns to a dull blank, and sags
        tl.to(P.pool, { opacity: 0, duration: 0.4 }, hit + 0.2);
        tl.fromTo(col.words, { opacity: 0.2, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', immediateRender: false }, hit + 0.25);
        tl.to(col.hang, { rotation: 3, svgOrigin: `${cx} ${RAIL}`, duration: 0.35, ease: 'power2.out', yoyo: true, repeat: 1 }, hit + 0.3);
      }
    };

    const winner = (k) => (relayState.awards || []).find((a) => a.title === AWARDS[k][0]) || null;
    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };
    const play = (i, instant) => {
      const tl = gsap.timeline();
      const live = !instant && !ctx.deck?.instant;
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        build();
        tl.fromTo(P.rail, { scaleX: 0, svgOrigin: `800 ${RAIL}` }, { scaleX: 1, svgOrigin: `800 ${RAIL}`, duration: 0.7, ease: 'power3.out' }, 0.2);
        // each medal unrolls on its ribbon, drops, and swings to rest
        P.cols.forEach((c, k) => {
          const at = 0.5 + k * 0.11;
          tl.fromTo(c.hang, { scaleY: 0.15, opacity: 0, svgOrigin: `${c.cx} ${RAIL}` }, { scaleY: 1, opacity: 1, svgOrigin: `${c.cx} ${RAIL}`, duration: 0.55, ease: 'back.out(2.2)' }, at);
          tl.fromTo(c.hang, { rotation: k % 2 ? -14 : 14, svgOrigin: `${c.cx} ${RAIL}` }, { rotation: 0, svgOrigin: `${c.cx} ${RAIL}`, duration: 2.2, ease: 'elastic.out(1, 0.25)', immediateRender: false }, at + 0.25);
          tl.fromTo(c.words, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, at + 0.45);
        });
      }
      if (i === 1) {
        if (live) relayState.awards = null;
        tl.call(() => relaySend({ type: 'awards' }, live), null, 0);
        if (instant) {
          P.cols.forEach((c, k) => reveal(tl, c, winner(k), 0, false));
          resort(tl, 0, false);
          return tl;
        }
        // the winners arrive from the relay within a moment; each medal gets its own beat. A beat
        // is built when it starts, so it uses the winners known by then.
        let at = 1.0;
        P.cols.forEach((c, k) => {
          const last = k === P.cols.length - 1;
          tl.call(() => { const t2 = gsap.timeline(); reveal(t2, c, winner(k), 0, true, { last, first: k === 0 }); ctx.track(t2); }, null, at);
          if (!last) at += 2.05;
        });
        const end = at + 4.0;
        // the payoff: the spot goes up, the leader takes a bow
        tl.call(() => {
          const t4 = gsap.timeline();
          t4.to(P.spot, { opacity: 0, duration: 0.6 }, 0);
          const lead = ranked()[0];
          if (lead) {
            t4.to(lead.g, { y: TY - 12, duration: 0.18, ease: 'power2.out' }, 0.1);
            t4.to(lead.g, { y: TY, duration: 0.5, ease: 'bounce.out' }, 0.28);
            burst(t4, svg, slotX(0) + TW / 2, TY + 4, 0.3, { n: 22, spread: 220, coins: 4, party: true });
            t4.call(() => D.milestone(0.8), null, 0.3);
          }
          ctx.track(t4);
        }, null, end);
        tl.set({}, {}, end + 1.5); // the step lasts until the bow is done
      }
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    // the winners' cards on the phones stay until the talk moves on: back to step 0, or off the slide
    return {
      ...s,
      step(n, dir) { s.step(n, dir); if (n === 0) relaySend({ type: 'awards-end' }); },
      dispose() { relaySend({ type: 'awards-end' }); },
    };
  },
};
