import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { rr, wrap } from '../engine/props.js';
import { codeApp } from '../engine/console.js';
import { glow, burst } from '../engine/juice.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));

/*
  Tip: nested sessions. One session splits a big job into sessions of its own, each with its own
  PR. Shown in the Claude Code app; the example is smart home sensors.
    0. One prompt in «Sensorer»: three sensors, one nested session each. It puts the shared sensor
       type in first, then starts Vannlekkasje, Røyk and Dør; they deal in under it, tree lines.
    1. Røyk has a question. It asks its parent (a dot runs up the tree line), not you; the parent
       turns "venter på deg" and notifies you (a banner on the left).
    2. You answer in the parent; the answer runs down to Røyk. All three finish; the parent merges
       them, runs the tests on the whole, merges the three PRs and deploys. You only took the product
       decision; no code review asked of you.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    banner     x 80–520, y 300–430 (step 1)
    app        x 560–1480, y 150–760 (sidebar x 562–812, conversation x 814–1478)
    tree       x 588–598 in the sidebar, rows y 236 (parent), 294, 352, 410 (nested, indent 22)
*/

const AX = 560, AY = 150, AW = 920, AH = 610;
const KIDS = [['vann', 'Vannlekkasje'], ['royk', 'Røyk'], ['dor', 'Dør']];
const TX = AX + 2 + 26;                        // the tree's spine: under the parent's badge
const rowMid = (k) => AY + 36 + 50 + k * 58 + 21; // a row's badge centre (codeApp: rows 58 apart)

