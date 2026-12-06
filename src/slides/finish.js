import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { figure, LOOK } from '../engine/characters.js';
import { BARS, DONE } from '../engine/projectbars.js';
import { relayState } from '../engine/relay.js';
import { glow, lit, shine, burst as rawBurst, slam, floor } from '../engine/juice.js';

// juice.burst's ring renders at full opacity from the moment it is built (its fromTo renders
// immediately); hide it until the burst goes off
const burst = (tl, parent, x, y, at, o) => { const g = rawBurst(tl, parent, x, y, at, o); gsap.set(g.children[1], { opacity: 0 }); return g; };

/*
  The bookend: the opening's chart comes back at the end of the talk. Fifteen projects, one over
  the line, fourteen just short; then a sixteenth bar, Ved., that the room carried over: it fills
  one order at a time (the room's real orders; with none, it fills in one go), crosses the line and
  turns green. Two in the goal now; the room built the second.
    0. The fifteen, as the opening left them (names on the four part 4 showed). The bars grow in
       one after another and stop short; the one that made it crosses and gets its check.
    1. Ved. drops into the chart and fills, order by order (a small pulse per bite, the first names
       of the people who ordered pop off its head), faster and faster, breaks through the line:
       the bar turns green, the check slams in, confetti, the count turns to 16, the figure jumps.
       "To i mål. Det andre bygde dere." lands last.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    you        x 200–420, y 330–760
    projects   x 860–1480: header y 176; 16 bars x 860–1400, y 196–676; finish line x 1400
    names      step 1: pop under the Ved. bar's head, y 676–700, fading (background)
    line       x 860–1440, y 726–760 (step 1)
*/

const BX = 860, FINISH = 1400, BW = FINISH - BX, BY = 196, ROW = 30, BH = 20;
const GREEN = '#8fe3a2', WOOD = '#a8774c', ORANGE = '#ff5a1f';

