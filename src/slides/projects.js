import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { miniBars } from '../engine/projectbars.js';
import { paperCard } from '../engine/props.js';
import { relaySend } from '../engine/relay.js';
import { glow, lit, floor } from '../engine/juice.js';

/*
  The speaker's own projects, live, one at a time. The browser window holds the real site
  (interactive on the TV). app.atladeus.com refuses framing (frame-ancestors 'none'), so it
  gets a big button that opens it in a new tab. The last, arcade.atladeus.com (party games on
  the big screen, played from phones), gets the big frame: the tip shrinks, the card and the
  bars give way, and the window grows to fill the sheet (the tip is already small by then).

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    card       x 80–540, y 300–520 (what it is)
    link       x 80–540, y 560–610
    bars       x 80–540, y 646–766: the opening's fifteen projects, small; this site's bar lit (name left)
    window     x 600–1480, y 150–670 (16:9 content 840×472 at x 620, y 190)
  The big frame (arcade):
    tip        x 80–370, y 110–190 (the deck's small tip after step 1)
    card       x 80–370, y 240–400 (narrow)
    link       x 80–370, y 430–470
    window     x 400–1520, y 140–772 (content 1080×592 at x 420, y 170)
*/

const SITES = [
  { bar: 'Huset', url: 'home.atladeus.com', rows: ['Plantegning inn,', '3D-hjem ut. Gå rundt', 'i det i førsteperson.'] },
  { bar: 'Ønskelista', url: 'wish.atladeus.com', rows: ['Ønskeliste for jul:', 'dine ønsker og gavene', 'du planlegger.'] },
  { bar: 'Smarthjemmet', url: 'app.atladeus.com', noFrame: true, rows: ['Bygg hjemmet i 3D.', 'Styr de ekte enhetene', 'inni modellen.'] },
  { url: 'arcade.atladeus.com', big: true, rows: ['Festspill på TV-en.', 'Alle spiller fra', 'telefonen sin.'] },
];
const BW = { x: 400, y: 140, w: 1120, h: 632 };          // the big window
const BI = { x: 420, y: 170, w: 1080, h: 592 };          // its content
const WX = 600, WY = 150, WW = 880, WH = 520;
const IX = 620, IY = 190, IW = 840, IH = 472;

