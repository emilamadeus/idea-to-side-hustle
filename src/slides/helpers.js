import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { codeApp } from '../engine/console.js';

/*
  Tip: the lead (the agent in a session) does the work itself; helpers (subagents) for
  research. Shown in the Claude Code app.
    0. The lead works: Read, Edit, Bash, the context fills steadily.
    1. A research helper: a short Task block comes back in seconds, the lead uses the answer.
  The failure case (a helper that finishes without reporting back while the lead waits) is
  the watchdog's job on the next slide (watchdog step 5), so it is told once, there.

  Beside the app, the context as something you can see: the lead holds a tall pile of cards (the
  conversation so far, one more per message and tool call); a helper gets one slip with its errand.
  The answer comes back as one more card on the lead's pile.

  Layout zones (svg units):
    tip        x 80–540, y 110–260
    piles      lead x 80–300, helper x 330–540: labels y 330, cards from y 354 (34 tall, 6 apart)
    app        x 560–1480, y 150–760: sessions x 562–732, conversation x 734–1238,
               helpers panel x 1240–1478 (each helper with its run time)
*/

const AX = 560, AY = 150, AW = 920, AH = 610;

export default {
  id: 'helpers',
  title: 'Hjelpere',
  steps: 2,
  notes: [
    'Leaden gjør jobben selv. Den har hele konteksten.',
    'Hjelper til research: kort oppdrag, svar på sekunder. Gi den en hel jobb, og den kan bli ferdig uten å si fra. Det tar vakta på neste.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Sessions</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Bruk hjelpere<br>til <em>research</em>,<br>ikke til jobben.</h2>`;
    const svg = D.stage(el);
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; P = {}; };

    // a context card: what the agent carries with it
    const CH = 34, CG = 6, LX = 80, LW = 220, HX = 330, HW = 210, CY = 354;
    function card(x, y, w, label, { tone = 'var(--fg)', fill = '#1d1510', stroke = 'var(--deco)' } = {}) {
      const g = D.g(svg, { 'data-unit': '' });
      D.el('rect', { x, y, width: w, height: CH, rx: 6, style: `fill: ${fill}; stroke: ${stroke}`, 'stroke-width': 2 }, g);
      D.text(g, x + 12, y + 22, label, 'cc', { style: `font: 700 13px var(--font-mono); fill: ${tone}` });
      return g;
    }
    const leadCard = (tl, label, at, opts) => {
      const n = P.lead.length, c = card(LX, CY + n * (CH + CG), LW, label, opts);
      P.lead.push(c);
      tl.fromTo(c, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, at);
      tl.call(() => { P.count.textContent = `${P.lead.length} KORT`; }, null, at);
      return c;
    };

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        const app = codeApp(svg, AX, AY, AW, AH, { size: 18, sidebar: 170, panel: 240 });
        P.app = app;
        tl.fromTo(app.root, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2);
        const t = app.session('app', 'Appen', 'work');
        app.show(tl, 'app', 0.2);
        t.user(tl, 'Lag rapportsiden.', 0.6);
        t.tool(tl, 'Read', 'src/rapport.ts', '212 linjer', 1.1);
        t.tool(tl, 'Edit', 'src/rapport.ts', '+48 −3', 1.8);
        t.tool(tl, 'Bash', 'npm test', '24 bestått', 2.5);
        t.ctx(tl, 180, 0.6, 2.4);
        P.t = t;
        // the lead's context: what came before, then one card per message and tool call
        P.lead = [];
        const heads = D.g(svg, { 'data-unit': '' });
        D.text(heads, LX, 330, 'LEADEN', 'lh', { style: 'font: 700 14px var(--font-mono); letter-spacing: .14em; fill: var(--accent-2)' });
        P.count = D.text(heads, LX + LW, 330, '', 'lc', { 'text-anchor': 'end', style: 'font: 700 13px var(--font-mono); fill: var(--muted)' });
        D.text(heads, HX, 330, 'HJELPEREN', 'hh', { style: 'font: 700 14px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
        tl.fromTo(heads, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3);
        ['CLAUDE.md', 'spec.html', 'Planen', 'Forrige oppgave'].forEach((l, k) => leadCard(tl, l, 0.35 + k * 0.08, { tone: 'var(--muted)' }));
        [['Lag rapportsiden', 0.6], ['Read rapport.ts', 1.1], ['Edit rapport.ts', 1.8], ['Bash npm test', 2.5]].forEach(([l, at]) => leadCard(tl, l, at));
      }

      if (i === 1) {
        // a research helper: short errand, quick answer
        const t = P.t;
        t.fadeOld(tl, 0);
        const h1 = P.app.helper('DVR-innlogging');
        tl.fromTo(h1.g, { opacity: 0, x: 20 }, { opacity: 1, x: 0, duration: 0.3 }, 0.3);
        h1.run(tl, 0.3, { from: 0, to: 12, dur: 1.4 });
        h1.done(tl, 1.7);
        t.agent(tl, 'Finn DVR-innlogging', '3 verktøykall · 12s', 1.8, { result: 'Token i header, fornyes hver time.' });
        t.tool(tl, 'Edit', 'src/dvr.ts', '+12 −2', 2.6);
        t.ctx(tl, 210, 2.6, 0.6);
        // the helper's whole context: one slip. Its answer joins the lead's pile.
        const slip = card(HX, CY, HW, 'Finn DVR-innlogging', { fill: '#1f2420', stroke: '#3f5a48' });
        tl.fromTo(slip, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.3 }, 0.3);
        const ans = card(HX, CY + CH + CG, HW, '✓ Token i header', { tone: '#8fe3a2', fill: '#1f2420', stroke: '#3f5a48' });
        tl.fromTo(ans, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.7);
        leadCard(tl, 'Svar: token i header', 1.9, { tone: '#8fe3a2' });
        leadCard(tl, 'Edit dvr.ts', 2.6);
      }

      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
