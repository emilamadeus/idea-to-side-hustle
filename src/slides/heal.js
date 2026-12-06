import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { onRelay, relaySend, roomCue } from '../engine/relay.js';
import { pageSVG, BUGS, W as PW, H as PH } from '../../ved/public/js/healpage.js';
import { glow, goldText, marble, floor, burst, slam } from '../engine/juice.js';
// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));
const land = (tl, node, x, y, at, o = {}) => { const h = slam(tl, node, x, y, at, o); if (o.burst !== false) hush(node.parentNode.lastElementChild); return h; };


/*
  Ring rundt feilen: the room shows the bugs instead of describing them. Every phone gets the
  firewood order page with five planted bugs; a ring round one heals it, on every phone and here.
  The relay judges each ring (ved/public/js/healpage.js): exactly one bug inside, and not much
  bigger than it, so a ring round half the page is a miss.
    0. The page, big. Every ring from the room shows on it: a miss flashes pink and fades, a hit
       turns green and stays, with a numbered tag in the margin (who, which bug, how fast). The
       counters on the left climb. When all five are found, step 1's view plays by itself.
    1. Side by side: the healed page with the five hits, and the broken page with every ring the
       room drew. The finders are listed on the left.

  Layout zones (svg units):
    tip       x 80–540, y 110–240
    counters  x 80–520 (game): FUNNET y 280–388 · five bug sockets y 398–440 · FORSØK and TID y 470–540
              · SISTE (the last three rings, who and what) y 580–740 · finder list x 80–540, y 290–700 (final)
    page      x 720–994, y 172–765 (game, scale .76; the page is 360 × 780)
    tags      x 1060–1400, at each bug's height (y 270–764, kept above the title block), a dashed lead from the page edge
    final     two pages at scale .68: x 620–865 and x 980–1225, y 230–760, labels y 214
*/

const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const OK = '#8fe3a2', MISS = '#ff6f9c', INK = '#1a120c';
const G = { x: 720, y: 172, s: 0.76 };
const F = [{ x: 620, y: 230, s: 0.68 }, { x: 980, y: 230, s: 0.68 }];
// each bug's tag sits at its height in the margin, nudged apart and kept above the title block
const SLOT = (() => {
  const ys = BUGS.map((b) => ({ id: b.id, y: G.y + (b.box[1] + b.box[3] / 2) * G.s })).sort((a, b) => a.y - b.y);
  let next = 736;
  for (let k = ys.length - 1; k >= 0; k--) { ys[k].slot = Math.min(ys[k].y, next); next = ys[k].slot - 66; }
  return Object.fromEntries(ys.map((q) => [q.id, q]));
})();
const colorOf = (p) => (p?.n ? DOT[(p.n - 1) % DOT.length] : '#fff3e3');
const secs = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
const bugBy = (id) => BUGS.find((b) => b.id === id);
const pathOf = (pts) => (pts.length ? 'M' + pts.map((q) => `${q[0]} ${q[1]}`).join(' L') + ' Z' : '');

// the last round, for going back to this slide: every ring, and the hits by bug
let memo = { tries: [], hits: {}, t0: 0, t1: 0 };
// who found the bugs this evening, in order (go-live credits the room with them)
export const healCredits = () => Object.values(memo.hits).sort((a, b) => a.rank - b.rank).map((t) => t.p?.name || 'Gjest');   // t0: the game opened, t1: the last bug found (or the game closed)