export default {
  id: 'finish',
  title: 'Ett til i mål',
  steps: 2,
  notes: [
    'Husker dere starten? Femten prosjekter, ett i mål.',
    'Og dette er Ved. Hver bit er en bestilling fra dere. Nå er to i mål, og det andre bygde dere.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Utgangspunktet, igjen</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Ett til<br>i <em>mål</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1130, cy: 440 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    function check(g, y) {
      const c = D.g(g, { 'data-unit': '' });
      D.el('circle', { cx: FINISH + 40, cy: y + BH / 2 + 3, r: 16, style: 'fill: #3d7a4e; stroke: #1a120c', 'stroke-width': 2.5 }, c);
      D.el('circle', { cx: FINISH + 40, cy: y + BH / 2, r: 16, style: `fill: ${lit(svg, GREEN, { hi: 0.5, lo: 0.3 })}; stroke: #1a120c`, 'stroke-width': 2.5 }, c);
      D.p(c, `M${FINISH + 32} ${y + 10} l6 6 l10 -11`, '', { style: 'fill: none; stroke: #1a120c', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      D.el('ellipse', { cx: FINISH + 34, cy: y + 3, rx: 7, ry: 3.5, style: 'fill: #fff; opacity: .55' }, c);
      return c;
    }
    // a bar: a dark slot with a slab under it, a lit fill with a glossy streak
    function bar(parent, y, color, v, { stroke = 'var(--deco)', label = '', weight = 700 } = {}) {
      const g = D.g(parent, { 'data-bg': '' });
      D.el('rect', { x: BX, y: y + 4, width: BW, height: BH, rx: 7, style: 'fill: #000; opacity: .45' }, g);
      D.el('rect', { x: BX, y, width: BW, height: BH, rx: 7, style: `fill: #0f0a07; stroke: ${stroke}`, 'stroke-width': 2 }, g);
      const fg = D.g(g);
      const fill = D.el('rect', { x: BX + 2, y: y + 2, width: (BW - 4) * v, height: BH - 4, rx: 5, style: `fill: ${lit(svg, color, { hi: 0.45, lo: 0.35 })}` }, fg);
      const gloss = D.el('rect', { x: BX + 6, y: y + 4, width: Math.max(0, (BW - 4) * v - 8), height: 4, rx: 2, style: 'fill: #fff; opacity: .3' }, fg);
      if (label) D.text(g, BX + 12, y + 15, label, 'bl', { style: `font: ${weight} 14px var(--font-display); fill: #1a120c` });
      return { g, fg, fill, gloss, y };
    }
    const setW = (b, w) => { b.fill.setAttribute('width', w); b.gloss.setAttribute('width', Math.max(0, w - 8)); };

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.02 }), 0);
        floor(svg, 300, 762, 90);
        P.you = figure(svg, { x: 300, y: 760 - 252 * 0.9, s: 0.9, pose: 'stand', arms: 'down', ...LOOK.me, mouth: 'smile', eyes: 'open' });
        tl.fromTo(P.you.root, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: 'back.out(1.8)' }, 0.3);
        // the opening's chart, as it was left
        const g = D.g(svg);
        P.head = D.text(g, BX, 176, '15 PROSJEKTER', 'ph', { style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
        D.text(g, FINISH, 176, 'MÅL', 'fl', { 'text-anchor': 'middle', style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--fg)' });
        // the finish line: a lit tape with a soft glow
        const line = D.g(g, { 'data-bg': '' });
        D.el('rect', { x: FINISH - 10, y: 186, width: 20, height: 15 * ROW + BH + 14, rx: 10, style: 'fill: #ffd23f; opacity: .08' }, line);
        D.p(line, `M${FINISH} 186 V${BY + 15 * ROW + BH + 8}`, '', { style: 'fill: none; stroke: var(--fg)', 'stroke-width': 3, 'stroke-dasharray': '10 8' });
        tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.3);
        tl.fromTo(line, { scaleY: 0, svgOrigin: `${FINISH} 186` }, { scaleY: 1, svgOrigin: `${FINISH} 186`, duration: 0.7, ease: 'power3.out' }, 0.35);
        // each bar grows in and stops just short; the one that made it runs over and is checked
        P.bars = BARS.map((b, k) => {
          const y = BY + k * ROW;
          const r = bar(g, y, k === DONE ? GREEN : WOOD, b.v, { label: b.label || '' });
          const w = (BW - 4) * b.v, at = 0.5 + k * 0.06;
          const s = { w: 0 };
          setW(r, 0);
          tl.fromTo(r.g, { opacity: 0 }, { opacity: 1, duration: 0.2 }, at);
          tl.to(s, { w, duration: 0.9, ease: k === DONE ? 'power2.in' : 'back.out(1.6)', onUpdate: () => setW(r, s.w) }, at);
          return r;
        });
        const tDone = 0.5 + DONE * 0.06 + 0.9;
        const c0 = check(g, BY + DONE * ROW);
        tl.fromTo(c0, { opacity: 0, scale: 0.2, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, tDone);
        P.g = g; P.line = line;
      }

      if (i === 1) {
        // the sixteenth: Ved., carried over the line by the room's orders
        const y = BY + 15 * ROW;
        const r = bar(P.g, y, ORANGE, 0, { stroke: 'var(--accent)', label: 'Ved.', weight: 800 });
        tl.fromTo(r.g, { opacity: 0, y: -26 }, { opacity: 1, y: 0, duration: 0.55, ease: 'bounce.out' }, 0.2);
        // the count turns over: 15 → 16
        tl.call(() => { P.head.textContent = '16 PROSJEKTER'; P.head.style.fill = 'var(--accent-2)'; }, null, 0.3);
        tl.fromTo(P.head, { scale: 1.35, transformOrigin: '0% 50%' }, { scale: 1, duration: 0.5, ease: 'back.out(3)', immediateRender: false }, 0.3);
        // one bite per order (at most 60 bites, so many orders still fill in a few seconds), faster
        // and faster; each bite pulses, and some of the people who ordered pop off its head
        const orders = relayState.orders || [];
        const n = Math.max(1, Math.min(60, orders.length));
        const step = (BW - 4) / n, dur = Math.min(3, 0.5 + n * 0.06);
        const every = Math.max(1, Math.ceil(n / 10));
        const timeOf = (k) => 0.8 + dur * Math.pow((k - 1) / n, 0.75);
        for (let k = 1; k <= n; k++) {
          const t = timeOf(k);
          const s = { w: step * (k - 1) };
          tl.to(s, { w: step * k, duration: 0.09, ease: 'power2.out', onUpdate: () => setW(r, s.w) }, t);
          tl.fromTo(r.fg, { scaleY: 1.3, svgOrigin: `${BX} ${y + BH / 2}` }, { scaleY: 1, svgOrigin: `${BX} ${y + BH / 2}`, duration: 0.16, ease: 'power2.out', immediateRender: false }, t);
          const who = String(orders[k - 1]?.navn || '').trim().split(/\s+/)[0];
          if (who && (k - 1) % every === 0 && k < n) {
            const hx = Math.min(FINISH - 60, BX + step * k), ny = y + BH + 30;
            const nm = D.text(P.g, hx, ny, who.slice(0, 12), 'on', { 'data-bg': '', 'text-anchor': 'middle', opacity: 0, style: 'font: 800 17px var(--font-display); fill: var(--accent-2); stroke: #16100b; stroke-width: 4px; paint-order: stroke fill' });
            tl.fromTo(nm, { opacity: 0, y: 10, scale: 0.6, svgOrigin: `${hx} ${ny}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${hx} ${ny}`, duration: 0.3, ease: 'back.out(3)' }, t);
            tl.to(nm, { opacity: 0, y: 8, duration: 0.5, ease: 'power1.in' }, t + 0.5);
          }
        }
        // through the line: the bar turns green, the check slams in, confetti, the figure jumps
        const done = timeOf(n) + 0.25;
        tl.call(() => { r.fill.style.fill = lit(svg, GREEN, { hi: 0.45, lo: 0.35 }); }, null, done);
        tl.fromTo(r.fg, { scaleX: 1.04, svgOrigin: `${BX} ${y}` }, { scaleX: 1, svgOrigin: `${BX} ${y}`, duration: 0.5, ease: 'elastic.out(1, 0.4)', immediateRender: false }, done);
        tl.fromTo(P.line, { opacity: 1 }, { opacity: 0.35, duration: 0.08, yoyo: true, repeat: 3, immediateRender: false }, done);
        const c = check(P.g, y);
        slam(tl, c, FINISH + 40, y + BH / 2, done - 0.42, { from: 2.6, shake: P.g, burst: null, milestone: 1.4 });
        burst(tl, P.g, FINISH + 40, y + BH / 2, done, { n: 34, spread: 340, coins: 6, party: true });
        burst(tl, P.g, 1130, 420, done + 0.35, { n: 40, spread: 520, coins: 6, party: true });
        P.you.expr(tl, { mouth: 'grin', brows: 'raised' }, done);
        tl.to(P.you.root, { y: -34, duration: 0.24, ease: 'power2.out' }, done + 0.05);
        tl.to(P.you.root, { y: 0, duration: 0.6, ease: 'bounce.out' }, done + 0.29);
        const t = D.g(svg, { 'data-unit': '' });
        const tt = D.text(t, BX, 752, '', 'fin', { style: 'font: 800 28px var(--font-display); letter-spacing: -.01em; fill: var(--fg); filter: drop-shadow(0 3px 0 #2a1408)' });
        tt.innerHTML = 'To i mål. Det andre bygde <tspan style="fill: var(--accent)">dere</tspan>.';
        slam(tl, t, BX + 230, 742, done + 0.6, { from: 1.6, burst: null, milestone: 0 });
        ctx.focus(tl, [P.g, P.you.root, t], 0.2);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
