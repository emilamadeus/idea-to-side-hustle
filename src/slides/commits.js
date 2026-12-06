import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, FILL } from '../engine/props.js';
import { glow, lit, burst } from '../engine/juice.js';

/*
  Tip: commit after every finished step. Each one is a save point; when the AI takes a wrong
  turn you go one step back instead of untangling it. The firewood subscription, drawn as a
  game: the truck drives a road that is built one piece per feature, and every commit is a
  checkpoint banner over the road.
    0. "Commit etter hvert ferdige steg." Bydeler, Kunder, Abonnement: a piece of road each, a
       checkpoint each; the truck drives on. The tests are green.
    1. "Lag pause-funksjonen." Done, committed, a new checkpoint, but the road cracks backwards
       into Abonnement and the truck sinks: two tests red.
    2. "Gå tilbake ett steg." The truck respawns at the Abonnement checkpoint (a cut, not a
       drive), the cracked piece is gone, all green. Then pause again without touching the
       delivery days: a solid piece, a green checkpoint, the truck drives on.

  Layout zones (svg units):
    tip          x 80–540, y 110–240
    chat         x 80–520, y 262–782
    checkpoints  banners x 600–1480, y 330–410 (the truck passes under them)
    road         y 520 (truck y 447–520), names y 566, hashes y 592
    tests        x 600–1080, y 636–770
*/

