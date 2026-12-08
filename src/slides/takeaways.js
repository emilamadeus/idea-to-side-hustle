import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { TIPS } from '../engine/tips.js';
import { vedTruck } from '../engine/props.js';
import { relaySend, onRelay, relayState } from '../engine/relay.js';
import { glow, lit, burst as rawBurst, coin } from '../engine/juice.js';

// juice.burst's ring renders at full opacity from the moment it is built (its fromTo renders
// immediately); hide it until the burst goes off
const burst = (tl, parent, x, y, at, o) => { const g = rawBurst(tl, parent, x, y, at, o); gsap.set(g.children[1], { opacity: 0 }); return g; };

/*
  Closing: every standalone tip from the talk on one drawing sheet, short enough to photograph.
  The second half of the subtitle ("ta med deg grepene til jobb i morgen").
    0. The journey is drawn as a route with five stations. The firewood truck drives it from Idé
       to Lansering; as it passes a station, the station lights and that stage's tips drop in under
       it as numbered tags. Then the strip below fills with the tips from the rest of the talk
       (Arbeidsflyt and Bak kulissene).
    1. Live: every phone gets the list (pick-start on the relay) and taps the one they will try
       tomorrow. Each pick shows who picked (their name in their colour pops on the tip, then
       shrinks into its count), puts a count on that tip's corner, and the room's top three get an
       orange edge and a rank medal (1 gold, 2 silver, 3 bronze) on the left corner that cuts to
       the new tip when the ranking changes. The road lights up from the left as more of the room
       has picked (VALGT n / people at its end); everyone in: a burst. The phone keeps its pick
       when the round ends (pick-end, on leaving the step).

  Layout zones (svg units):
    tip      x 80–540, y 110–240
    route    y 290 (truck above it, y 200–290 with its Christmas tree), stations at the column centres
    columns  five, 288 wide, centres x 224 … 1376: label y 334, tags from y 352 (264 × 56, 6 apart, ≤ 5: to y 656)
    strip    y 660–786: label x 80–280, chips x 300–1500, four across in three rows (row 3 ends above the title block)
    counts   step 1: a badge on each picked tip's top-right corner, a rank medal on the top three's
             top-left corner (both overlap the edge on purpose); progress on the road, its count
             right-aligned at x 1500, y 270
*/