export default {
  id: 'heal',
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: 'Ring rundt feilen',
  steps: 2,
  notes: [
    'Ta frem telefonen. Ring rundt en feil på siden. Én feil per ring.',
    'Alle forsøkene ved siden av de fem som traff.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Kvalitet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Ring rundt<br><em>feilen</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 900, cy: 470 });
    const tip = ctx.$('.tip');
    let P = {};
    let open = false;   // the game is running on the phones
    let autoFinal = null;

    // a page at (x, y, scale): the order page and an ink layer on top, both in page units
    const page = (parent, { x, y, s }, uid) => {
      const g = D.g(parent, { 'data-picture': '' });
      // the phone in light: a floor shadow, a slab for depth, a lit edge, so the page reads as a screen
      const base = D.g(g, { 'data-bg': '' });
      floor(base, x + PW * s / 2, y + PH * s + 26, PW * s * 0.6);
      D.el('rect', { x: x - 6, y: y + 6, width: PW * s + 12, height: PH * s + 12, rx: 26 * s + 6, style: 'fill: #050302; stroke: rgba(255,190,120,.2)', 'stroke-width': 2 }, base);
      D.el('rect', { x: x - 6, y: y - 6, width: PW * s + 12, height: PH * s + 12, rx: 26 * s + 6, style: 'fill: #0c0705; stroke: #b98a5e', 'stroke-width': 3 }, g);
      const holder = D.g(g);
      holder.innerHTML = pageSVG(uid);
      const pg = holder.firstElementChild;
      Object.entries({ x, y, width: PW * s, height: PH * s }).forEach(([k, v]) => pg.setAttribute(k, v));
      const ink = D.el('svg', { x, y, width: PW * s, height: PH * s, viewBox: `0 0 ${PW} ${PH}`, overflow: 'visible' }, g);
      return { g, pg, ink, s, x, y };
    };
    const heal = (pg, id, instant) => {
      const b = pg.pg.querySelector(`[data-bug="${id}"]`);
      if (!b) return;
      if (instant) { b.querySelectorAll('*').forEach((n) => { n.style.transition = 'none'; }); b.classList.add('hp-fixed'); b.getBoundingClientRect(); b.querySelectorAll('*').forEach((n) => { n.style.transition = ''; }); }
      else b.classList.add('hp-fixed');
    };
    // a ring on a page's ink layer; a hit gets its number on the rim
    const ring = (pg, t, { faint = false } = {}) => {
      const g = D.g(pg.ink);
      D.p(g, pathOf(t.pts), '', { style: `fill: none; stroke: ${t.ok ? OK : MISS}; stroke-linecap: round; stroke-linejoin: round; opacity: ${faint ? 0.5 : 1}`, 'stroke-width': (t.ok ? 4.5 : 3.5) / Math.max(0.75, pg.s) });
      if (t.ok) {
        const xs = t.pts.map((q) => q[0]), ys = t.pts.map((q) => q[1]);
        const bx = Math.min(PW - 14, Math.max(...xs)), by = Math.max(14, Math.min(...ys));
        marble(g, bx, by, 13, colorOf(t.p));
        D.text(g, bx, by + 5, String(t.rank), 'rn', { 'text-anchor': 'middle', style: `font: 800 14px var(--font-display); fill: ${INK}` });
      }
      return g;
    };
    // the margin tag for a hit, at the bug's height: a lit card that slides out of the page edge
    const tag = (t, animate) => {
      const b = bugBy(t.bug);
      const { y: by, slot: cy } = SLOT[t.bug];
      const g = D.g(svg, { 'data-unit': '' });
      const lead = D.p(g, `M${G.x + PW * G.s + 8} ${by} L1056 ${cy}`, '', { style: `fill: none; stroke: ${OK}; stroke-dasharray: 5 6`, 'stroke-width': 2.5, 'data-bg': '' });
      const card = D.g(g);
      D.el('rect', { x: 1060, y: cy - 22, width: 340, height: 56, rx: 12, style: 'fill: #070403', 'data-bg': '' }, card);
      D.el('rect', { x: 1060, y: cy - 28, width: 340, height: 56, rx: 12, style: `fill: #22180f; stroke: ${OK}`, 'stroke-width': 2 }, card);
      D.el('rect', { x: 1068, y: cy - 24, width: 324, height: 18, rx: 8, style: 'fill: #fff; opacity: .06', 'data-bg': '' }, card);
      marble(card, 1088, cy, 15, colorOf(t.p));
      D.text(card, 1088, cy + 5, String(t.rank), 'tn', { 'text-anchor': 'middle', style: `font: 800 15px var(--font-display); fill: ${INK}` });
      D.text(card, 1116, cy - 4, (t.p?.name || 'Gjest').slice(0, 16), 'tw', { style: 'font: 800 21px var(--font-display); fill: var(--fg)' });
      D.text(card, 1116, cy + 18, `${b.label} · ${secs(t.ms)}`, 'tb', { style: 'font: 700 13px var(--font-mono); fill: var(--muted)' });
      if (animate) {
        const tl = ctx.track(gsap.timeline());
        tl.add(D.drawOn(lead, { duration: 0.35, ease: 'power2.out' }), 0);
        tl.fromTo(card, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.6, ease: 'back.out(2)' }, 0.2);
      }
      return g;
    };
    const elapsed = () => (memo.t0 ? (memo.t1 || Date.now()) - memo.t0 : 0);
    const counts = () => {
      if (P.clock) P.clock.textContent = secs(elapsed());
      if (!P.found) return;
      P.found.textContent = `${Object.keys(memo.hits).length} / ${BUGS.length}`;
      P.tries.textContent = String(memo.tries.length);
    };
    const MONO = (c) => ({ style: `font: 700 16px var(--font-mono); letter-spacing: .16em; fill: ${c}` });
    // a socket per bug: empty, then the finder's colour, in the order they were found
    const SOCK = (k) => [100 + k * 56, 420];
    const fillSocket = (t, tl, at) => {
      const [cx, cy] = SOCK(t.rank - 1);
      const m = marble(P.socks, cx, cy, 17, colorOf(t.p));
      D.text(m, cx, cy + 6, String(t.rank), 'sn', { 'text-anchor': 'middle', style: `font: 800 15px var(--font-display); fill: ${INK}` });
      if (tl) land(tl, m, cx, cy, at, { from: 2.2, burst: { n: 12, spread: 120, coins: 0 }, milestone: 1 });
      return m;
    };
    // the last three rings from the room: who, and what came of it
    const WHY = { line: 'ikke en ring', many: 'flere feil i ringen', big: 'for stor ring', none: 'ingen feil der', done: 'allerede fikset' };
    const logRow = (t, animate) => {
      const g = D.g(P.log, { 'data-unit': '' });
      const y = 626;
      marble(g, 94, y - 6, 12, colorOf(t.p));
      D.text(g, 116, y, (t.p?.name || 'Gjest').slice(0, 16), 'lw', { style: 'font: 800 20px var(--font-display); fill: var(--fg)' });
      D.text(g, 116, y + 20, t.ok ? `fant ${bugBy(t.bug).label.toLowerCase()} · ${secs(t.ms)}` : `bommet · ${WHY[t.reason] || 'ingen feil der'}`, 'la', { style: `font: 700 13px var(--font-mono); fill: ${t.ok ? OK : MISS}` });
      P.rows.unshift(g);
      P.rows.forEach((r, k) => {
        if (k >= 3) { gsap.to(r, { opacity: 0, y: k * 48, duration: 0.3, onComplete: () => r.remove() }); return; }
        if (k === 0) { if (animate) gsap.fromTo(r, { opacity: 0, x: -30, scale: 1.15, svgOrigin: `94 ${y}` }, { opacity: 1, x: 0, scale: 1, svgOrigin: `94 ${y}`, duration: 0.5, ease: 'back.out(2.2)' }); }
        else if (animate) gsap.to(r, { y: k * 48, opacity: 1 - k * 0.3, duration: 0.4, ease: 'power2.out' });
        else gsap.set(r, { y: k * 48, opacity: 1 - k * 0.3 });
      });
      P.rows = P.rows.slice(0, 3);
    };
    const bump = (node, ox, oy, k = 1.35) => gsap.fromTo(node, { scale: k, svgOrigin: `${ox} ${oy}` }, { scale: 1, svgOrigin: `${ox} ${oy}`, duration: 0.6, ease: 'elastic.out(1, 0.45)' });

    // the game view: the page, the scoreboard, the hits so far
    const game = (tl) => {
      P.view = 'game';
      P.pg = page(svg, G, 'tv');
      const po = `${G.x + PW * G.s / 2} ${G.y + PH * G.s}`;
      tl.fromTo(P.pg.g, { opacity: 0, y: 40, scale: 0.95, svgOrigin: po }, { opacity: 1, y: 0, scale: 1, svgOrigin: po, duration: 0.8, ease: 'back.out(1.5)' }, 0.3);
      const c = D.g(svg, { 'data-unit': '' });
      D.text(c, 80, 300, 'FUNNET', 'cl', MONO('var(--accent)'));
      P.found = goldText(c, 80, 384, '', 80, { class: 'cf' });
      P.socks = D.g(c);
      BUGS.forEach((_, k) => { const [cx, cy] = SOCK(k); D.el('circle', { cx, cy, r: 17, style: 'fill: #0e0906; stroke: var(--deco); stroke-dasharray: 4 5', 'stroke-width': 2.5 }, P.socks); });
      D.text(c, 80, 486, 'FORSØK', 'ct', MONO('var(--muted)'));
      P.tries = D.text(c, 80, 538, '', 'cn', { style: 'font: 800 48px var(--font-display); letter-spacing: -.04em; fill: var(--muted)' });
      // the clock runs until the last bug is found
      D.text(c, 280, 486, 'TID', 'ck', MONO('var(--muted)'));
      P.clock = D.text(c, 280, 544, '', 'cc', { style: 'font: 700 42px var(--font-mono); letter-spacing: -.04em; fill: var(--accent-2)' });
      D.text(c, 80, 588, 'SISTE', 'cs', MONO('var(--muted)'));
      P.log = D.g(svg); P.rows = [];
      clearInterval(P.tick);
      P.tick = setInterval(counts, 100);
      P.counters = c;
      tl.fromTo(c, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.6, ease: 'power3.out' }, 0.5);
      tl.fromTo([...P.socks.children], { scale: 0, svgOrigin: (k) => SOCK(k).join(' ') }, { scale: 1, svgOrigin: (k) => SOCK(k).join(' '), duration: 0.5, stagger: 0.07, ease: 'back.out(3)' }, 0.8);
      P.tags = [];
      Object.values(memo.hits).sort((a, b) => a.rank - b.rank).forEach((t) => { heal(P.pg, t.bug, true); ring(P.pg, t); P.tags.push(tag(t, false)); fillSocket(t); });
      memo.tries.slice(-3).forEach((t) => logRow(t, false));
      counts();
    };

    // all five: the payoff over the page, before the side-by-side view
    const allFound = () => {
      const tl = ctx.track(gsap.timeline());
      const cx = G.x + PW * G.s / 2, cy = G.y + 250;
      const g = D.g(svg, { 'data-unit': '' });
      D.el('rect', { x: cx - 190, y: cy - 78, width: 380, height: 136, rx: 18, style: 'fill: rgba(14,8,4,.88); stroke: #ffd23f', 'stroke-width': 3 }, g);
      goldText(g, cx, cy, 'Alle fem!', 62, { 'text-anchor': 'middle' });
      D.text(g, cx, cy + 40, `på ${secs(elapsed())}`, 'af', { 'text-anchor': 'middle', style: 'font: 700 24px var(--font-mono); fill: var(--fg)' });
      P.win = g;
      land(tl, g, cx, cy, 0.1, { from: 2.6, shake: svg, burst: { n: 40, spread: 380, coins: 8 }, milestone: 1.4 });
    };

    // the final view: the healed page and every ring, side by side, and who found what
    const final = (tl, animate) => {
      if (P.view === 'final') return;
      P.view = 'final';
      clearInterval(P.tick);
      if (memo.t0 && !memo.t1) memo.t1 = Date.now();
      clearTimeout(autoFinal);
      const old = [P.pg?.g, P.counters, P.log, P.win, ...(P.tags || [])].filter(Boolean);
      const t0 = animate ? 0.5 : 0;
      if (animate) { tl.to(old, { opacity: 0, y: 12, duration: 0.4, ease: 'power2.in' }, 0); tl.call(() => old.forEach((n) => n.remove()), null, 0.45); }
      else old.forEach((n) => n.remove());
      const head = (x, text, color) => D.text(svg, x, 214, text, 'fh', { 'data-unit': '', style: `font: 700 15px var(--font-mono); letter-spacing: .16em; fill: ${color}` });
      const fixedPg = page(svg, F[0], 'fa'), allPg = page(svg, F[1], 'fb');
      BUGS.forEach((b) => { if (memo.hits[b.id]) heal(fixedPg, b.id, true); });
      allPg.pg.style.opacity = 0.55;
      const h1 = head(F[0].x, `FIKSET · ${Object.keys(memo.hits).length} AV ${BUGS.length}`, OK), h2 = head(F[1].x, `ALLE FORSØK · ${memo.tries.length}`, MISS);
      const hits = Object.values(memo.hits).sort((a, b) => a.rank - b.rank);
      hits.forEach((t) => ring(fixedPg, t));
      const all = memo.tries.map((t) => ring(allPg, t, { faint: !t.ok }));
      // the finders
      const list = D.g(svg, { 'data-unit': '' });
      const lh = D.text(list, 80, 300, 'FUNNET AV', 'lh', MONO('var(--accent)'));
      const missing = BUGS.filter((b) => !memo.hits[b.id]);
      const rows = [...hits, ...missing].map((t, k) => {
        const y = 352 + k * 62;
        const r = D.g(list);
        if (!t.pts) {   // a bug nobody found
          D.el('circle', { cx: 96, cy: y, r: 15, style: 'fill: none; stroke: var(--deco); stroke-dasharray: 4 5', 'stroke-width': 2.5 }, r);
          D.text(r, 126, y - 2, 'Ikke funnet', 'lw', { style: 'font: 800 22px var(--font-display); fill: var(--muted)' });
          D.text(r, 126, y + 20, t.label, 'lb', { style: 'font: 700 13px var(--font-mono); fill: var(--muted)' });
        } else {
          marble(r, 96, y, 16, colorOf(t.p));
          D.text(r, 96, y + 5, String(t.rank), 'ln', { 'text-anchor': 'middle', style: `font: 800 15px var(--font-display); fill: ${INK}` });
          D.text(r, 126, y - 2, (t.p?.name || 'Gjest').slice(0, 16), 'lw', { style: 'font: 800 22px var(--font-display); fill: var(--fg)' });
          D.text(r, 126, y + 20, `${bugBy(t.bug).label} · ${secs(t.ms)}`, 'lb', { style: 'font: 700 13px var(--font-mono); fill: var(--muted)' });
        }
        return r;
      });
      let sum = null;
      if (memo.t0) sum = missing.length
        ? D.text(list, 80, 690, `Stoppet etter ${secs(elapsed())}`, 'lt', { style: 'font: 700 22px var(--font-mono); fill: var(--accent-2)' })
        : goldText(list, 80, 694, `Alle fem på ${secs(elapsed())}`, 30, { class: 'lt' });
      if (!animate) return;
      const fresh = [fixedPg.g, allPg.g, h1, h2];
      tl.fromTo(fresh, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(1.6)', stagger: 0.1 }, t0);
      tl.fromTo(lh, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t0);
      tl.fromTo(rows, { opacity: 0, x: -36 }, { opacity: 1, x: 0, duration: 0.55, ease: 'back.out(2)', stagger: 0.12 }, t0 + 0.2);
      // every ring again, in the order they were drawn
      const span = Math.min(3, 0.04 * all.length + 0.6);
      all.forEach((r, k) => tl.fromTo(r, { opacity: 0, scale: 1.3, svgOrigin: `${PW / 2} ${PH / 2}` }, { opacity: 1, scale: 1, svgOrigin: `${PW / 2} ${PH / 2}`, duration: 0.3, ease: 'back.out(2)' }, t0 + 0.6 + (k / Math.max(1, all.length)) * span));
      if (sum) {
        const at = t0 + 0.9 + rows.length * 0.12;
        if (missing.length) tl.fromTo(sum, { opacity: 0 }, { opacity: 1, duration: 0.4 }, at);
        else land(tl, sum, 230, 684, at, { from: 1.8, burst: { n: 24, spread: 240, coins: 5 }, milestone: 1 });
      }
    };

    // every ring from the room, live
    const offRelay = onRelay((m) => {
      if (m.type !== 'heal-try' || P.view !== 'game' || !open) return;
      const t = { pts: m.pts || [], ok: !!m.ok, bug: m.bug, rank: m.rank, ms: m.ms, p: m.p, reason: m.reason };
      memo.tries.push(t);
      bump(P.tries, 80, 520, 1.25);
      if (t.ok && !memo.hits[t.bug]) {
        memo.hits[t.bug] = t;
        const all = Object.keys(memo.hits).length >= BUGS.length;
        if (all) { memo.t1 = Date.now(); open = false; roomCue(false); }   // the relay closes the round itself
        heal(P.pg, t.bug);
        // the ring draws itself, a burst where it landed, the count and its socket
        const r = ring(P.pg, t);
        const tl = ctx.track(gsap.timeline());
        tl.add(D.drawOn(r.querySelector('path'), { duration: 0.35, ease: 'power2.out' }), 0);
        const xs = t.pts.map((q) => q[0]), ys = t.pts.map((q) => q[1]);
        const bx = G.x + ((Math.min(...xs) + Math.max(...xs)) / 2) * G.s, by = G.y + ((Math.min(...ys) + Math.max(...ys)) / 2) * G.s;
        boom(tl, svg, bx, by, 0.3, { n: 18, spread: 170, coins: 2 });
        P.found.textContent = `${Object.keys(memo.hits).length} / ${BUGS.length}`;
        tl.add(bump(P.found, 140, 360, 1.5), 0.3);
        fillSocket(t, tl, 0.2);
        P.tags.push(tag(t, true));
        if (all) {
          setTimeout(() => { if (P.view === 'game') allFound(); }, 900);
          autoFinal = setTimeout(() => { if (P.view !== 'game') return; const t2 = gsap.timeline(); final(t2, true); ctx.track(t2); }, 3600);
        }
      } else if (!t.ok) {
        const r = ring(P.pg, t);
        const o = `${PW / 2} ${PH / 2}`;
        gsap.timeline().fromTo(r, { opacity: 0, scale: 1.08, svgOrigin: o }, { opacity: 1, scale: 1, svgOrigin: o, duration: 0.2, ease: 'power2.out' })
          .to(r, { opacity: 0, scale: 0.94, svgOrigin: o, duration: 0.8, delay: 1.1, ease: 'power2.in', onComplete: () => r.remove() });
      }
      logRow(t, true);
      counts();
    });

    const reset = () => { clearInterval(P.tick); svg.innerHTML = ''; delete svg.__k; P = {}; clearTimeout(autoFinal); };
    const play = (i, instant) => {
      const tl = gsap.timeline();
      const live = !instant && !ctx.deck?.instant;
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        if (live) { memo = { tries: [], hits: {}, t0: Date.now(), t1: 0 }; open = true; tl.call(() => relaySend({ type: 'heal-start' }), null, 0.4); }
        game(tl);
      }
      if (i === 1) {
        if (open) { open = false; relaySend({ type: 'heal-end' }, live); }
        if (!P.view) game(gsap.timeline());
        final(tl, !instant);
      }
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    return { ...s, dispose() { offRelay(); clearTimeout(autoFinal); clearInterval(P.tick); if (open) { open = false; relaySend({ type: 'heal-end' }); } s.dispose?.(); } };
  },
};
