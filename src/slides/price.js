import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { onRelay, relaySend, relayState } from '../engine/relay.js';
import { glow, defs, marble, lit, floor, burst, slam } from '../engine/juice.js';

/*
  The room sets the price. Right after the idea check: what would you pay for a sack of
  firewood, delivered? Every phone gets a slider (50–300 kr); each answer is a dot in the
  person's colour, stacked over its price, and the room's middle answer is the price, live.
    0. The question; the dots arrive and move as people drag. The number follows the median.
    1. Locked: the price is stamped, and the shop opens at that price later (go-live, the phones).
  No answers: the price stays 129 kr.
  Before the first answer the chart holds the question as a picture: a sack of firewood with a
  blank price tag ("? kr"). The first dot sends it away; locked with no answers, the tag shows
  the price it opens with.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    price      x 80–540, y 280–580: label y 280, number y 470 (x 80–360), kr beside it (x 372), count y 560;
               stamp above the kr (x 382–528, y 365–425)
    sack       x 926–1320, y 340–640 (with its tag), until the first answer
    chart      x 600–1480, y 200–700: dots stacked up from y 640 (r 11), axis y 660, ticks y 690;
               median line x at the median, label above the tallest stack (y ≥ 206)
*/

const MIN = 50, MAX = 300, STEP = 10;
const X0 = 630, X1 = 1450, BASE = 640, TOP = 240;
const xOf = (kr) => X0 + ((kr - MIN) / (MAX - MIN)) * (X1 - X0);
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const median = (vals) => {
  if (!vals.length) return null;
  const v = [...vals].sort((a, b) => a - b), m = v.length >> 1;
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 20) * 10;
};

