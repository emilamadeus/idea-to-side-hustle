import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { miniBars } from '../engine/projectbars.js';
import { paperCard } from '../engine/props.js';
import { relaySend } from '../engine/relay.js';
import { glow, lit, floor } from '../engine/juice.js';

/*
  The speaker's own projects, live, one at a time. The browser window holds the real site
  (interactive on the TV). app.atladeus.com refuses framing (frame-ancestors 'none'), so it
  gets a big button that opens it in a new tab.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    card       x 80–540, y 300–520 (what it is)
    link       x 80–540, y 560–610
    bars       x 80–540, y 646–766: the opening's fifteen projects, small; this site's bar lit (name left)
    window     x 600–1480, y 150–670 (16:9 content 840×472 at x 620, y 190)
*/

const SITES = [
  { bar: 'Huset', url: 'home.atladeus.com', rows: ['Plantegning inn,', '3D-hjem ut. Gå rundt', 'i det i førsteperson.'] },
  { bar: 'Ønskelista', url: 'wish.atladeus.com', rows: ['Ønskeliste for jul:', 'dine ønsker og gavene', 'du planlegger.'] },
  { bar: 'Smarthjemmet', url: 'app.atladeus.com', noFrame: true, rows: ['Bygg hjemmet i 3D.', 'Styr de ekte enhetene', 'inni modellen.'] },
];
const WX = 600, WY = 150, WW = 880, WH = 520;
const IX = 620, IY = 190, IW = 840, IH = 472;

