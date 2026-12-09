import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, attempt } from '../engine/props.js';
import { varmPeis } from '../engine/varmpeis.js';
import { glow, lit, floor, burst, slam, marble } from '../engine/juice.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const land = (tl, node, x, y, at, o = {}) => { const h = slam(tl, node, x, y, at, o); if (o.burst !== false) hush(node.parentNode.lastElementChild); return h; };

/*
  Tip: give the agent eyes. The Varm peis front page against its reference image (the callback
  to visual-ref: the picture from ChatGPT). Self-check is about whether it works; this is about
  whether it looks right, and only a screenshot shows that.
    0. Attempt 1: "Gjør forsiden lik referansebildet." It reads the code and says it matches. The
       page beside the reference plainly doesn't: a square blue default button, the headline in
       the default serif, the fireplace picture cut off.
    1. Attempt 2 (new session): "Ta skjermbilde, sammenlign med referansen, rett til de er like."
       Round 1: a screenshot (a flash), three rings, three fixes; but the bigger headline pushed
       the button down over the ratings. Round 2: one ring, one fix. Round 3: none. Done.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    attempt    x 560–1000, y 120–154
    chat       x 80–520, y 262–782
    reference  x 600–900, y 200–369 (label y 188)
    page       x 930–1480, y 200–534 (a browser window; label y 188)
    rounds     x 600–1480, rows y 600, 650, 700 (step 1) · pencil note x 610, y 580–620 (step 0)
*/

const RX = 600, RY = 200, RW = 300, RH = 169;
const PX = 930, PY = 200, PW = 550, BAR = 30;
const PH = Math.round(PW * 472 / 840);
const BAD = '#ff6f9c', OK = '#8fe3a2';
const INKX = '#1a120c';