export default {
  id: 'price',
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: 'Dere setter prisen',
  steps: 2,
  notes: [
    'Ta frem telefonen. Hva ville dere betalt for en sekk ved, levert på døra? Dra.',
    'Prisen er satt. Dette blir prisen når butikken åpner.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Idé</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Dere setter<br><em>prisen</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1000, cy: 560 });
    const tip = ctx.$('.tip');
    let P = {};
    const votes = new Map();   // id → { kr, n, dot }
    let opened = false, closed = false;

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; votes.clear(); };

    // stack every column, cutting a dot to its new place (never sliding it through others)
    // the sack holds the chart until the first answer
    const sackAway = () => { if (P.sack && votes.size && !P.sackGone) { P.sackGone = true; gsap.to(P.sack, { opacity: 0, scale: 0.85, svgOrigin: '1040 520', duration: 0.4 }); } };
    function sack() {
      const g = D.g(svg, { 'data-unit': '' });
      floor(g, 1040, 628, 120);
      // logs sticking out of the neck
      [[1000, 372], [1030, 360], [1060, 368], [1088, 376], [1016, 388], [1050, 386], [1078, 392]].forEach(([cx, cy]) => {
        D.el('circle', { cx, cy, r: 17, style: `fill: ${lit(svg, '#c9935a', { hi: 0.35 })}; stroke: #1a120c`, 'stroke-width': 2.5 }, g);
        D.el('circle', { cx, cy, r: 8, style: 'fill: none; stroke: #8a5a34', 'stroke-width': 2 }, g);
      });
      // the sack
      D.p(g, 'M952 610 Q926 500 968 404 L1112 404 Q1154 500 1128 610 Q1040 640 952 610 Z', '', { style: `fill: ${lit(svg, '#b8895a', { dir: 'h', hi: 0.3, lo: 0.5 })}; stroke: #1a120c`, 'stroke-width': 3, 'stroke-linejoin': 'round' });
      D.p(g, 'M984 420 Q962 500 976 590', '', { 'data-bg': '', style: 'fill: none; stroke: #fff; opacity: .22; stroke-width: 10; stroke-linecap: round' }); // the light on its side
      D.p(g, 'M964 432 Q1040 444 1116 432', '', { style: 'fill: none; stroke: #1a120c', 'stroke-width': 3, 'stroke-linecap': 'round' });
      D.p(g, 'M982 480 q20 6 40 0 M1046 520 q22 6 44 0 M990 560 q18 5 36 0', '', { style: 'fill: none; stroke: #8a6440', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
      D.text(g, 1040, 590, '40 L', 'sl', { 'text-anchor': 'middle', style: 'font: 700 18px var(--font-mono); fill: #1a120c' });
      // the blank tag on a string from the neck
      D.p(g, 'M1112 436 C1150 440 1168 452 1186 470', '', { style: 'fill: none; stroke: #1a120c', 'stroke-width': 2.5 });
      const tag = D.g(g, { transform: 'rotate(8 1240 510)' });
      D.p(tag, 'M1184 482 L1200 466 H1320 V570 H1200 L1184 554 Z', '', { 'data-bg': '', style: 'fill: #000; opacity: .35' }); // its shadow
      D.p(tag, 'M1180 474 L1196 458 H1316 V562 H1196 L1180 546 Z', '', { style: `fill: ${lit(svg, '#fff3e3', { hi: 0.2, lo: 0.18 })}; stroke: #1a120c`, 'stroke-width': 3, 'stroke-linejoin': 'round' });
      D.el('circle', { cx: 1196, cy: 510, r: 6, style: 'fill: #16100b; stroke: #1a120c', 'stroke-width': 2 }, tag);
      P.tagText = D.text(tag, 1258, 524, '? kr', 'tt', { 'text-anchor': 'middle', style: 'font: 800 34px var(--font-display); fill: #1a120c' });
      P.tag = tag;
      return g;
    }
    const layout = (animate) => {
      if (!P.dots) return;
      sackAway();
      const cols = new Map();
      [...votes.values()].sort((a, b) => a.n - b.n).forEach((v) => { if (!cols.has(v.kr)) cols.set(v.kr, []); cols.get(v.kr).push(v); });
      let tallest = BASE;
      cols.forEach((list, kr) => {
        const gap = Math.min(26, (BASE - TOP) / Math.max(1, list.length));
        list.forEach((v, k) => {
          const x = xOf(kr), y = BASE - 11 - k * gap;
          tallest = Math.min(tallest, y);
          const moved = v.x !== undefined && v.x !== x, rose = v.y !== undefined && v.y !== y;
          const from = { x: v.x, y: v.y };
          v.x = x; v.y = y;
          const put = (px, py) => v.dot.setAttribute('transform', `translate(${px} ${py})`);
          const was = v.tl;
          v.tl?.kill(); v.tl = null;          // a newer answer wins over a move still playing
          if (was) gsap.set(v.dot, { opacity: 1 });
          if (!animate || (!moved && !rose)) { put(x, y); return; }
          if (moved) {
            // a new price: the dot is cut to its new column, never slid through the others
            v.tl = gsap.timeline()
              .to(v.dot, { opacity: 0, duration: 0.12 })
              .call(() => put(x, y))
              .to(v.dot, { opacity: 1, duration: 0.25 });
          } else {
            // same price, the stack below it changed: it settles within its own column
            const pos = { y: from.y };
            v.tl = gsap.to(pos, { y, duration: 0.25, onUpdate: () => put(x, pos.y) });
          }
        });
      });
      // the room's price, live
      const med = median([...votes.values()].map((v) => v.kr));
      // before anyone answers: no number (an old run's price would look like an answer)
      const shown = med ?? (closed ? relayState.price || 129 : '–');
      rollTo(shown, animate);
      P.kr.style.opacity = shown === '–' ? 0 : 1;
      // progress: how much of the room has answered
      const total = Math.max(votes.size, relayState.people.length);
      P.count.textContent = votes.size ? `${votes.size} av ${total} har svart · midten` : 'Venter på svar';
      const f = total ? votes.size / total : 0;
      gsap.to(P.bar, { attr: { width: Math.max(0, 440 * f) }, duration: animate ? 0.7 : 0, ease: 'elastic.out(1, 0.5)', overwrite: true });
      if (animate && f >= 1 && !P.full) { P.full = true; const b = ctx.tl(); burst(b, svg, 520, 590, 0, { n: 14, coins: 0, spread: 160 }); }
      if (med != null) {
        const x = xOf(med);
        P.med.style.opacity = 1;
        gsap.to(P.medPos, { x, duration: animate ? 0.4 : 0, ease: 'power2.out', onUpdate: () => P.med.setAttribute('transform', `translate(${P.medPos.x} 0)`) });
        P.medLabel.setAttribute('y', Math.max(206, tallest - 26));
        P.medLine.setAttribute('y1', Math.max(222, tallest - 18));
      } else P.med.style.opacity = 0;
    };
    // the big number rolls from where it was to the new middle and pops a little
    const rollTo = (to, animate) => {
      if (!P.num) return;
      const from = Number(P.num.textContent);
      if (!animate || typeof to !== 'number' || Number.isNaN(from) || from === to || ctx.deck?.instant) { P.num.textContent = to; return; }
      const o = { v: from };
      gsap.killTweensOf(P.numRoll);
      P.numRoll = o;
      gsap.to(o, { v: to, duration: 0.6, ease: 'power2.out', onUpdate: () => { P.num.textContent = Math.round(o.v); } });
      gsap.timeline()
        .to(P.num, { scale: 1.12, svgOrigin: '220 420', duration: 0.12, ease: 'power2.out' })
        .to(P.num, { scale: 1, svgOrigin: '220 420', duration: 0.6, ease: 'elastic.out(1.1, 0.45)' });
    };
    // who just answered: a ring of their colour goes out from their dot, and the latest answer
    // (name and price) pops in under the progress bar
    const nameTag = (v, name) => {
      if (ctx.deck?.instant || !P.last) return;
      const r = D.el('circle', { cx: v.x, cy: v.y, r: 12, 'data-bg': '', style: `fill: none; stroke: ${v.c}; stroke-width: 4` }, svg);
      gsap.fromTo(r, { attr: { r: 12 }, opacity: 1 }, { attr: { r: 44 }, opacity: 0, duration: 0.7, ease: 'power3.out', onComplete: () => r.remove() });
      if (!name) return;
      P.last.innerHTML = '';
      const a = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      a.setAttribute('style', `fill: ${v.c}`); a.textContent = name;
      const b = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      b.setAttribute('style', 'fill: var(--fg)'); b.textContent = `  ${v.kr} kr`;
      P.last.append(a, b);
      gsap.fromTo(P.last, { opacity: 0, x: -16, scale: 0.8, svgOrigin: '80 616' }, { opacity: 1, x: 0, scale: 1, svgOrigin: '80 616', duration: 0.5, ease: 'back.out(2.4)', overwrite: true });
    };
    const vote = (p, kr, animate = true) => {
      if (!P.dots) return;
      setTimeout(sackAway, 0);
      let v = votes.get(p.id);
      if (!v) {
        const dot = D.g(P.dots, { 'data-unit': '' });
        const c = DOT[((p.n || 1) - 1) % DOT.length];
        const ball = marble(dot, 0, 0, 12, c);
        v = { kr, n: p.n || 999, dot, c };
        votes.set(p.id, v);
        v.kr = kr;
        layout(false);
        // a new answer drops onto its stack: squashes on landing and springs back
        if (animate && !ctx.deck?.instant) {
          gsap.timeline()
            .fromTo(ball, { y: -60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.32, ease: 'power2.in' })
            .to(ball, { scaleY: 0.6, scaleX: 1.35, svgOrigin: '0 12', duration: 0.08 })
            .to(ball, { scaleY: 1, scaleX: 1, svgOrigin: '0 12', duration: 0.5, ease: 'elastic.out(1.3, 0.35)' });
        }
        layout(animate);
        if (animate) nameTag(v, p.name);
        return;
      }
      v.kr = kr;
      layout(animate);
      if (animate) nameTag(v, p.name);
    };

    const offRelay = onRelay((m) => {
      if (m.type === 'price-vote' && m.p && !closed) vote(m.p, m.kr);
      if (m.type === 'price-state') { votes.forEach((v) => v.dot.remove()); votes.clear(); layout(false); }
      if (m.type === 'price-set' && P.num) { P.num.textContent = m.price; P.kr.style.opacity = 1; }
    });

    const play = (i, instant) => {
      const tl = gsap.timeline();
      const live = !instant && !ctx.deck?.instant;
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        // the price, big, on the left
        const left = D.g(svg, { 'data-unit': '' });
        D.text(left, 80, 280, 'EN SEKK VED, LEVERT', 'pl', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
        const k = defs(svg);
        P.num = D.text(left, 80, 470, '–', 'pn', { style: `font: 700 150px var(--font-mono); letter-spacing: -.05em; fill: ${k.gold}; stroke: #5a2600; stroke-width: 5px; paint-order: stroke fill; filter: drop-shadow(0 5px 0 #8a3c06) drop-shadow(0 9px 0 #2a1408) drop-shadow(0 0 30px rgba(255,170,60,.4))` });
        P.kr = D.text(left, 372, 470, 'kr', 'pu', { style: 'font: 800 34px var(--font-display); fill: var(--fg); opacity: 0' });
        P.count = D.text(left, 80, 548, 'Venter på svar', 'pc', { style: 'font: 700 17px var(--font-mono); fill: var(--muted)' });
        // the room's progress: a lit bar that fills as answers come in
        D.el('rect', { x: 80, y: 566, width: 440, height: 14, rx: 7, 'data-bg': '', style: 'fill: #0f0a07; stroke: var(--deco); stroke-width: 2' }, left);
        P.last = D.text(left, 80, 622, '', 'pl2', { style: 'font: 800 22px var(--font-display)' });
        P.bar = D.el('rect', { x: 80, y: 566, width: 0, height: 14, rx: 7, 'data-bg': '', style: `fill: ${lit(svg, '#ffd23f', { hi: 0.5 })}` }, left);
        tl.fromTo(left, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(1.8)' }, 0.4);
        // the chart: an axis in kroner, the dots stack over it
        const axis = D.g(svg, { 'data-bg': '' });
        D.p(axis, `M${X0 - 20} 660 H${X1 + 20}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2.5 });
        for (let kr = MIN; kr <= MAX; kr += 50) {
          D.p(axis, `M${xOf(kr)} 652 V668`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2.5 });
          D.text(axis, xOf(kr), 694, `${kr}`, 'tk', { 'text-anchor': 'middle', style: 'font: 700 16px var(--font-mono); fill: var(--muted)' });
        }
        D.text(axis, X1 + 20, 724, 'kr', 'tu', { 'text-anchor': 'end', style: 'font: 700 14px var(--font-mono); fill: var(--muted)' });
        tl.fromTo(axis, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.6);
        // the median: a dashed line and the room's number over the stacks
        P.med = D.g(svg, { 'data-unit': '', style: 'opacity: 0' });
        P.medPos = { x: xOf(130) };
        P.medLine = D.el('line', { x1: 0, y1: 222, x2: 0, y2: 650, style: 'stroke: var(--accent); stroke-dasharray: 8 7', 'stroke-width': 2.5 }, P.med);
        P.medLabel = D.text(P.med, 0, 206, 'MIDTEN', 'ml', { 'text-anchor': 'middle', style: 'font: 700 14px var(--font-mono); letter-spacing: .14em; fill: var(--accent)' });
        P.med.setAttribute('transform', `translate(${P.medPos.x} 0)`);
        P.sack = sack(); P.sackGone = false;
        // the sack drops in, squashes on the floor and settles; the tag swings on its string
        tl.fromTo(P.sack, { opacity: 0, y: -120 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.in' }, 0.7);
        tl.fromTo(P.sack, { scaleY: 0.86, scaleX: 1.08, svgOrigin: '1040 625' }, { scaleY: 1, scaleX: 1, svgOrigin: '1040 625', duration: 0.8, ease: 'elastic.out(1.2, 0.35)', immediateRender: false }, 1.15);
        tl.fromTo(P.tag, { rotation: 0, svgOrigin: '1188 470' }, { rotation: 7, svgOrigin: '1188 470', duration: 1.4, ease: 'elastic.out(1.4, 0.2)', immediateRender: false }, 1.15);
        P.dots = D.g(svg);
        // whoever answered already (a replay), then the phones open
        layout(false);
        if (live) { opened = true; closed = false; tl.call(() => relaySend({ type: 'price-open' }), null, 0.8); }
      }
      if (i === 1) {
        closed = true;
        layout(false); // no answers: the price it opens with
        if (live) { relaySend({ type: 'price-close' }); opened = false; }
        // nobody answered: the tag gets the price the shop opens with
        if (!P.sackGone && P.tagText) tl.call(() => { P.tagText.textContent = `${relayState.price || 129} kr`; }, null, 0.3);
        P.stamp = D.g(svg, { 'data-bg': '' });
        D.stamp(P.stamp, 455, 392, 'SATT', { size: 40, rotate: -8 });
        const hit = slam(tl, P.stamp, 455, 392, 0.3, { shake: svg, burst: live ? { n: 30, coins: 8, spread: 340 } : null });
        const fx1 = live ? svg.lastElementChild : null; // the burst: lit, not dimmed with the rest
        if (fx1) gsap.set(fx1.children[1], { opacity: 0 }); // its ring waits for the hit
        // the room's dots hop once, left to right, and the number flares
        [...votes.values()].sort((a, b) => a.x - b.x).forEach((v, k) => {
          tl.to(v.dot.firstChild, { y: -26, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1 }, hit + 0.15 + k * 0.04);
        });
        tl.fromTo(P.num, { scale: 1.18, svgOrigin: '220 420' }, { scale: 1, svgOrigin: '220 420', duration: 0.9, ease: 'elastic.out(1.1, 0.4)', immediateRender: false }, hit);
        ctx.focus(tl, [P.num.parentNode, P.stamp, P.med, P.dots, fx1, P.sackGone ? null : P.sack].filter(Boolean), 0.2);
      }
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    return { ...s, dispose() { offRelay(); if (opened && !closed) relaySend({ type: 'price-close' }); } };
  },
};