export default {
  id: 'nested',
  title: 'Nested sessions',
  steps: 3,
  notes: [
    'Én prompt deler jobben i tre nested sessions. Hver får sin egen PR.',
    'Røyk lurer på noe. Den spør sessionen som startet den, og den varsler meg.',
    'Jeg svarer der. Svaret går videre til Røyk. Når alle tre er ferdige, slår sessionen dem sammen, tester helheten, merger og deployer. Jeg tok bare produktvalget.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Nested sessions</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.2);max-width:calc(var(--u)*30)">La én session <em>dele opp</em> jobben.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1020, cy: 460 });
    const tip = ctx.$('.tip');
    let P = {};
    let loops = [];

    const reset = () => { loops.forEach((l) => l.kill()); loops = []; svg.innerHTML = ''; delete svg.__k; P = {}; };

    // a message between a nested session and its parent: a dot that runs along the tree line
    const courier = (tl, k, up, at) => {
      const y = rowMid(k), top = rowMid(0) + 27;
      const dot = D.el('circle', { cx: 0, cy: 0, r: 6, style: 'fill: #ffd23f; filter: drop-shadow(0 0 6px rgba(255,210,63,.9))', opacity: 0, 'data-bg': '' }, svg);
      const pts = up ? [[TX + 10, y], [TX, y], [TX, top]] : [[TX, top], [TX, y], [TX + 10, y]];
      tl.set(dot, { attr: { cx: pts[0][0], cy: pts[0][1] }, opacity: 1 }, at);
      tl.to(dot, { attr: { cx: pts[1][0], cy: pts[1][1] }, duration: 0.15, ease: 'none' }, at);
      tl.to(dot, { attr: { cx: pts[2][0], cy: pts[2][1] }, duration: 0.55, ease: 'power1.inOut' }, at + 0.15);
      tl.to(dot, { opacity: 0, duration: 0.2 }, at + 0.7);
    };

    // the notification on your screen: the parent session tells you
    function banner(x, y, w, title, body) {
      const n = D.g(svg, { 'data-unit': '' });
      D.p(n, rr(x, y, w, 132, [18, 18, 18, 18]), '', { style: 'fill: #3a2c22; stroke: var(--deco); filter: drop-shadow(0 10px 14px rgba(0,0,0,.55))', 'stroke-width': 2.5, 'data-body': '' });
      D.p(n, rr(x + 14, y + 14, 28, 28, [7, 7, 7, 7]), '', { style: 'fill: #d97757; stroke: #1a120c', 'stroke-width': 2 });
      D.text(n, x + 28, y + 34, '✻', 'ni', { 'text-anchor': 'middle', style: 'font: 700 18px var(--font-mono); fill: #fff3e3' });
      D.text(n, x + 52, y + 34, 'Claude Code', 'nl', { style: 'font: 700 16px var(--font-display); fill: #e6d8c6' });
      D.text(n, x + w - 16, y + 34, 'nå', 'nn', { 'text-anchor': 'end', style: 'font: 400 15px var(--font-display); fill: #b9a88f' });
      D.text(n, x + 16, y + 70, title, 'nt', { style: 'font: 700 20px var(--font-display); fill: #f3e9da' });
      wrap(body, 40).forEach((l, i) => D.text(n, x + 16, y + 98 + i * 22, l, 'nb', { style: 'font: 400 17px var(--font-display); fill: #e6d8c6' }));
      return n;
    }

    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        const app = codeApp(svg, AX, AY, AW, AH, { size: 18 });
        tl.fromTo(app.root, { opacity: 0, y: 40, scale: 0.97, svgOrigin: `${AX + AW / 2} ${AY + AH}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${AX + AW / 2} ${AY + AH}`, duration: 0.8, ease: 'back.out(1.5)' }, 0.2);
        const m = app.session('top', 'Sensorer', 'work');
        app.show(tl, 'top', 0.2);
        m.user(tl, 'Legg til støtte for tre nye sensorer: vannlekkasje, røyk og dør. Én nested session per sensor, hver med sin egen PR. Si fra når alle er klare.', 0.7);
        m.say(tl, 'Først en felles sensortype, så de ikke kolliderer.', 1.5);
        m.tool(tl, 'Edit', 'src/sensors/types.ts', '+22', 2.0);
        m.say(tl, 'Starter tre nested sessions.', 2.6);
        m.ctx(tl, 40, 0.7, 2);
        // the three deal in under it, indented, and the tree line draws down to them
        const kids = KIDS.map(([key, name]) => app.session(key, name, 'work', { indent: 22 }));
        const last = rowMid(3);
        const tree = D.p(app.root, `M${TX} ${rowMid(0) + 27} V${last - 6} Q${TX} ${last} ${TX + 6} ${last} H${TX + 10}` + [1, 2].map((k) => ` M${TX} ${rowMid(k)} H${TX + 10}`).join(''), '', { style: 'fill: none; stroke: #6b5a48; stroke-linecap: round', 'stroke-width': 2.5, 'data-bg': '' });
        const len = tree.getTotalLength?.() || 400;
        tl.fromTo(tree, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out' }, 3.0);
        tl.fromTo(kids.map((s) => s.row), { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.45, stagger: 0.18, ease: 'back.out(2)' }, 3.1);
        // inside Røyk (not open): it works, then stops on a question for its parent
        const r = app.sessions.royk;
        r.user(tl, 'Legg til røyksensoren.', 0);
        r.tool(tl, 'Edit', 'src/sensors/smoke.ts', '+64', 0);
        P.app = app; P.m = m; P.r = r; P.tree = tree;
      }

      if (i === 1) {
        // Røyk asks its parent, not you; the parent tells you
        const { app, m, r } = P;
        r.say(tl, 'Spør sessionen som startet meg.', 0);
        r.state(tl, 'block', 0.4);
        courier(tl, 2, true, 0.6);
        m.fadeOld(tl, 1.2);
        m.say(tl, 'Røyk spør:', 1.3, { color: '#ffd23f' });
        P.ask = m.ask(tl, 'Varsle alle i husstanden, eller bare eieren?', ['Alle', 'Bare eieren'], 1.4);
        m.state(tl, 'wait', 1.3);
        loops.push(gsap.to(m.blinkRow(), { opacity: 0.3, duration: 0.45, repeat: -1, yoyo: true, delay: instant ? 0 : 2.6 }));
        const b = banner(80, 300, 440, 'Sensorer venter på deg', 'Røyk spør: Varsle alle i husstanden, eller bare eieren?');
        tl.fromTo(b, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.6, ease: 'back.out(1.8)' }, 2.0);
        P.b = b;
        // focus: the question's path (Røyk → parent → you); the other two keep working, dimmed
        ctx.dim(tl, () => ['vann', 'dor'].map((key) => app.sessions[key].row), 0.4);
      }

      if (i === 2) {
        // you answer in the parent; it passes the answer on; everything finishes
        const { app, m, r } = P;
        tl.call(() => { loops.forEach((l) => l.kill()); loops = []; gsap.set(m.blinkRow(), { opacity: 1 }); }, null, 0);
        tl.to(P.b, { opacity: 0, x: -30, duration: 0.35, ease: 'power2.in' }, 0.1);
        tl.to(P.ask.options[0], { scale: 1.08, transformOrigin: '50% 50%', duration: 0.15, yoyo: true, repeat: 1 }, 0.4);
        m.user(tl, 'Alle', 0.7);
        m.state(tl, 'work', 0.8);
        m.say(tl, 'Sendt videre til Røyk.', 1.0);
        courier(tl, 2, false, 1.2);
        r.user(tl, 'Alle i husstanden.', 1.9);
        r.state(tl, 'work', 1.9);
        // each nested session finishes with a pop on its badge; then the parent reports
        [['vann', 1], ['royk', 2], ['dor', 3]].forEach(([key, k], n) => {
          const at = 2.6 + n * 0.45;
          app.sessions[key].state(tl, 'done', at);
          const bx = AX + 2 + 22 + 26, by = rowMid(k);
          const ring = D.el('circle', { cx: bx, cy: by, r: 12, style: 'fill: none; stroke: #8fe3a2', 'stroke-width': 4, opacity: 0, 'data-bg': '' }, svg);
          tl.fromTo(ring, { opacity: 1, attr: { r: 10 } }, { opacity: 0, attr: { r: 40 }, duration: 0.6, ease: 'power2.out', immediateRender: false }, at);
        });
        // the parent brings the three together: merges them, tests the whole, merges the PRs and deploys
        m.fadeOld(tl, 4.0);
        m.say(tl, 'Alle tre ferdige. Slår dem sammen.', 4.1);
        m.tool(tl, 'Bash', 'git merge sensor/vann sensor/royk sensor/dor', 'Ingen konflikter', 4.7, { tone: '#8fe3a2' });
        m.tool(tl, 'Bash', 'npm test', '✓ Alle grønne', 5.4, { tone: '#8fe3a2' });
        m.tool(tl, 'Bash', 'gh pr merge ×3', '3 PR-er merget til main', 6.1, { tone: '#8fe3a2' });
        m.tool(tl, 'Bash', 'npm run deploy', 'Live', 6.8, { tone: '#8fe3a2' });
        m.say(tl, 'Sensorene er live.', 7.5, { color: '#8fe3a2' });
        m.state(tl, 'done', 7.5);
        boom(tl, svg, AX + 125, rowMid(0), 7.6, { n: 30, spread: 300, coins: 4, ring: '#8fe3a2' });
        tl.call(() => D.milestone(1), null, 7.6);
        ctx.dim(tl, () => ['vann', 'dor'].map((key) => app.sessions[key].row), 0);
        ctx.dim(tl, [], 2.6);
      }
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    return { ...s, dispose() { loops.forEach((l) => l.kill()); } };
  },
};