export default {
  id: 'eyes',
  title: 'Gi agenten øyne',
  steps: 2,
  pocket: true, // its tip goes to the phones' list (see deck.js)
  thumbStep: 1,
  notes: [
    'Agenten skal gjøre siden lik referansen. Den leser over koden, har et referansebilde å jobbe ut ifra, og leverer ut ifra sine begrensninger.',
    'Gi agenten tilgang til å ta og vurdere skjermbilder og navigere i det faktiske produktet som utvikles, og plutselig har den et mye bedre utgangspunkt for å plukke opp feil og mangler underveis.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Kvalitet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Gi agenten<br><em>øyne</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 420 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };
    // depth under a card or window: a soft floor shadow and a dark slab a few units down
    const slab = (g, x, y, w, h, rx, d = 10, fl = true) => {
      const b = D.g(g, { 'data-bg': '' });
      if (fl) floor(b, x + w / 2, y + h + d + 10, w * 0.5);
      D.el('rect', { x: x + 2, y: y + d, width: w - 4, height: h, rx, style: 'fill: #070403; stroke: rgba(255,190,120,.18)', 'stroke-width': 2 }, b);
      return b;
    };
    const label = (x, y, s) => D.text(svg, x, y, s, 'lb', { style: 'font: 700 14px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });

    // the reference: the picture from ChatGPT, as a polaroid-like card
    function reference() {
      const g = D.g(svg, { 'data-unit': '' });
      slab(g, RX - 8, RY - 8, RW + 16, RH + 16, 8, 8);
      D.el('rect', { x: RX - 8, y: RY - 8, width: RW + 16, height: RH + 16, rx: 8, style: `fill: ${lit(svg, '#efe4d2', { hi: 0.5, lo: 0.12 })}; stroke: #1a120c`, 'stroke-width': 2.5 }, g);
      varmPeis(g, RX, RY, RW, RH, {});
      D.p(g, `M${RX} ${RY} H${RX + RW * 0.55} L${RX} ${RY + RH * 0.6} Z`, '', { style: 'fill: #fff; opacity: .08', 'data-bg': '' });
      return g;
    }

    // the page, in a browser window; the differences are drawn over it in the page's own
    // 840 × 472 design space (p), so they sit exactly on the button, headline and picture
    function page() {
      const g = D.g(svg, { 'data-unit': '' });
      slab(g, PX, PY, PW, PH + BAR, 10, 8, false);
      D.el('rect', { x: PX, y: PY, width: PW, height: PH + BAR, rx: 10, style: `fill: ${lit(svg, '#2a1e15', { hi: 0.12, lo: 0.3 })}; stroke: #b98a5e`, 'stroke-width': 2.5, 'data-body': '' }, g);
      [0, 1, 2].forEach((k) => D.el('circle', { cx: PX + 18 + k * 16, cy: PY + 15, r: 5, style: `fill: ${['#ff6f9c', '#ffd23f', '#8fe3a2'][k]}` }, g));
      D.el('rect', { x: PX + 80, y: PY + 7, width: 240, height: 16, rx: 8, style: 'fill: #16100b', 'data-bg': '' }, g);
      D.text(g, PX + 92, PY + 20, 'ved-pa-dora.no', 'url', { style: 'font: 400 12px var(--font-mono); fill: var(--muted)' });
      const p = varmPeis(g, PX + 2, PY + BAR, PW - 4, PH - 2, {});
      const bg = '#1f100a';
      const flaw = (fn) => { const f = D.g(p); fn(f); return f; };
      // 1. the button: square, default blue
      const btn = flaw((f) => {
        D.el('rect', { x: 36, y: 366, width: 158, height: 58, style: `fill: ${bg}` }, f);
        D.el('rect', { x: 40, y: 372, width: 150, height: 46, rx: 3, style: 'fill: #3b6fd6' }, f);
        D.text(f, 115, 401, 'Bestill', 'fb', { 'text-anchor': 'middle', style: 'font: 400 17px Arial, sans-serif; fill: #ffffff' });
      });
      // 2. the headline in the browser's default serif
      const head = flaw((f) => {
        D.el('rect', { x: 34, y: 138, width: 432, height: 150, style: `fill: ${bg}` }, f);
        D.text(f, 40, 196, 'Ved på døra, hele', 'fh', { style: 'font: 400 44px Georgia, Times, serif; fill: #fff3e3' });
        D.text(f, 40, 250, 'vinteren.', 'fh', { style: 'font: 400 44px Georgia, Times, serif; fill: #fff3e3' });
      });
      // 3. the fireplace picture cut off at the bottom
      const pic = flaw((f) => D.el('rect', { x: 470, y: 332, width: 345, height: 108, style: `fill: ${bg}` }, f));
      // 4. made by the fix for 2: the bigger headline pushes the button down over the ratings
      const pushed = flaw((f) => {
        D.el('rect', { x: 36, y: 366, width: 158, height: 58, style: `fill: ${bg}` }, f);
        D.el('rect', { x: 40, y: 420, width: 150, height: 50, rx: 25, style: 'fill: #ff7a2f' }, f);
        D.text(f, 115, 451, 'Bestill', 'fp', { 'text-anchor': 'middle', style: 'font: 800 17px var(--font-display); fill: #1a0d07' });
      });
      pushed.setAttribute('opacity', 0);
      // a ring in the design space for each difference
      const ring = (cx, cy, rx, ry) => {
        const r = D.p(p, D.roughEllipse(cx, cy, rx, ry), '', { style: `fill: none; stroke: ${BAD}`, 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0 });
        r.dataset.o = `${cx} ${cy}`;
        return r;
      };
      const rings = { btn: ring(115, 395, 104, 40), head: ring(230, 212, 226, 92), pic: ring(641, 380, 196, 72), pushed: ring(115, 448, 108, 42) };
      // the screenshot's flash, over the page only
      const flash = D.el('rect', { x: PX + 2, y: PY + BAR, width: PW - 4, height: PH - 2, style: 'fill: #fff3e3', opacity: 0, 'data-bg': '' }, g);
      // the shutter: a bright frame that snaps in round the page
      const shutter = D.el('rect', { x: PX - 6, y: PY - 6, width: PW + 12, height: PH + BAR + 12, rx: 14, style: 'fill: none; stroke: #fff3e3; filter: drop-shadow(0 0 10px rgba(255,243,227,.8))', 'stroke-width': 4, opacity: 0, 'data-bg': '' }, g);
      return { g, flaws: { btn, head, pic, pushed }, rings, flash, shutter };
    }

    // one round: a screenshot, rings round what differs, then the fixes
    function round(tl, n, see, fix, at, found) {
      const pg = P.page;
      const so = `${PX + PW / 2} ${PY + (PH + BAR) / 2}`;
      tl.fromTo(pg.flash, { opacity: 0.85 }, { opacity: 0, duration: 0.5, immediateRender: false }, at);
      tl.fromTo(pg.shutter, { opacity: 1, scale: 1.05, svgOrigin: so }, { opacity: 0, scale: 1, svgOrigin: so, duration: 0.55, ease: 'power2.out', immediateRender: false }, at);
      tl.fromTo(pg.g, { scale: 0.985, svgOrigin: so }, { scale: 1, svgOrigin: so, duration: 0.5, ease: 'elastic.out(1, 0.4)', immediateRender: false }, at);
      see.forEach((k, j) => {
        const r = pg.rings[k];
        tl.set(r, { opacity: 1, stroke: BAD }, at + 0.5 + j * 0.25);
        tl.add(D.drawOn(r, { duration: 0.4, ease: 'power2.out' }), at + 0.5 + j * 0.25);
      });
      const row = D.g(svg, { 'data-unit': '' });
      const y = 600 + (n - 1) * 50;
      D.text(row, 600, y, `RUNDE ${n}`, 'rn', { style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
      D.text(row, 760, y, '📸 skjermbilde', 'rs', { style: 'font: 600 20px var(--font-display); fill: var(--fg)' });
      const fd = D.text(row, 960, y, found, 'rf', { style: `font: 700 20px var(--font-display); fill: ${see.length ? BAD : OK}` });
      tl.fromTo(row, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.45, ease: 'back.out(2)' }, at);
      tl.fromTo(fd, { opacity: 0, scale: 1.5, svgOrigin: `960 ${y - 7}` }, { opacity: 1, scale: 1, svgOrigin: `960 ${y - 7}`, duration: 0.45, ease: 'back.out(3)' }, at + 0.5 + see.length * 0.25);
      (P.rows ||= []).push(row);
      const t = at + 1.4;
      fix.forEach((k, j) => {
        const r = pg.rings[k], tj = t + j * 0.12;
        // the ring turns green and gives a little bounce, the fault melts away, the ring lets go
        tl.to(r, { stroke: OK, duration: 0.15 }, tj);
        tl.fromTo(r, { scale: 1.12, svgOrigin: r.dataset.o }, { scale: 1, svgOrigin: r.dataset.o, duration: 0.45, ease: 'elastic.out(1, 0.4)', immediateRender: false }, tj);
        tl.to(pg.flaws[k], { opacity: 0, duration: 0.4 }, tj + 0.2);
        tl.to(r, { opacity: 0, scale: 0.9, svgOrigin: r.dataset.o, duration: 0.35, ease: 'power2.in' }, tj + 0.7);
      });
      if (fix.length) {
        const r = D.text(row, 1170, y, `rettet ${fix.length}`, 'rr', { style: `font: 700 16px var(--font-mono); letter-spacing: .1em; fill: ${OK}`, opacity: 0 });
        tl.fromTo(r, { opacity: 0, scale: 1.6, svgOrigin: `1210 ${y - 6}` }, { opacity: 1, scale: 1, svgOrigin: `1210 ${y - 6}`, duration: 0.4, ease: 'back.out(3)' }, t + 0.2);
      }
      return t + 1.3;
    }

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.02 }), 0);
        P.att = attempt(svg, 560, 120);
        P.att.show(tl, 'FORSØK 1', 0.3);
        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.labels = [label(RX, 188, 'REFERANSEN'), label(PX, 188, 'SIDEN')];
        P.ref = reference();
        P.page = page();
        tl.fromTo(P.labels, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.4);
        tl.fromTo(P.ref, { opacity: 0, y: -30, rotation: -4, svgOrigin: `${RX + RW / 2} ${RY}` }, { opacity: 1, y: 0, rotation: 0, svgOrigin: `${RX + RW / 2} ${RY}`, duration: 0.8, ease: 'back.out(1.8)' }, 0.4);
        tl.fromTo(P.page.g, { opacity: 0, y: 36, scale: 0.96, svgOrigin: `${PX + PW / 2} ${PY + PH}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${PX + PW / 2} ${PY + PH}`, duration: 0.75, ease: 'back.out(1.6)' }, 0.55);
        P.chat.user(tl, 'Gjør forsiden lik referansebildet.', 0.9, { attach: (g, x, y, w, h) => varmPeis(g, x, y, w, h, {}) });
        const t = P.chat.think(tl, 1.5, 1.6);
        P.chat.reply(tl, 'Ferdig! ✅ Siden matcher referansen 🚀', t);
        P.note = D.pencil(svg, 610, 610, 'Den har aldri sett siden.', { size: 40, rotate: -3 });
        tl.fromTo(P.note, { opacity: 0 }, { opacity: 1, duration: 0.6 }, t + 1.0);
      }

      if (i === 1) {
        P.att.show(tl, 'FORSØK 2 · NY SESSION', 0);
        P.chat.clear(tl, 0);
        tl.to(P.note, { opacity: 0, duration: 0.3 }, 0);
        P.chat.user(tl, 'Ta skjermbilde av siden, sammenlign med referansen, og rett til de er like.', 0.6);
        let t = P.chat.think(tl, 1.2, 0.7);
        P.chat.reply(tl, 'Ok. Jeg ser på den.', t);
        t += 0.6;
        // round 1 sees three; fixing the headline pushes the button down (a new difference)
        t = round(tl, 1, ['btn', 'head', 'pic'], ['btn', 'head', 'pic'], t, '3 avvik');
        tl.to(P.page.flaws.pushed, { opacity: 1, duration: 0.4 }, t - 0.6);
        t = round(tl, 2, ['pushed'], ['pushed'], t, '1 avvik');
        t = round(tl, 3, [], [], t, 'likt referansen');
        // the payoff: a green seal on the page
        const seal = D.g(svg, { 'data-bg': '' });
        const sx = PX + PW - 30, sy = PY + BAR + 30;
        marble(seal, sx, sy, 26, '#1f9d63');
        D.p(seal, `M${sx - 12} ${sy} l8 9 l16 -18`, '', { style: 'fill: none; stroke: #fff3e3', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        land(tl, seal, sx, sy, t - 0.9, { from: 2.6, burst: { n: 24, spread: 240, coins: 3, ring: '#8fe3a2' }, milestone: 0.8 });
        P.chat.reply(tl, 'Ferdig. Skjermbildet er likt referansen.', t);
        ctx.focus(tl, [P.page.g, P.ref, P.chat.root, P.att.g, ...P.labels, ...P.rows, seal], 0.2);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