export default {
  id: 'projects',
  room: true, // steps 0–1: every phone opens the site on the TV (a badge in the zoom-out)
  title: 'Prosjektene',
  steps: 3,
  notes: [
    'home.atladeus.com: plantegning til 3D. Huset er på telefonene deres: gå rundt i det.',
    'wish.atladeus.com: ønskelista. Nå er det den dere har på telefonen.',
    'app.atladeus.com: smarthjem i 3D. Telefonene er ledige igjen.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    const u = (v) => `calc(var(--u)*${v / 16})`;
    el.innerHTML = `
      <div class="pin-tl label">Sideprosjekter</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Bygget med <em>AI</em>,<br>på kveldstid.</h2>
      <iframe class="pj-site" style="position:absolute;left:${u(IX)};top:${u(IY)};width:${u(IW)};height:${u(IH)};border:0;opacity:0;background:#16100b"></iframe>
      <a class="pj-big" target="_blank" rel="noopener" style="position:absolute;left:${u(IX + IW / 2 - 200)};top:${u(IY + IH / 2 - 40)};width:${u(400)};height:${u(80)};display:flex;align-items:center;justify-content:center;border-radius:${u(40)};background:var(--accent);font:700 ${u(24)} var(--font-mono);color:#1a120c;text-decoration:none;opacity:0;pointer-events:none">Åpne app.atladeus.com ↗</a>
      <a class="pj-link" target="_blank" rel="noopener" style="position:absolute;left:${u(80)};top:${u(560)};font:700 ${u(20)} var(--font-mono);color:var(--accent-2);text-decoration:none;opacity:0">Åpne i ny fane ↗</a>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 420 });
    const tip = ctx.$('.tip');
    const frame = ctx.$('.pj-site');
    const link = ctx.$('.pj-link');
    const big = ctx.$('.pj-big');
    // DOM layers sit above the drawing so the drawn window frames them
    [frame, link, big].forEach((n) => el.appendChild(n));
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; gsap.set([frame, link, big], { opacity: 0, pointerEvents: 'none' }); gsap.set([frame, link], { pointerEvents: 'auto' }); };

    const play = (i, instant) => {
      const tl = gsap.timeline();
      const site = SITES[i];
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        const win = D.g(svg, { 'data-unit': '' });
        floor(win, WX + WW / 2, WY + WH + 24, WW * 0.46);
        D.el('rect', { x: WX, y: WY + 10, width: WW, height: WH, rx: 12, style: 'fill: #0c0806', 'data-bg': '' }, win);
        D.el('rect', { x: WX, y: WY, width: WW, height: WH, rx: 12, style: `fill: ${lit(svg, '#2a1f17', { hi: 0.12, lo: 0.3 })}; stroke: var(--deco); filter: drop-shadow(0 0 22px rgba(255,140,60,.18))`, 'stroke-width': 2.5, 'data-bg': '' }, win);
        [0, 1, 2].forEach((k) => D.el('circle', { cx: WX + 24 + k * 22, cy: WY + 20, r: 7, style: `fill: ${lit(svg, ['#ff6f9c', '#ffd23f', '#8fe3a2'][k], { hi: 0.5, lo: 0.3 })}; stroke: #1a120c; stroke-width: 1.5` }, win));
        D.el('rect', { x: WX + 110, y: WY + 7, width: 420, height: 26, rx: 13, style: 'fill: #16100b', 'data-bg': '' }, win);
        P.url = D.text(win, WX + 128, WY + 26, '', 'url', { style: 'font: 400 15px var(--font-mono); fill: var(--muted)' });
        tl.fromTo(win, { opacity: 0, y: 40, scale: 0.97, transformOrigin: '50% 50%' }, { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: 'back.out(1.5)' }, 0.3);
      }
      // swap to this site
      if (P.card) { const old = P.card; tl.to(old, { scaleX: 0, transformOrigin: '50% 50%', duration: 0.25, ease: 'power2.in' }, 0); tl.set(old, { opacity: 0 }, 0.25); }
      tl.to(frame, { opacity: 0, duration: 0.25 }, 0);
      tl.call(() => {
        P.url.textContent = site.url;
        // a site that refuses to be framed gets a big button instead
        if (site.noFrame) frame.removeAttribute('src'); else frame.setAttribute('src', `https://${site.url}`);
        link.setAttribute('href', `https://${site.url}`);
        big.setAttribute('href', `https://${site.url}`);
      }, null, 0.3);
      tl.to(frame, { opacity: site.noFrame ? 0 : 1, duration: 0.5 }, 0.6);
      if (!site.noFrame) tl.fromTo(frame, { clipPath: 'inset(0 0 100% 0 round 8px)' }, { clipPath: 'inset(0 0 0% 0 round 8px)', duration: 0.7, ease: 'power3.out', clearProps: 'clipPath' }, 0.6);
      tl.to(big, { opacity: site.noFrame ? 1 : 0, pointerEvents: site.noFrame ? 'auto' : 'none', duration: 0.3 }, 0.6);
      if (site.noFrame) tl.fromTo(big, { scale: 0.6 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)', immediateRender: false }, 0.6);
      tl.to(link, { opacity: 1, duration: 0.3 }, 0.6);
      const card = paperCard(svg, 80, 300, 460, site.url.toUpperCase(), site.rows, { size: 22, lineGap: 14 });
      if (P.card) tl.fromTo(card, { opacity: 1, scaleX: 0, transformOrigin: '50% 50%' }, { scaleX: 1, duration: 0.55, ease: 'back.out(2.2)' }, 0.25);
      else tl.fromTo(card, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.6, ease: 'back.out(1.7)' }, 0.4);
      P.card = card;
      // the opening's chart, small: this one is among the fourteen that almost made it
      if (P.bars) tl.to(P.bars, { opacity: 0, duration: 0.25 }, 0);
      const bars = miniBars(svg, 260, 646, 270, { lit: site.bar, labelX: 248 });
      tl.fromTo(bars, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(2)' }, 0.6);
      P.bars = bars;
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    // on the phones, the site the TV is showing, to try for themselves: step 0 the shared house
    // (VITE_HOME_TOUR in .env.local, so the share link stays out of the public repo), step 1 the
    // wish list; app.atladeus.com (step 2) refuses to be framed. Each closes when the talk moves on.
    const PHONE = {
      0: { url: import.meta.env.VITE_HOME_TOUR || 'https://home.atladeus.com/', title: 'Gå rundt i huset' },
      1: { url: 'https://wish.atladeus.com/', title: 'Prøv ønskelisten' },
    };
    let shown = null;
    const deckStep = () => (ctx.deck?.current?.ctx === ctx ? ctx.deck.step : -1);
    const phoneFor = (n) => {
      if (shown === n) return;
      if (PHONE[n]) { shown = n; relaySend({ type: 'frame', ...PHONE[n] }); }
      else if (shown !== null) { shown = null; relaySend({ type: 'frame-end' }); }
    };
    return {
      ...s,
      enter(o) { s.enter(o); if (!ctx.deck?.instant && !ctx.preview) gsap.delayedCall(1.2, () => { const n = deckStep(); if (n >= 0) phoneFor(n); }); },
      step(n, dir) { s.step(n, dir); if (!ctx.deck?.instant) phoneFor(n); },
      dispose() { frame.removeAttribute('src'); if (shown !== null) { shown = null; relaySend({ type: 'frame-end' }); } },
    };
  },
};
