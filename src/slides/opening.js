import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { figure, LOOK } from '../engine/characters.js';
import { BARS, DONE } from '../engine/projectbars.js';
import { glow, lit, floor, burst, slam } from '../engine/juice.js';

/*
  Cold open, right after the title: where the journey starts and where it ended up.
    0. You, and the wish: one hobby project over the finish line (a checkered flag in a thought).
    1. Fifteen projects later: one slides over the line; fourteen race for it, hit an invisible wall
       just short and bounce back with a jolt. Then the
       promise: today one more launches, with the room as its customers (go-live pays it off).

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    you        x 200–420, y 330–760; thought cloud x 380–780, y 180–440
    projects   x 860–1480: header y 176; 15 bars x 860–1400, y 210–692 (four named on the fill); finish line x 1400
    promise    x 860–1440, y 726–760 (step 1)
*/

const BX = 860, FINISH = 1400, BW = FINISH - BX, BY = 210, ROW = 33, BH = 20;
// how far each project got (src/engine/projectbars.js): all close, one over. Four carry a name:
// the ones part 4 shows (their bars light up there), and the game at its 80 %.

export default {
  id: 'opening',
  title: 'Utgangspunktet',
  steps: 2,
  notes: [
    'Jeg ville finne ut om AI kunne hjelpe meg å få ett hobbyprosjekt i mål.',
    '15 prosjekter senere: ett i mål, fjorten nesten. Og i dag lanserer vi ett til, med dere som kunder. Ha telefonen klar.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Utgangspunktet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.2);max-width:calc(var(--u)*34)">Jeg ville finne ut om AI kunne bidra til et <em>hobbyprosjekt</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1100, cy: 460 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    // a checkered finish flag
    function flag(g, x, y, s) {
      const f = D.g(g, { transform: `translate(${x} ${y}) scale(${s})` });
      D.p(f, 'M0 0 V150', '', { style: 'fill: none; stroke: #1a120c', 'stroke-width': 10, 'stroke-linecap': 'round' });
      D.p(f, 'M0 0 V150', '', { style: 'fill: none; stroke: #cfc3b2', 'stroke-width': 5, 'stroke-linecap': 'round' });
      const sq = 22;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        D.el('rect', { x: 4 + c * sq, y: 4 + r * sq, width: sq, height: sq, style: `fill: ${(r + c) % 2 ? '#1a120c' : '#fff3e3'}` }, f);
      }
      D.el('rect', { x: 4, y: 4, width: 5 * sq, height: 3 * sq, style: 'fill: none; stroke: #1a120c', 'stroke-width': 3 }, f);
      return f;
    }

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        const shadow = floor(svg, 300, 762, 90);
        tl.fromTo(shadow, { opacity: 0 }, { opacity: 0.45, duration: 0.5 }, 0.3);
        P.you = figure(svg, { x: 300, y: 760 - 252 * 0.9, s: 0.9, pose: 'stand', arms: 'down', ...LOOK.me, mouth: 'smile', eyes: 'open' });
        tl.fromTo(P.you.root, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(1.6)' }, 0.3);
        // the wish: one project over the line
        const cloud = D.g(svg, { 'data-unit': '' });
        const CL = 'M430 430 C380 430 372 370 420 360 C400 312 452 270 500 290 C512 236 600 226 626 276 C670 246 742 270 730 322 C780 334 780 424 724 430 Z';
        D.p(cloud, CL, '', { 'data-bg': '', transform: 'translate(0 10)', style: 'fill: #000; opacity: .4' }); // its slab
        D.p(cloud, CL, '', { style: `fill: ${lit(svg, '#3a2a1e', { hi: 0.12, lo: 0.45 })}; stroke: var(--deco)`, 'stroke-width': 2.6 });
        D.p(cloud, 'M452 330 C470 300 500 296 520 304', '', { 'data-bg': '', style: 'fill: none; stroke: #fff; opacity: .16; stroke-width: 8; stroke-linecap: round' }); // the light on its top
        const fl = D.g(cloud); // the flag waves inside its own group (its drawing keeps its scale)
        fl.appendChild(flag(cloud, 530, 290, 0.78));
        const puffs = [[366, 484, 7], [392, 458, 10]].map(([cx, cy, r]) => D.el('circle', { cx, cy, r, style: `fill: ${lit(svg, '#3a2a1e', { hi: 0.12 })}; stroke: var(--deco)`, 'stroke-width': 2 }, cloud));
        // the thought bubbles up: two small puffs pop, then the cloud swells out of them
        puffs.forEach((pf, k) => tl.fromTo(pf, { opacity: 0, scale: 0, svgOrigin: `${pf.getAttribute('cx')} ${pf.getAttribute('cy')}` }, { opacity: 1, scale: 1, svgOrigin: `${pf.getAttribute('cx')} ${pf.getAttribute('cy')}`, duration: 0.35, ease: 'back.out(3)' }, 0.85 + k * 0.15));
        tl.fromTo([...cloud.children].filter((c) => !puffs.includes(c)), { opacity: 0, scale: 0.4, svgOrigin: '420 430' }, { opacity: 1, scale: 1, svgOrigin: '420 430', duration: 0.7, ease: 'elastic.out(1, 0.55)' }, 1.15);
        // the flag waves once it is up
        tl.fromTo(fl, { skewY: 0 }, { skewY: -6, svgOrigin: '530 290', duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 3, immediateRender: false }, 1.6);
        P.cloud = cloud;
      }

      if (i === 1) {
        // fifteen projects: one over the line, fourteen just short
        const g = D.g(svg);
        D.text(g, BX, 186, '15 PROSJEKTER', 'ph', { style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
        const line = D.g(g, { 'data-bg': '' });
        D.p(line, `M${FINISH} 200 V${BY + 14 * ROW + BH + 10}`, '', { style: 'fill: none; stroke: var(--fg)', 'stroke-width': 3, 'stroke-dasharray': '10 8' });
        D.text(g, FINISH, 186, 'MÅL', 'fl', { 'text-anchor': 'middle', style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--fg)' });
        tl.fromTo([g.children[0], line, g.children[2]], { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.2);
        const fills = [];
        const COPPER = lit(svg, '#a8774c', { hi: 0.4, lo: 0.35 }), GREEN = lit(svg, '#8fe3a2', { hi: 0.5, lo: 0.3 });
        const wall = D.g(g, { 'data-bg': '' }); // the invisible wall: it flashes where a bar hits it
        for (let k = 0; k < 15; k++) {
          const y = BY + k * ROW;
          const bar = D.g(g, { 'data-bg': '' });
          D.el('rect', { x: BX, y, width: BW, height: BH, rx: 6, style: 'fill: #0f0a07; stroke: var(--deco)', 'stroke-width': 2 }, bar);
          D.el('rect', { x: BX + 2, y: y + 2, width: BW - 4, height: 4, rx: 2, style: 'fill: #000; opacity: .5' }, bar); // the groove's inner shadow
          const done = k === DONE;
          const f = D.el('rect', { x: BX + 2, y: y + 2, width: 0, height: BH - 4, rx: 4, style: `fill: ${done ? GREEN : COPPER}${done ? '; filter: drop-shadow(0 0 10px rgba(143,227,162,.7))' : ''}` }, bar);
          // the name sits on the fill, in ink: it shows as the bar grows past it
          if (BARS[k].label) D.text(bar, BX + 12, y + 15, BARS[k].label, 'bl', { style: 'font: 700 14px var(--font-display); fill: #1a120c' });
          fills.push([f, BARS[k].v]);
          tl.fromTo(bar, { opacity: 0 }, { opacity: 1, duration: 0.25 }, 0.4 + k * 0.05);
        }
        // fourteen race for the line, hit an invisible wall just short of it and bounce back with a
        // jolt; the one that made it slides straight through
        fills.forEach(([f, v], k) => {
          const at = 1.2 + k * 0.07;
          if (k === DONE) { tl.to(f, { attr: { width: BW - 4 }, duration: 2.2, ease: 'power1.inOut' }, at); return; }
          const hit = at + 1.1;
          const wx = BX + 2 + (BW - 4) * Math.min(0.985, v + 0.03), wy = BY + k * ROW;
          const flash = D.el('rect', { x: wx - 2, y: wy - 4, width: 6, height: BH + 8, rx: 3, opacity: 0, style: 'fill: #ff6f9c; filter: drop-shadow(0 0 6px #ff6f9c)' }, wall);
          tl.fromTo(flash, { opacity: 1, scaleY: 1.6, svgOrigin: `${wx} ${wy + BH / 2}` }, { opacity: 0, scaleY: 1, svgOrigin: `${wx} ${wy + BH / 2}`, duration: 0.45, ease: 'power2.out', immediateRender: false }, hit);
          tl.to(f, { attr: { width: (BW - 4) * Math.min(0.985, v + 0.03) }, duration: 1.1, ease: 'power2.in' }, at);
          tl.to(f, { attr: { width: (BW - 4) * v }, duration: 0.6, ease: 'elastic.out(1, 0.35)' }, hit);
          tl.to(f.parentNode, { x: -5, duration: 0.05, yoyo: true, repeat: 1, ease: 'power1.out' }, hit);
        });
        const check = D.g(g, { 'data-unit': '' });
        D.el('circle', { cx: FINISH + 40, cy: BY + DONE * ROW + BH / 2, r: 16, style: 'fill: #8fe3a2; stroke: #1a120c', 'stroke-width': 2.5 }, check);
        D.p(check, `M${FINISH + 32} ${BY + DONE * ROW + 10} l6 6 l10 -11`, '', { style: 'fill: none; stroke: #1a120c', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        // the one that made it: the check lands hard on the line, with a burst
        slam(tl, check, FINISH + 40, BY + DONE * ROW + BH / 2, 3.0, { from: 3, burst: { n: 22, coins: 0, spread: 220, colors: ['#8fe3a2', '#fff3e3', '#ffd23f', '#9be7b0'], ring: '#8fe3a2' }, milestone: 1 });
        gsap.set(g.lastElementChild.children[1], { opacity: 0 }); // the burst's ring waits for the hit
        P.you.expr(tl, { mouth: 'grin', brows: 'raised' }, 3.6);
        // the promise: today one more goes over the line, and the room are its customers
        const promise = D.g(svg, { 'data-unit': '' });
        const pt = D.text(promise, BX, 752, '', 'pr', { style: 'font: 800 28px var(--font-display); letter-spacing: -.01em; fill: var(--fg)' });
        pt.innerHTML = 'I dag lanserer vi ett, med <tspan style="fill: var(--accent)">dere</tspan> som kunder.';
        tl.fromTo(promise, { opacity: 0, y: 26, scale: 0.94, svgOrigin: '1150 742' }, { opacity: 1, y: 0, scale: 1, svgOrigin: '1150 742', duration: 0.8, ease: 'back.out(2)' }, 4.4);
        // "dere" lights up when it lands: that is the room
        const dere = pt.querySelector('tspan');
        tl.fromTo(dere, { fill: '#ff5a1f' }, { fill: '#ffd23f', duration: 0.25, yoyo: true, repeat: 1, immediateRender: false }, 4.9);
        ctx.focus(tl, [g, P.you.root, promise], 0.2);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
