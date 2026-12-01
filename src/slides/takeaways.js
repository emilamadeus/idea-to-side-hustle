import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { vedTruck } from '../engine/props.js';
import { relaySend, onRelay } from '../engine/relay.js';

/*
  Closing: every standalone tip from the talk on one drawing sheet, short enough to photograph.
  The second half of the subtitle ("ta med deg grepene til jobb i morgen").
    0. The journey is drawn as a route with five stations. The firewood truck drives it from Idé
       to Lansering; as it passes a station, the station lights and that stage's tips drop in under
       it as numbered tags. Then the strip below fills with the tips from the rest of the talk
       (Arbeidsflyt and Bak kulissene).
    1. Live: every phone gets the list (pick-start on the relay) and taps the one they will try
       tomorrow. Each pick puts a count on that tip's corner; the room's top three get an orange
       edge. The phone keeps its pick when the round ends (pick-end, on leaving the step).

  Layout zones (svg units):
    tip      x 80–540, y 110–240
    route    y 290 (truck above it, y 200–290 with its Christmas tree), stations at the column centres
    columns  five, 288 wide, centres x 224 … 1376: label y 334, tags from y 352 (264 × 56, 6 apart, ≤ 5: to y 656)
    strip    y 660–790: label x 80–280, chips x 300–1270 in three rows
    counts   step 1: a badge on each picked tip's top-right corner (overlaps its edge on purpose)
*/

const STAGES = [
  { stage: 'Idé', tips: ['Sjekk ideen før du starter'] },
  { stage: 'Plan', tips: ['La agenten føre en levende spec', 'Definer hele scopet før du starter', 'La agenten intervjue deg først', 'La agenten legge planen', 'Del opp instruksjonsfilene'] },
  { stage: 'Bygg', tips: ['Se flere forslag før du velger retning', 'Lag et referansebilde før du bygger', 'Beskriv målet, ikke veien', 'Commit etter hvert steg'] },
  { stage: 'Kvalitet', tips: ['La agenten sjekke sitt eget arbeid', 'Gi agenten øyne', 'Vis feilen på et skjermbilde', 'Ny session når agenten bare fikser symptomer', 'Les diffen, ikke oppsummeringen'] },
  { stage: 'Lansering', tips: ['Lanser før det er perfekt', 'Lanser på gratisnivå'] },
];
const REST = [
  'Én session per oppgave', 'Global CLAUDE.md for vanene dine', 'Hjelpere til research, ikke jobben', 'En vakt hvert 10. minutt', 'Varsel når sessionen trenger deg',
  'Medium effort er nok', 'Gjør det du gjentar til en skill', 'La agenten følge andre team', 'Claude og ChatGPT via én fil',
];
const ROUTE = 290, X0 = 100, X1 = 1500;
const cx = (k) => 224 + k * 288;
const TW = 264, TH = 56, TG = 6, TY = 352; // five tags fit above the strip (Plan and Kvalitet have five)
const INK = '#1a120c';

// words into lines of at most n characters
const wrap = (s, n) => s.split(' ').reduce((ls, w) => {
  const last = ls[ls.length - 1];
  if (last && (last + ' ' + w).length <= n) ls[ls.length - 1] = last + ' ' + w; else ls.push(w);
  return ls;
}, []);

