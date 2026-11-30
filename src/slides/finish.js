import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { figure, LOOK } from '../engine/characters.js';
import { BARS, DONE } from '../engine/projectbars.js';
import { relayState } from '../engine/relay.js';

/*
  The bookend: the opening's chart comes back at the end of the talk. Fifteen projects, one over
  the line, fourteen just short; then a sixteenth bar, Ved., that the room carried over: it fills
  one order at a time (the room's real orders; with none, it fills in one go), crosses the line and
  turns green. Two in the goal now; the room built the second.
    0. The fifteen, as the opening left them (names on the four part 4 showed).
    1. Ved. fills, order by order, over the line. "16 PROSJEKTER". The promise is kept.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    you        x 200–420, y 330–760
    projects   x 860–1480: header y 176; 16 bars x 860–1400, y 196–676; finish line x 1400
    line       x 860–1440, y 726–760 (step 1)
*/

const BX = 860, FINISH = 1400, BW = FINISH - BX, BY = 196, ROW = 30, BH = 20;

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
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; P = {}; };

    function check(g, y) {
      const c = D.g(g, { 'data-unit': '' });
      D.el('circle', { cx: FINISH + 40, cy: y + BH / 2, r: 16, style: 'fill: #8fe3a2; stroke: #1a120c', 'stroke-width': 2.5 }, c);
      D.p(c, `M${FINISH + 32} ${y + 10} l6 6 l10 -11`, '', { style: 'fill: none; stroke: #1a120c', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      return c;
    }

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.02 }), 0);
        P.you = figure(svg, { x: 300, y: 760 - 252 * 0.9, s: 0.9, pose: 'stand', arms: 'down', ...LOOK.me, mouth: 'smile', eyes: 'open' });
        tl.fromTo(P.you.root, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.3);
        // the opening's chart, as it was left
        const g = D.g(svg);
        P.head = D.text(g, BX, 176, '15 PROSJEKTER', 'ph', { style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
        D.text(g, FINISH, 176, 'MÅL', 'fl', { 'text-anchor': 'middle', style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--fg)' });
        const line = D.p(g, `M${FINISH} 186 V${BY + 15 * ROW + BH + 8}`, '', { style: 'fill: none; stroke: var(--fg)', 'stroke-width': 3, 'stroke-dasharray': '10 8', 'data-bg': '' });
        tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.3);
        BARS.forEach((b, k) => {
          const y = BY + k * ROW;
          const bar = D.g(g, { 'data-bg': '' });
          D.el('rect', { x: BX, y, width: BW, height: BH, rx: 6, style: 'fill: #0f0a07; stroke: var(--deco)', 'stroke-width': 2 }, bar);
          D.el('rect', { x: BX + 2, y: y + 2, width: (BW - 4) * b.v, height: BH - 4, rx: 4, style: `fill: ${k === DONE ? '#8fe3a2' : '#a8774c'}` }, bar);
          if (b.label) D.text(bar, BX + 12, y + 15, b.label, 'bl', { style: 'font: 700 14px var(--font-display); fill: #1a120c' });
          tl.fromTo(bar, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.5 + k * 0.04);
        });
        tl.fromTo(check(g, BY + DONE * ROW), { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.2);
        P.g = g; P.line = line;
      }

      if (i === 1) {
        // the sixteenth: Ved., carried over the line by the room's orders
        const y = BY + 15 * ROW;
        const bar = D.g(P.g, { 'data-bg': '' });
        D.el('rect', { x: BX, y, width: BW, height: BH, rx: 6, style: 'fill: #0f0a07; stroke: var(--accent)', 'stroke-width': 2.5 }, bar);
        const fill = D.el('rect', { x: BX + 2, y: y + 2, width: 0, height: BH - 4, rx: 4, style: 'fill: var(--accent)' }, bar);
        D.text(bar, BX + 12, y + 15, 'Ved.', 'bl', { style: 'font: 800 14px var(--font-display); fill: #1a120c' });
        tl.fromTo(bar, { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.4 }, 0.2);
        tl.call(() => { P.head.textContent = '16 PROSJEKTER'; }, null, 0.2);
        // one bite per order (at most 60 bites, so many orders still fill in a few seconds)
        const n = Math.max(1, Math.min(60, (relayState.orders || []).length));
        const step = (BW - 4) / n, dur = Math.min(3, 0.5 + n * 0.06);
        for (let k = 1; k <= n; k++) tl.to(fill, { attr: { width: step * k }, duration: 0.08, ease: 'power2.out' }, 0.7 + (dur * (k - 1)) / n);
        const done = 0.7 + dur + 0.2;
        tl.to(fill, { attr: { style: 'fill: #8fe3a2' }, duration: 0.4 }, done);
        tl.fromTo(check(P.g, y), { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(3)' }, done);
        tl.call(() => D.milestone(1), null, done);
        P.you.expr(tl, { mouth: 'grin', brows: 'raised' }, done);
        const t = D.g(svg, { 'data-unit': '' });
        const tt = D.text(t, BX, 752, '', 'fin', { style: 'font: 800 28px var(--font-display); letter-spacing: -.01em; fill: var(--fg)' });
        tt.innerHTML = 'To i mål. Det andre bygde <tspan style="fill: var(--accent)">dere</tspan>.';
        tl.fromTo(t, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, done + 0.6);
        ctx.focus(tl, [P.g, P.you.root, t], 0.2);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