const CX = [700, 880, 1060, 1240]; // checkpoints
const SEG = [[600, 790], [790, 970], [970, 1150], [1150, 1330]]; // road pieces, one per feature
const ROAD = 520;
const COMMITS = [['a3f9c12', 'Bydeler'], ['7d21e04', 'Kunder'], ['1c88b9a', 'Abonnement']];
const TESTS = ['Bestilling', 'Abonnement', 'Leveringsdager'];
const OK = '#8fe3a2', BAD = '#ff6f9c';
export default {
  id: 'commits',
  title: 'Commit etter hvert steg',
  steps: 3,
  notes: [
    'Be om en commit etter hvert ferdige steg. Hver blir et lagringspunkt.',
    'Pause-funksjonen er ferdig, men den har endret hvordan leveringsdagene regnes ut. To tester røde.',
    'Ett steg tilbake, i stedet for å rydde opp. Så pause på nytt, uten å røre leveringsdagene.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Bygg</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Commit etter<br>hvert <em>steg</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 480 });
    const tip = ctx.$('.tip');
    // a little burst for a checkpoint; background art, gone after a moment
    const pop2 = (tl, x, y, at, o = {}) => {
      if (ctx.deck?.instant) return;
      const b = burst(tl, svg, x, y, at, { n: 10, coins: 0, spread: 120, ...o });
      b.firstChild.setAttribute('r', 50);
      gsap.set(b.children[1], { opacity: 0 });
      tl.call(() => b.remove(), null, at + 2);
    };
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    // the delivery truck; its front bumper and wheel bottoms sit at (0, 0)
    function truck() {
      P.logFill ||= lit(svg, '#c9935a', { hi: 0.4 });
      const o = D.g(svg, { 'data-unit': '' });
      D.el('ellipse', { cx: -80, cy: 4, rx: 80, ry: 4, style: 'fill: #000; opacity: .5' }, o); // its shadow on the road
      const t = D.g(o, { transform: 'translate(-634.8 -373.2) scale(0.6)' });
      o.body = t;
      D.el('rect', { x: 808, y: 578, width: 182, height: 20, rx: 3, ...FILL('#6b4a30', 4) }, t);
      [812, 976].forEach((x) => D.el('rect', { x, y: 500, width: 10, height: 80, rx: 2, ...FILL('#4a3020', 3.5) }, t));
      D.p(t, 'M992 598 V538 H1030 L1058 566 V598 Z', '', { style: `fill: ${lit(svg, '#ff5a1f', { hi: 0.4 })}; stroke: #1a120c`, 'stroke-width': 4, 'stroke-linejoin': 'round' });
      D.el('rect', { x: 1000, y: 546, width: 26, height: 20, rx: 3, style: 'fill: #a9c6d6; stroke: #1a120c', 'stroke-width': 3.5 }, t);
      [[862, 514], [890, 514], [918, 514], [848, 539], [876, 539], [904, 539], [932, 539], [834, 564], [862, 564], [890, 564], [918, 564], [946, 564]]
        .forEach(([cx, cy]) => D.el('circle', { cx, cy, r: 13, style: `fill: ${P.logFill}; stroke: #1a120c`, 'stroke-width': 3.5 }, t));
      [850, 1020].forEach((cx) => D.el('circle', { cx, cy: 606, r: 16, ...FILL('#2a1d14', 4) }, t));
      gsap.set(o, { x: 700, y: ROAD });
      return o;
    }
    // a piece of road: asphalt and a dashed centre line
    function piece(k, color = '#4a3a2c') {
      const [x0, x1] = SEG[k];
      const g = D.g(svg, { 'data-bg': '' });
      D.el('rect', { x: x0, y: ROAD + 16, width: x1 - x0, height: 6, style: 'fill: #120c08' }, g); // the road's edge
      D.el('rect', { x: x0, y: ROAD, width: x1 - x0, height: 16, style: `fill: ${color}` }, g);
      D.p(g, `M${x0 + 10} ${ROAD + 8} H${x1 - 10}`, '', { style: 'fill: none; stroke: #8a7660', 'stroke-width': 2.5, 'stroke-dasharray': '14 12' });
      return g;
    }
    // a checkpoint: a banner over the road with a dashed line down to it; name and hash underneath
    function checkpoint(k, hash, msg, color = 'var(--accent)') {
      const x = CX[k];
      const g = D.g(svg);
      const pole = D.p(g, `M${x} 410 V${ROAD}`, '', { style: `fill: none; stroke: ${color}`, 'stroke-width': 2.5, 'stroke-dasharray': '6 8', 'data-bg': '' });
      const ban = D.g(g, { 'data-unit': '' });
      D.p(ban, `M${x - 62} 346 H${x + 62} V406 H${x + 10} L${x} 416 L${x - 10} 406 H${x - 62} Z`, '', { style: 'fill: #000; opacity: .45' }); // its shadow
      const flag = D.p(ban, `M${x - 62} 340 H${x + 62} V400 H${x + 10} L${x} 410 L${x - 10} 400 H${x - 62} Z`, '', { style: `fill: ${P.banFill ||= lit(svg, '#2c2019', { hi: 0.14, lo: 0.3 })}; stroke: ${color}`, 'stroke-width': 3 });
      D.el('rect', { x: x - 54, y: 344, width: 108, height: 8, rx: 4, style: 'fill: #fff; opacity: .1' }, ban);
      D.text(ban, x, 377, '✓ LAGRET', 'cl', { 'text-anchor': 'middle', style: `font: 700 15px var(--font-mono); letter-spacing: .12em; fill: ${color}` });
      const lab = D.g(g, { 'data-unit': '' });
      D.text(lab, x, 566, msg, 'cm', { 'text-anchor': 'middle', style: 'font: 700 20px var(--font-display); fill: var(--fg)' });
      D.text(lab, x, 592, hash, 'ch', { 'text-anchor': 'middle', style: 'font: 700 15px var(--font-mono); fill: var(--muted)' });
      return { g, ban, flag, pole };
    }
    // a banner drops in from above, overshoots and swings level; a few sparks
    const pop = (tl, g, at) => {
      const bb = g.getBBox?.() || { x: 0, width: 0 };
      const cx = bb.x + bb.width / 2;
      tl.fromTo(g, { opacity: 0, y: -60 }, { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(2.2)' }, at);
      tl.fromTo(g, { rotation: -8, svgOrigin: `${cx} 340` }, { rotation: 0, svgOrigin: `${cx} 340`, duration: 1.0, ease: 'elastic.out(1.2, 0.3)', immediateRender: false }, at + 0.1);
      pop2(tl, cx, 370, at + 0.35, { colors: ['#ff5a1f', '#ffd23f', '#fff3e3'], ring: '#ffd23f', n: 8 });
    };
    // the truck rolls to the next checkpoint: it leans back as it pulls away and rocks forward as it stops
    const drive = (tl, k, at, d = 0.7) => {
      tl.to(P.truck, { x: CX[k] + 70, duration: d, ease: 'power1.inOut' }, at);
      tl.to(P.truck.body, { rotation: -2.5, transformOrigin: '50% 100%', duration: d * 0.35, ease: 'power2.out' }, at);
      tl.to(P.truck.body, { rotation: 1.8, transformOrigin: '50% 100%', duration: d * 0.4, ease: 'power2.inOut' }, at + d * 0.55);
      tl.to(P.truck.body, { rotation: 0, transformOrigin: '50% 100%', duration: 0.5, ease: 'elastic.out(1.2, 0.4)' }, at + d * 0.95);
    };
    // the tests: two columns, ✓ or ✗
    function tests() {
      const g = D.g(svg, { 'data-unit': '' });
      D.el('rect', { x: 604, y: 646, width: 480, height: 134, rx: 12, style: 'fill: #000; opacity: .5; filter: blur(8px)', 'data-bg': '' }, g);
      D.el('rect', { x: 600, y: 636, width: 480, height: 134, rx: 12, style: `fill: ${lit(svg, '#1d1510', { hi: 0.08, lo: 0.35 })}; stroke: var(--deco)`, 'stroke-width': 2.5 }, g);
      D.text(g, 624, 664, 'TESTER', 'tt', { style: 'font: 700 14px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      const rows = [...TESTS, 'Pause'].map((name, k) => {
        const x = 628 + (k % 2) * 230, y = 704 + Math.floor(k / 2) * 44;
        const r = D.g(g, { opacity: k < TESTS.length ? 1 : 0 });
        const mark = D.text(r, x, y, '✓', 'tm', { style: `font: 700 22px var(--font-mono); fill: ${OK}` });
        D.text(r, x + 32, y, name, 'tn', { style: 'font: 700 20px var(--font-display); fill: var(--fg)' });
        return { r, mark };
      });
      return { g, rows };
    }
    const setTest = (tl, k, ok, at) => {
      const m = P.tests.rows[k].mark;
      tl.call(() => {
        m.textContent = ok ? '✓' : '✗';
        m.setAttribute('style', `font: 700 22px var(--font-mono); fill: ${ok ? OK : BAD}; filter: drop-shadow(0 0 6px ${ok ? OK : BAD})`);
      }, null, at);
      const x = 628 + (k % 2) * 230 + 7, y = 704 + Math.floor(k / 2) * 44 - 8;
      tl.fromTo(m, { scale: 2 }, { scale: 1, svgOrigin: `${x} ${y}`, duration: 0.5, ease: 'elastic.out(1.3, 0.4)', immediateRender: false }, at);
    };

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.chat.user(tl, 'Commit etter hvert ferdige steg.', 0.8);
        const t = P.chat.think(tl, 1.3, 0.8);
        P.chat.reply(tl, 'Ok.', t);
        // one piece of road and one checkpoint per finished feature; the truck drives on
        P.pieces = COMMITS.map((c, k) => piece(k));
        P.cps = COMMITS.map(([h, m], k) => checkpoint(k, h, m));
        P.truck = truck();
        tl.fromTo(P.truck, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.6);
        COMMITS.forEach((c, k) => {
          const at = t + 0.4 + k * 0.9;
          // each piece of road is laid from its left end, ahead of the truck
          tl.fromTo(P.pieces[k], { opacity: 0, scaleX: 0, transformOrigin: '0% 50%' }, { opacity: 1, scaleX: 1, duration: 0.4, ease: 'back.out(1.8)' }, at);
          drive(tl, k, at + 0.1);
          tl.fromTo(P.cps[k].pole, { opacity: 0 }, { opacity: 1, duration: 0.2 }, at + 0.5);
          pop(tl, P.cps[k].ban, at + 0.5);
          tl.fromTo(P.cps[k].g.lastChild, { opacity: 0 }, { opacity: 1, duration: 0.3 }, at + 0.6);
        });
        P.tests = tests();
        tl.fromTo(P.tests.g, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.6, ease: 'back.out(1.8)' }, t + 3.2);
      }

      if (i === 1) {
        // a wrong turn: done and committed, but the road cracks back into what worked
        P.chat.user(tl, 'Lag pause-funksjonen.', 0.2);
        const t = P.chat.think(tl, 0.7, 1.2);
        P.chat.reply(tl, 'Ferdig. Committet.', t);
        P.badPiece = piece(3);
        P.bad = checkpoint(3, '4e07f3d', 'Pause');
        tl.fromTo(P.badPiece, { opacity: 0 }, { opacity: 1, duration: 0.25 }, t + 0.1);
        drive(tl, 3, t + 0.2);
        tl.fromTo(P.bad.pole, { opacity: 0 }, { opacity: 1, duration: 0.2 }, t + 0.7);
        pop(tl, P.bad.ban, t + 0.7);
        tl.fromTo(P.bad.g.lastChild, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t + 0.8);
        // the crack runs backwards from the new piece into Abonnement; the truck sinks
        const crack = D.p(svg, `M1300 ${ROAD + 2} l-22 10 l-20 -8 l-26 12 l-24 -10 l-30 12 l-28 -11 l-26 10 l-30 -9 l-24 11 l-30 -10 l-26 9`, '', { style: `fill: none; stroke: ${BAD}`, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-bg': '' });
        tl.add(D.drawOn(crack, { duration: 0.6 }), t + 1.3);
        tl.to(svg, { x: 5, duration: 0.05, repeat: 5, yoyo: true, ease: 'sine.inOut' }, t + 1.3);
        tl.set(svg, { x: 0 }, t + 1.62);
        tl.call(() => D.milestone(0.6), null, t + 1.3);
        tl.to([P.badPiece.firstChild, P.pieces[2].firstChild], { attr: { style: 'fill: #5a2a32' }, duration: 0.4 }, t + 1.5);
        tl.to(P.truck, { y: ROAD + 12, rotation: 6, transformOrigin: '50% 100%', duration: 0.4, ease: 'power2.in' }, t + 1.7);
        tl.call(() => {
          [P.cps[2], P.bad].forEach((c) => c.flag.setAttribute('style', `fill: ${P.banFill}; stroke: ${BAD}; filter: drop-shadow(0 0 8px ${BAD})`));
        }, null, t + 1.7);
        setTest(tl, 1, false, t + 1.8);
        setTest(tl, 2, false, t + 2.0);
        tl.fromTo([P.tests.rows[1].r, P.tests.rows[2].r], { x: 0 }, { x: 4, duration: 0.05, repeat: 5, yoyo: true, immediateRender: false }, t + 2.1);
        P.crack = crack;
        ctx.focus(tl, [P.bad.g, P.cps[2].g, P.tests.g, P.chat.root, P.truck, crack, P.badPiece, P.pieces[2]], t + 1.3);
      }

      if (i === 2) {
        // one step back: the truck respawns at the last good checkpoint; then pause again, done right
        P.chat.user(tl, 'Gå tilbake ett steg.', 0.2);
        let t = P.chat.think(tl, 0.6, 0.8);
        P.chat.reply(tl, 'Tilbake på «Abonnement». Alt er grønt.', t);
        tl.to(P.truck, { opacity: 0, duration: 0.25 }, t);
        tl.to([P.bad.g, P.badPiece, P.crack], { opacity: 0, duration: 0.4 }, t + 0.1);
        tl.to(P.pieces[2].firstChild, { attr: { style: 'fill: #4a3a2c' }, duration: 0.3 }, t + 0.3);
        tl.call(() => P.cps[2].flag.setAttribute('style', `fill: ${P.banFill}; stroke: var(--accent)`), null, t + 0.3);
        tl.set(P.truck, { x: CX[2] + 70, y: ROAD, rotation: 0 }, t + 0.3);
        tl.to(P.truck, { opacity: 1, duration: 0.3 }, t + 0.45);
        // respawn ring
        const ring = D.el('circle', { cx: CX[2], cy: ROAD - 36, r: 50, style: 'fill: none; stroke: #ffd23f', 'stroke-width': 3, 'data-bg': '' }, svg);
        tl.fromTo(ring, { opacity: 0.9, scale: 0.4, svgOrigin: `${CX[2]} ${ROAD - 36}` }, { opacity: 0, scale: 1.6, duration: 0.6, ease: 'power2.out' }, t + 0.45);
        tl.fromTo(P.truck, { scale: 0.6, svgOrigin: `${CX[2]} ${ROAD}` }, { scale: 1, svgOrigin: `${CX[2]} ${ROAD}`, duration: 0.6, ease: 'elastic.out(1.2, 0.4)', immediateRender: false }, t + 0.45);
        pop2(tl, CX[2], ROAD - 36, t + 0.45, { colors: ['#ffd23f', '#fff3e3'], ring: '#ffd23f' });
        setTest(tl, 1, true, t + 0.7);
        setTest(tl, 2, true, t + 0.9);
        P.chat.user(tl, 'Prøv pause igjen, uten å røre leveringsdagene.', t + 1.6);
        t = P.chat.think(tl, t + 2.2, 1.2);
        P.chat.reply(tl, 'Ferdig. Committet.', t);
        const good = piece(3);
        const cp = checkpoint(3, '9b2c4a0', 'Pause', OK);
        tl.fromTo(good, { opacity: 0 }, { opacity: 1, duration: 0.25 }, t + 0.1);
        drive(tl, 3, t + 0.2);
        tl.fromTo(cp.pole, { opacity: 0 }, { opacity: 1, duration: 0.2 }, t + 0.7);
        pop(tl, cp.ban, t + 0.7);
        tl.fromTo(cp.g.lastChild, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t + 0.8);
        tl.to(P.tests.rows[3].r, { opacity: 1, duration: 0.3 }, t + 1.0);
        // all green again, and one more save point: the payoff
        if (!ctx.deck?.instant) {
          const b = burst(tl, svg, CX[3], 370, t + 1.1, { n: 28, coins: 0, spread: 300, colors: ['#8fe3a2', '#ffd23f', '#fff3e3', '#9be7b0'], ring: OK });
          gsap.set(b.children[1], { opacity: 0 });
          tl.call(() => D.milestone(1), null, t + 1.1);
        }
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