// the tips come from the cards the phones take home (src/engine/tips.js), so the two never drift
const STAGES = ['Idé', 'Plan', 'Bygg', 'Kvalitet', 'Lansering'].map((stage) => ({ stage, tips: TIPS.filter((t) => t.stage === stage).map((t) => t.tip) }));
const REST = ['sessions', 'global-md', 'helpers', 'watchdog', 'nested', 'remote', 'effort', 'skills', 'gateway', 'asset-loop'].map((id) => TIPS.find((t) => t.id === id).tip);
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
    glow(svg, { cx: 800, cy: 470 });
    const tip = ctx.$('.tip');
    let P = { items: [] };
    // a lit tag: a slab under it, a warm gradient face, a thin highlight along the top
    const face = (g, x, y, w, h, rx) => {
      D.el('rect', { x, y: y + 4, width: w, height: h, rx, style: 'fill: #000; opacity: .5' }, g);
      const box = D.el('rect', { x, y, width: w, height: h, rx, style: `fill: ${lit(svg, '#2a1f17', { hi: 0.14, lo: 0.35 })}; stroke: var(--deco)`, 'stroke-width': 2 }, g);
      D.el('rect', { x: x + rx * 0.6, y: y + 3, width: w - rx * 1.2, height: 2.5, rx: 1.25, style: 'fill: #fff3e3; opacity: .16' }, g);
      return box;
    };

    const truck = (parent) => vedTruck(parent, { 'data-bg': '' }, { tree: true }); // the last run before Christmas
    const tag = (parent, x, y, n, text) => {
      const g = D.g(parent, { 'data-unit': '' });
      const box = face(g, x, y, TW, TH, 8);
      P.items.push({ k: String(n), label: text, box, x, y, w: TW, h: TH });
      D.text(g, x + 16, y + 24, String(n).padStart(2, '0'), 'tn', { style: 'font: 700 14px var(--font-mono); fill: var(--accent-2)' });
      const lines = wrap(text, 22);
      lines.slice(0, 2).forEach((l, i) => D.text(g, x + 50, y + (lines.length > 1 ? 24 + i * 21 : 34), l, 'tt', { style: 'font: 700 18px var(--font-display); fill: var(--fg)' }));
      return g;
    };

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = { items: [] }; pickers.clear(); allIn = false; };
    // the room's picks: a count on each picked tip, an orange edge and a rank medal on the top three
    const counts = {};
    const pickers = new Set(); // who has picked (a changed mind is still one)
    let allIn = false;
    const RANK = ['#ffd23f', '#d9dde3', '#d08a4e'];
    const paint = () => {
      const top = Object.entries(counts).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1] || +a[0] - +b[0]).slice(0, 3).map(([k]) => k);
      (P.items || []).forEach((it) => {
        const c = counts[it.k] || 0, r = top.indexOf(it.k), on = r >= 0;
        it.box.style.stroke = on ? 'var(--accent)' : 'var(--deco)';
        it.box.setAttribute('stroke-width', on ? 3.5 : 2);
        const bx = it.x + it.w - 6, by = it.y + 2;
        if (!c) { it.badge?.remove(); it.badge = null; it.shown = 0; }
        else {
          if (!it.badge) {
            it.badge = D.g(svg, { 'data-overlap-ok': '' });
            gsap.fromTo(it.badge, { scale: 0.2, svgOrigin: `${bx} ${by}` }, { scale: 1, svgOrigin: `${bx} ${by}`, duration: 0.5, ease: 'elastic.out(1, 0.45)' });
          } else if (it.shown !== c) gsap.fromTo(it.badge, { scale: 1.45, svgOrigin: `${bx} ${by}` }, { scale: 1, svgOrigin: `${bx} ${by}`, duration: 0.45, ease: 'back.out(3)' });
          it.badge.innerHTML = '';
          if (on) coin(it.badge, bx, by, 15, String(c));
          else {
            D.el('circle', { cx: bx, cy: by + 2, r: 14, style: 'fill: #6a4a08' }, it.badge);
            D.el('circle', { cx: bx, cy: by, r: 14, style: `fill: ${lit(svg, '#ffd23f', { hi: 0.4, lo: 0.3 })}; stroke: #1a120c; stroke-width: 2.5` }, it.badge);
            D.text(it.badge, bx, by + 5.5, String(c), 'pc', { 'text-anchor': 'middle', style: 'font: 800 15px var(--font-display); fill: #1a120c' });
          }
          it.shown = c;
        }
        // the rank medal: cut (out here, in there), never flown across the other tips
        const rk = on ? r : -1;
        if (it.rank !== rk) {
          if (it.medal) { const m = it.medal; gsap.to(m, { scale: 0, svgOrigin: `${it.x + 2} ${by}`, opacity: 0, duration: 0.2, ease: 'power2.in', onComplete: () => m.remove() }); it.medal = null; }
          if (rk >= 0) {
            const m = D.g(svg, { 'data-overlap-ok': '' });
            D.el('circle', { cx: it.x + 2, cy: by + 2.5, r: 13, style: 'fill: #1a120c' }, m);
            D.el('circle', { cx: it.x + 2, cy: by, r: 13, style: `fill: ${lit(svg, RANK[rk], { hi: 0.5, lo: 0.4 })}; stroke: #1a120c; stroke-width: 2.5` }, m);
            D.text(m, it.x + 2, by + 5.5, String(rk + 1), 'rk', { 'text-anchor': 'middle', style: 'font: 900 15px var(--font-display); fill: #1a120c' });
            gsap.fromTo(m, { scale: 0, rotation: -90, svgOrigin: `${it.x + 2} ${by}` }, { scale: 1, rotation: 0, svgOrigin: `${it.x + 2} ${by}`, duration: 0.6, ease: 'elastic.out(1, 0.45)', delay: 0.15 });
            it.medal = m;
          }
          it.rank = rk;
        }
      });
      progress();
    };
    // how much of the room has picked: the road lights up from the left, the count at its end
    const progress = () => {
      if (!P.fill) return;
      const total = Math.max(pickers.size, (relayState.people || []).length);
      const f = total ? pickers.size / total : 0;
      gsap.to(P.fill, { attr: { width: (X1 - X0) * f }, duration: 0.7, ease: 'power3.out' });
      P.count.textContent = `VALGT ${pickers.size} / ${total}`;
      gsap.fromTo(P.count, { scale: 1.2, svgOrigin: `${X1} 262` }, { scale: 1, svgOrigin: `${X1} 262`, duration: 0.4, ease: 'back.out(3)' });
      if (!allIn && total > 1 && pickers.size >= total) {
        allIn = true;
        const t = gsap.timeline();
        burst(t, svg, X1, ROUTE, 0.6, { n: 30, spread: 300, coins: 5, party: true });
        t.call(() => D.milestone(1.2), null, 0.6);
        ctx.track(t);
      }
    };
    // who just picked: their name, in their colour, pops on the tip and shrinks into its count
    const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
    const who = (p, k) => {
      const it = (P.items || []).find((x) => x.k === String(k));
      if (!it || !p) return;
      const name = String(p.name || 'Gjest').split(/\s+/)[0].slice(0, 12);
      const color = DOT[((p.n || 1) - 1) % DOT.length];
      const cx = it.x + it.w / 2, cy = it.y + (it.h || 36) / 2;
      const g = D.g(svg, { 'data-bg': '' });
      const w = name.length * 11 + 44;
      D.el('rect', { x: cx - w / 2, y: cy - 16, width: w, height: 32, rx: 16, style: `fill: #16100b; stroke: ${color}; stroke-width: 3` }, g);
      D.el('circle', { cx: cx - w / 2 + 17, cy, r: 7, style: `fill: ${color}` }, g);
      D.text(g, cx - w / 2 + 31, cy + 6, name, 'wn', { style: `font: 800 17px var(--font-display); fill: ${color}` });
      const bx = it.x + it.w - 6, by = it.y + 2;
      const t = gsap.timeline({ onComplete: () => g.remove() });
      t.fromTo(g, { scale: 0.3, opacity: 0, svgOrigin: `${cx} ${cy}` }, { scale: 1, opacity: 1, svgOrigin: `${cx} ${cy}`, duration: 0.4, ease: 'back.out(2.6)' }, 0);
      t.to(g, { x: bx - cx, y: by - cy, scale: 0.2, opacity: 0, svgOrigin: `${cx} ${cy}`, duration: 0.45, ease: 'power3.in' }, 1.0);
      t.call(paint, null, 1.4);
      ctx.track(t);
    };
    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 1) {
        // the room picks the tip they will try tomorrow
        Object.keys(counts).forEach((k) => delete counts[k]); // a new round on the relay starts from zero
        pickers.clear(); allIn = false;
        const live = !instant && !ctx.deck?.instant;
        P.fill = D.el('rect', { x: X0, y: ROUTE - 4, width: 0, height: 8, rx: 4, 'data-bg': '', style: `fill: ${lit(svg, '#ff5a1f', { hi: 0.4, lo: 0.3 })}; filter: drop-shadow(0 0 8px rgba(255,122,47,.6))` }, svg);
        svg.insertBefore(P.fill, P.stations[0].parentNode.nextSibling);
        P.count = D.text(svg, X1, 270, '', 'vc', { 'text-anchor': 'end', style: 'font: 700 15px var(--font-mono); letter-spacing: .14em; fill: var(--accent-2)' });
        progress();
        tl.fromTo(P.count, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(2)' }, 0.2);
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
        const dot = D.el('circle', { cx: cx(k), cy: ROUTE, r: 11, style: 'fill: #16100b; stroke: var(--deco)', 'stroke-width': 3 }, bg);
        tl.fromTo(dot, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.5 + k * 0.08);
        return dot;
      });
      // the truck drives the journey; each station lights as it passes, and its tips drop in
      const tr = truck(svg);
      const DRIVE = 4.2, T0 = 1.0;
      const at = (x) => T0 + ((x - 40 - (X0 - 70)) / ((X1 - 50) - (X0 - 70))) * DRIVE; // when the truck's middle passes x
      tl.fromTo(tr, { x: X0 - 70, y: ROUTE, opacity: 0 }, { opacity: 1, duration: 0.3 }, T0 - 0.2);
      tl.fromTo(tr, { x: X0 - 70 }, { x: X1 - 50, duration: DRIVE, ease: 'none', immediateRender: false }, T0);
      tl.fromTo(tr, { y: ROUTE }, { y: ROUTE - 3, duration: 0.14, yoyo: true, repeat: Math.floor(DRIVE / 0.14) - 1, ease: 'sine.inOut', immediateRender: false }, T0); // the suspension
      let n = 0;
      STAGES.forEach((s, k) => {
        const t = at(cx(k));
        tl.call(() => { P.stations[k].style.fill = lit(svg, '#ffd23f', { hi: 0.5, lo: 0.35 }); P.stations[k].style.stroke = INK; }, null, t);
        tl.fromTo(P.stations[k], { scale: 1.9, svgOrigin: `${cx(k)} ${ROUTE}` }, { scale: 1, svgOrigin: `${cx(k)} ${ROUTE}`, duration: 0.6, ease: 'elastic.out(1, 0.4)', immediateRender: false }, t);
        burst(tl, svg, cx(k), ROUTE, t, { n: 8, spread: 110, coins: 0 });
        const head = D.text(svg, cx(k), 334, s.stage.toUpperCase(), 'sh', { 'text-anchor': 'middle', 'data-unit': '', style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--accent)' });
        tl.fromTo(head, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t);
        s.tips.forEach((text, j) => {
          const g = tag(svg, cx(k) - TW / 2, TY + j * (TH + TG), ++n, text);
          tl.fromTo(g, { opacity: 0, y: -14, scale: 0.94, transformOrigin: '50% 0%' }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(2.2)' }, t + 0.15 + j * 0.12);
        });
      });
      // the rest of the talk, in a strip below
      const tEnd = T0 + DRIVE + 0.3;
      const strip = D.g(svg, { 'data-unit': '' });
      D.text(strip, 80, 688, 'ARBEIDSFLYT', 'rl', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--accent)' });
      D.text(strip, 80, 712, 'OG BAK KULISSENE', 'rl2', { style: 'font: 700 13px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
      tl.fromTo(strip, { opacity: 0 }, { opacity: 1, duration: 0.4 }, tEnd);
      const CW = (1500 - 300 - 3 * 12) / 4; // four across to x 1500; the third row ends at y 786, above the title block (y 790)
      REST.forEach((text, j) => {
        const x = 300 + (j % 4) * (CW + 12), y = 662 + Math.floor(j / 4) * 44;
        const g = D.g(svg, { 'data-unit': '' });
        const box = face(g, x, y, CW, 36, 18);
        P.items.push({ k: String(n + 1), label: text, box, x, y, w: CW, h: 36 });
        D.text(g, x + 14, y + 24, String(++n).padStart(2, '0'), 'cn', { style: 'font: 700 13px var(--font-mono); fill: var(--accent-2)' });
        D.text(g, x + 42, y + 24, text, 'ct', { style: 'font: 700 14px var(--font-display); fill: var(--fg)' });
        tl.fromTo(g, { opacity: 0, y: 10, scale: 0.94, transformOrigin: '50% 50%' }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(2.2)' }, tEnd + 0.2 + j * 0.08);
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
      if (m.p?.id) pickers.add(m.p.id);
      if (m.p && P.count?.isConnected && !ctx.deck?.instant) who(m.p, m.b); else paint();
    });
    const end = () => relaySend({ type: 'pick-end' });
    return {
      ...s,
      step(n, dir) { if (n === 0) end(); s.step(n, dir); },
      dispose() { offRelay(); end(); s.dispose?.(); },
    };
  },
};