export default {
  id: 'takeaways',
  title: 'Grepene',
  room: true, // step 1: the room picks a tip on their phones (a badge in the zoom-out)
  steps: 2,
  notes: [
    'Alt på ett ark. Ta bilde av det.',
    'Og nå: hvilket grep prøver du i morgen? Velg ett på telefonen. Telefonen husker det for deg.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Ta med deg</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Grepene, på <em>ett ark</em>.</h2>`;
    const svg = D.stage(el);
    const tip = ctx.$('.tip');
    let P = { items: [] };

    const truck = (parent) => vedTruck(parent, { 'data-bg': '' }, { tree: true }); // the last run before Christmas
    const tag = (parent, x, y, n, text) => {
      const g = D.g(parent, { 'data-unit': '' });
      const box = D.el('rect', { x, y, width: TW, height: TH, rx: 8, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, g);
      P.items.push({ k: String(n), label: text, box, x, y, w: TW });
      D.text(g, x + 16, y + 24, String(n).padStart(2, '0'), 'tn', { style: 'font: 700 14px var(--font-mono); fill: var(--accent-2)' });
      const lines = wrap(text, 22);
      lines.slice(0, 2).forEach((l, i) => D.text(g, x + 50, y + (lines.length > 1 ? 24 + i * 21 : 34), l, 'tt', { style: 'font: 700 18px var(--font-display); fill: var(--fg)' }));
      return g;
    };

    const reset = () => { svg.innerHTML = ''; P = { items: [] }; };
    // the room's picks: a count on each picked tip, an orange edge on the top three
    const counts = {};
    const paint = () => {
      const top = Object.entries(counts).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
      (P.items || []).forEach((it) => {
        const c = counts[it.k] || 0, on = top.includes(it.k);
        it.box.setAttribute('style', `fill: #1d1510; stroke: ${on ? 'var(--accent)' : 'var(--deco)'}`);
        it.box.setAttribute('stroke-width', on ? 3.5 : 2);
        if (!c) { it.badge?.remove(); it.badge = null; return; }
        if (!it.badge) {
          it.badge = D.g(svg, { 'data-overlap-ok': '' });
          D.el('circle', { cx: it.x + it.w - 6, cy: it.y + 2, r: 14, 'stroke-width': 2.5 }, it.badge);
          D.text(it.badge, it.x + it.w - 6, it.y + 7.5, '', 'pc', { 'text-anchor': 'middle', style: 'font: 800 15px var(--font-display); fill: #1a120c' });
          gsap.fromTo(it.badge, { scale: 0.3, svgOrigin: `${it.x + it.w - 6} ${it.y + 2}` }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
        }
        it.badge.firstChild.setAttribute('style', `fill: ${on ? 'var(--accent)' : 'var(--accent-2)'}; stroke: #1a120c`);
        it.badge.lastChild.textContent = String(c);
      });
    };
    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 1) {
        // the room picks the tip they will try tomorrow
        Object.keys(counts).forEach((k) => delete counts[k]); // a new round on the relay starts from zero
        const live = !instant && !ctx.deck?.instant;
        tl.call(() => relaySend({ type: 'pick-start', id: 'tomorrow', title: 'Hvilket grep prøver du i morgen?',
          items: P.items.map(({ k, label }) => ({ k, label })) }, live), null, 0.3);
        return tl;
      }
      stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
      stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
      tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
      // the route and its stations
      const bg = D.g(svg, { 'data-bg': '' });
      const road = D.p(bg, `M${X0} ${ROUTE} H${X1}`, '', { style: 'fill: none; stroke: var(--deco); stroke-dasharray: 12 9', 'stroke-width': 3 });
      tl.add(D.drawOn(road, { duration: 1.0 }), 0.3);
      P.stations = STAGES.map((s, k) => {
        const dot = D.el('circle', { cx: cx(k), cy: ROUTE, r: 10, style: 'fill: #16100b; stroke: var(--deco)', 'stroke-width': 3 }, bg);
        tl.fromTo(dot, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.5 + k * 0.08);
        return dot;
      });
      // the truck drives the journey; each station lights as it passes, and its tips drop in
      const tr = truck(svg);
      const DRIVE = 4.2, T0 = 1.0;
      const at = (x) => T0 + ((x - 40 - (X0 - 70)) / ((X1 - 50) - (X0 - 70))) * DRIVE; // when the truck's middle passes x
      tl.fromTo(tr, { x: X0 - 70, y: ROUTE, opacity: 0 }, { opacity: 1, duration: 0.3 }, T0 - 0.2);
      tl.fromTo(tr, { x: X0 - 70 }, { x: X1 - 50, duration: DRIVE, ease: 'none', immediateRender: false }, T0);
      let n = 0;
      STAGES.forEach((s, k) => {
        const t = at(cx(k));
        tl.to(P.stations[k], { attr: { style: `fill: #ffd23f; stroke: ${INK}` }, duration: 0.2 }, t);
        tl.fromTo(P.stations[k], { scale: 1.6, svgOrigin: `${cx(k)} ${ROUTE}` }, { scale: 1, svgOrigin: `${cx(k)} ${ROUTE}`, duration: 0.4, ease: 'back.out(3)' }, t);
        const head = D.text(svg, cx(k), 334, s.stage.toUpperCase(), 'sh', { 'text-anchor': 'middle', 'data-unit': '', style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--accent)' });
        tl.fromTo(head, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t);
        s.tips.forEach((text, j) => {
          const g = tag(svg, cx(k) - TW / 2, TY + j * (TH + TG), ++n, text);
          tl.fromTo(g, { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, t + 0.15 + j * 0.12);
        });
      });
      // the rest of the talk, in a strip below
      const tEnd = T0 + DRIVE + 0.3;
      const strip = D.g(svg, { 'data-unit': '' });
      D.text(strip, 80, 688, 'ARBEIDSFLYT', 'rl', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--accent)' });
      D.text(strip, 80, 712, 'OG BAK KULISSENE', 'rl2', { style: 'font: 700 13px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
      tl.fromTo(strip, { opacity: 0 }, { opacity: 1, duration: 0.4 }, tEnd);
      const CW = (1270 - 300 - 2 * 14) / 3; // ends at x 1270, clear of the title block
      REST.forEach((text, j) => {
        const x = 300 + (j % 3) * (CW + 14), y = 662 + Math.floor(j / 3) * 44;
        const g = D.g(svg, { 'data-unit': '' });
        const box = D.el('rect', { x, y, width: CW, height: 36, rx: 18, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, g);
        P.items.push({ k: String(n + 1), label: text, box, x, y, w: CW });
        D.text(g, x + 18, y + 24, String(++n).padStart(2, '0'), 'cn', { style: 'font: 700 13px var(--font-mono); fill: var(--accent-2)' });
        D.text(g, x + 48, y + 24, text, 'ct', { style: 'font: 700 14px var(--font-display); fill: var(--fg)' });
        tl.fromTo(g, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, tEnd + 0.2 + j * 0.08);
      });
      // the truck has delivered: it fades at the end of the road
      tl.to(tr, { opacity: 0, duration: 0.5 }, T0 + DRIVE + 0.1);
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    const offRelay = onRelay((m) => {
      if (m.type !== 'pick-vote' || m.id !== 'tomorrow') return;
      counts[m.b] = (counts[m.b] || 0) + 1;
      if (m.prev) counts[m.prev] = Math.max(0, (counts[m.prev] || 0) - 1);
      paint();
    });
    const end = () => relaySend({ type: 'pick-end' });
    return {
      ...s,
      step(n, dir) { if (n === 0) end(); s.step(n, dir); },
      dispose() { offRelay(); end(); s.dispose?.(); },
    };
  },
};