export default {
  id: 'projects',
  room: true, // steps 0, 1 and 3: every phone opens the site on the TV (a badge in the zoom-out)
  title: 'Prosjektene',
  steps: 4,
  notes: [
    'home.atladeus.com: plantegning til 3D. Huset er på telefonene deres: gå rundt i det.',
    'wish.atladeus.com: ønskelista. Nå er det den dere har på telefonen.',
    'app.atladeus.com: smarthjem i 3D. Telefonene er ledige igjen.',
    'arcade.atladeus.com: festspill på storskjerm. Telefonene har arcade nå: skriv koden fra TV-en og bli med.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    const u = (v) => `calc(var(--u)*${v / 16})`;
    el.innerHTML = `
      <div class="pin-tl label">Sideprosjekter</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Bygget med <em>AI</em>,<br>på kveldstid.</h2>
      <iframe class="pj-site" style="position:absolute;left:${u(IX)};top:${u(IY)};width:${u(IW)};height:${u(IH)};border:0;opacity:0;background:#16100b"></iframe>
      <iframe class="pj-wide" style="position:absolute;left:${u(BI.x)};top:${u(BI.y)};width:${u(BI.w)};height:${u(BI.h)};border:0;opacity:0;pointer-events:none;background:#07060d;border-radius:${u(8)}"></iframe>
      <a class="pj-big" target="_blank" rel="noopener" style="position:absolute;left:${u(IX + IW / 2 - 200)};top:${u(IY + IH / 2 - 40)};width:${u(400)};height:${u(80)};display:flex;align-items:center;justify-content:center;border-radius:${u(40)};background:var(--accent);font:700 ${u(24)} var(--font-mono);color:#1a120c;text-decoration:none;opacity:0;pointer-events:none">Åpne app.atladeus.com ↗</a>
      <a class="pj-link" target="_blank" rel="noopener" style="position:absolute;left:${u(80)};top:${u(560)};font:700 ${u(20)} var(--font-mono);color:var(--accent-2);text-decoration:none;opacity:0">Åpne i ny fane ↗</a>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 420 });
    const tip = ctx.$('.tip');
    const frame = ctx.$('.pj-site');
    const link = ctx.$('.pj-link');
    const big = ctx.$('.pj-big');
    const wide = ctx.$('.pj-wide');
    // DOM layers sit above the drawing so the drawn window frames them
    [frame, wide, link, big].forEach((n) => el.appendChild(n));
    let P = {};

    const reset = () => {
      svg.innerHTML = ''; delete svg.__k; P = {};
      gsap.set([frame, link, big, wide], { opacity: 0, pointerEvents: 'none' }); gsap.set([frame, link], { pointerEvents: 'auto' });
      gsap.set(link, { top: u(560) }); wide.removeAttribute('src');
    };

    const play = (i, instant) => {
      const tl = gsap.timeline();
      const site = SITES[i];
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        const win = D.g(svg, { 'data-unit': '' });
        floor(win, WX + WW / 2, WY + WH + 24, WW * 0.46);
        P.floor = [...win.children];
        P.drop = D.el('rect', { x: WX, y: WY + 10, width: WW, height: WH, rx: 12, style: 'fill: #0c0806', 'data-bg': '' }, win);
        P.body = D.el('rect', { x: WX, y: WY, width: WW, height: WH, rx: 12, style: `fill: ${lit(svg, '#2a1f17', { hi: 0.12, lo: 0.3 })}; stroke: var(--deco); filter: drop-shadow(0 0 22px rgba(255,140,60,.18))`, 'stroke-width': 2.5, 'data-bg': '' }, win);
        P.dots = [0, 1, 2].map((k) => D.el('circle', { cx: WX + 24 + k * 22, cy: WY + 20, r: 7, style: `fill: ${lit(svg, ['#ff6f9c', '#ffd23f', '#8fe3a2'][k], { hi: 0.5, lo: 0.3 })}; stroke: #1a120c; stroke-width: 1.5` }, win));
        P.bar = D.el('rect', { x: WX + 110, y: WY + 7, width: 420, height: 26, rx: 13, style: 'fill: #16100b', 'data-bg': '' }, win);
        P.url = D.text(win, WX + 128, WY + 26, '', 'url', { style: 'font: 400 15px var(--font-mono); fill: var(--muted)' });
        tl.fromTo(win, { opacity: 0, y: 40, scale: 0.97, transformOrigin: '50% 50%' }, { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: 'back.out(1.5)' }, 0.3);
      }
      if (site.big) return bigFrame(tl, site);
      // swap to this site
      if (P.card) { const old = P.card; tl.to(old, { scaleX: 0, transformOrigin: '50% 50%', duration: 0.25, ease: 'power2.in' }, 0); tl.set(old, { opacity: 0 }, 0.25); }
      tl.to(frame, { opacity: 0, duration: 0.25 }, 0);
      tl.call(() => {
        P.url.textContent = site.url;
        // a site that refuses to be framed gets a big button instead
        if (site.noFrame) frame.removeAttribute('src'); else frame.setAttribute('src', `https://${site.url}`);
        // arcade is heavy and its room code comes once it has loaded: start it, hidden, a step early
        if (i === 2 && !wide.getAttribute('src')) wide.setAttribute('src', 'https://arcade.atladeus.com');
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

    // the last project: everything else gives way and the window grows to fill the sheet
    function bigFrame(tl, site) {
      tl.to([P.card, P.bars, link, big], { opacity: 0, duration: 0.25 }, 0);
      tl.to(frame, { opacity: 0, duration: 0.25 }, 0);
      tl.set(frame, { pointerEvents: 'none' }, 0.25);
      tl.call(() => frame.removeAttribute('src'), null, 0.3);
      tl.to(P.floor, { opacity: 0, duration: 0.3 }, 0);
      const g = { duration: 0.75, ease: 'power3.inOut' };
      tl.to(P.drop, { attr: { x: BW.x, y: BW.y + 10, width: BW.w, height: BW.h }, ...g }, 0.3);
      tl.to(P.body, { attr: { x: BW.x, y: BW.y, width: BW.w, height: BW.h }, ...g }, 0.3);
      P.dots.forEach((d, k) => tl.to(d, { attr: { cx: BW.x + 24 + k * 22, cy: BW.y + 20 }, ...g }, 0.3));
      tl.to(P.bar, { attr: { x: BW.x + 110, y: BW.y + 7 }, ...g }, 0.3);
      tl.to(P.url, { attr: { x: BW.x + 128, y: BW.y + 26 }, ...g }, 0.3);
      tl.call(() => { P.url.textContent = site.url; if (!wide.getAttribute('src')) wide.setAttribute('src', `https://${site.url}`); link.setAttribute('href', `https://${site.url}`); }, null, 0.4);
      tl.fromTo(wide, { opacity: 0, clipPath: 'inset(0 0 100% 0 round 8px)' }, { opacity: 1, clipPath: 'inset(0 0 0% 0 round 8px)', pointerEvents: 'auto', duration: 0.7, ease: 'power3.out', clearProps: 'clipPath' }, 1.05);
      const card = paperCard(svg, 80, 240, 290, site.url.toUpperCase(), site.rows, { size: 20, lineGap: 12 });
      tl.fromTo(card, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.6, ease: 'back.out(1.7)' }, 1.0);
      P.card = card;
      tl.set(link, { top: u(430) }, 0.3);
      tl.to(link, { opacity: 1, duration: 0.3 }, 1.2);
      return tl;
    }

    const s = D.stepper(ctx, { reset, play });
    // on the phones, the site the TV is showing, to try for themselves: step 0 the shared house
    // (VITE_HOME_TOUR in .env.local, so the share link stays out of the public repo), step 1 the
    // wish list; app.atladeus.com (step 2) refuses to be framed; step 3 arcade, straight into the room
    // the big frame holds: arcade posts its code to this page ({ type: 'arcade-room', code, join }) on
    // every claim (load, a redraw, a reconnect, a new room), and answers { type: 'arcade-room?' }.
    // arcade loads hidden from step 2, so the code is usually here already; the phones wait up to 8 s for it; without one they get arcade's join page (type the code
    // from the TV), and a code that comes later moves them into the room.
    // Each closes when the talk moves on.
    const PHONE = {
      0: { url: import.meta.env.VITE_HOME_TOUR || 'https://home.atladeus.com/', title: 'Gå rundt i huset' },
      1: { url: 'https://wish.atladeus.com/', title: 'Prøv ønskelista' },
      3: { url: 'https://arcade.atladeus.com/', title: 'Bli med i arcade' },
    };
    const ARCADE = 'https://arcade.atladeus.com';
    const onArcade = (e) => {
      if (e.origin !== ARCADE || e.source !== wide.contentWindow || e.data?.type !== 'arcade-room') return;
      const code = String(e.data.code || '');
      if (!/^[A-Z]{4}$/.test(code)) return;
      PHONE[3] = { ...PHONE[3], url: `${ARCADE}/${code}` };
      arcadeCode = code;
      // the phones are on (or waiting for) arcade: into the room, also when it changes mid-talk
      if (deckStep() === 3 && !ctx.deck?.instant) phoneFor(3);
    };
    window.addEventListener('message', onArcade);
    // in case the code went out before this page listened: ask
    wide.addEventListener('load', () => { try { wide.contentWindow?.postMessage({ type: 'arcade-room?' }, ARCADE); } catch {} });
    let shown = null, sentUrl = '', arcadeCode = '', waitT = 0;
    const deckStep = () => (ctx.deck?.current?.ctx === ctx ? ctx.deck.step : -1);
    const phoneFor = (n, force) => {
      clearTimeout(waitT);
      if (n === 3 && !arcadeCode && !force) {
        if (shown !== null) { shown = null; relaySend({ type: 'frame-end' }); }
        waitT = setTimeout(() => { if (deckStep() === 3) phoneFor(3, true); }, 8000);
        return;
      }
      if (shown === n && sentUrl === PHONE[n]?.url) return;
      if (PHONE[n]) { shown = n; sentUrl = PHONE[n].url; relaySend({ type: 'frame', ...PHONE[n] }); }
      else if (shown !== null) { shown = null; relaySend({ type: 'frame-end' }); }
    };
    return {
      ...s,
      enter(o) { s.enter(o); if (!ctx.deck?.instant && !ctx.preview) gsap.delayedCall(1.2, () => { const n = deckStep(); if (n >= 0) phoneFor(n); }); },
      step(n, dir) { s.step(n, dir); if (!ctx.deck?.instant) phoneFor(n); },
      dispose() { clearTimeout(waitT); window.removeEventListener('message', onArcade); frame.removeAttribute('src'); wide.removeAttribute('src'); if (shown !== null) { shown = null; relaySend({ type: 'frame-end' }); } },
    };
  },
};
