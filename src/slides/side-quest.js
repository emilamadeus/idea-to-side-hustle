import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { miniDev } from '../engine/minidev.js';
import { glow, lit, slam, burst as rawBurst } from '../engine/juice.js';

// juice.burst's ring renders at full opacity from the moment it is built; hide it until it goes off
const burst = (tl, parent, x, y, at, o) => { const g = rawBurst(tl, parent, x, y, at, o); gsap.set(g.children[1], { opacity: 0 }); return g; };
const HEX = { 'var(--accent)': '#ff5a1f', 'var(--accent-2)': '#ffd23f' };

/*
  Tip: side quests multiply. A Gantt chart, built and broken by the developer himself: a small
  figure (about one and a half bars tall) who types at a laptop while a bar fills, gets an idea
  in a thought bubble, splits the bar, leans into the rest of it and pushes it to its new
  estimate, then drags in the next pipeline. He gets slower and more slumped each time.
    0. Typing: the game bar fills to 40 %. Thought: "Trenger: 50 assets".
    1. He splits the bar and pushes the rest out; the launch moves. He drags in the asset pipeline.
    2. Typing: assets to 20 %. Thought: "Trenger: 20 teksturer".
    3. Split, push; the game's rest is knocked along too. A sigh. He drags in the texture pipeline.
    4. Textures: needed 20, made 500.
    5. Assets: needed 50, made 20 000+, published.
    6. Back to the game: 80 %, and it stalls. He slumps over the laptop.
    7. Three pipelines, one developer: he hops between rows. "Hvilken nå?"
    8. His answer: a pipeline that picks the pipeline. He types at it, and the camera dives into
       his laptop screen, which shows this chart, with him typing at it … an endless zoom.

  Layout zones (svg units, 1600×900 frame):
    tip            y  95–235  (left)
    month header   y 252–272 (room above the top row for a thought)
    rows           game 370 · asset 470 · texture 570 · picker 652 (bars 44 tall, x 460–1516)
    developer      on a row: feet at row + 22, 66 tall; desk and laptop to his right (+14…+50)
    thoughts       up and right of his head, in the gap above his row
    deadline label y 672 (below the chart), multiplier y 708
    counters       x 700–1130, y 700–800
    title block    x ≥ 1160, y ≥ 790 (engine)
*/

const U = (v) => `calc(var(--u) * ${(v / 16).toFixed(2)})`;

const X0 = 460, MW = 88, BH = 44;
const ROW = { game: 370, asset: 470, tex: 570 };
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DES'];
const MONTH_NAMES = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const monthAt = (x) => MONTH_NAMES[Math.min(11, Math.max(0, Math.ceil((x - X0) / MW) - 1))];

// Pipelines: planned length and where each one blocks
const GAME = { x: X0, w: 3 * MW, block: 0.4, final: 0.8 };
const ASSET = { x: GAME.x + GAME.w * GAME.block, w: 4 * MW, block: 0.2 };
const TEX = { x: ASSET.x + ASSET.w * ASSET.block, w: 3 * MW };
const GAME_REM = GAME.w * (1 - GAME.block);
const ASSET_REM = ASSET.w * (1 - ASSET.block);
// Where the blocked remainders end up after each spill
const AFTER1 = { gameRest: ASSET.x + ASSET.w };
const AFTER3 = { assetRest: TEX.x + TEX.w, gameRest: TEX.x + TEX.w + ASSET_REM };
const DEADLINE = [GAME.x + GAME.w, AFTER1.gameRest + GAME_REM, AFTER3.gameRest + GAME_REM];

const CSS = `
.slide-side-quest .sq-tip { position: absolute; left: var(--pad); top: ${U(118)}; font-size: calc(var(--u) * 3.6); }
.slide-side-quest .zone { position: absolute; left: ${U(600)}; top: ${U(700)}; width: ${U(400)}; opacity: 0; }
.slide-side-quest .zone .counter { font-size: calc(var(--u) * 4.2); }
.slide-side-quest .zone .ask { font: var(--display-weight) calc(var(--u) * 2.6) / 1.05 var(--font-display); letter-spacing: var(--display-tracking); color: var(--fg); }
`;

export default {
  id: 'side-quest',
  title: 'Sideprosjektet',
  steps: 9,
  helpAt: 'top', // the bottom edge is the developer portrait and the deadline
  notes: [
    'Når man starter et prosjekt, ser man som regel for seg en deadline, en dato da ting skal være klart. Jeg ville lage et spill. Etter å ha begynt finner jeg ut at jeg trenger ressurser til spillet.',
    'I stedet for å lage ressursene jeg trenger, tenker jeg: «Det er sikkert andre i samme situasjon.» Så jeg lager et eget produkt som kan masseprodusere slike ressurser. Lanseringen av spillet blir skjøvet ut.',
    'Under utviklingen av ressurs-pipelinen finner jeg fort ut at ressursene trenger teksturer.',
    'Så jeg lager en ny pipeline som masseproduserer teksturer. Lanseringen blir nok en gang utsatt.',
    'Jeg har i praksis selv gjort det jeg vil at agenten skal unngå: overengineert en løsning.',
    'Et behov for 200–300 ressurser til spillet ble til over 20 000 ressurser og over 500 teksturer. Silver liningen er at asset-pipelinen ble publisert.',
    'Tilbake til spillet, som står på ca. 80 %, der motivasjonen startet med en lansering for lenge siden. Men nå har jeg et nytt problem.',
    'Jeg har nå tre pipelines, men bare maskinkraft til å kjøre én av dem om gangen.',
    'Den naturlige løsningen: en pipeline som velger pipeline.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <style>${CSS}</style>
      <div class="pin-tl label">Sideprosjekter</div>
      <h2 class="tip sq-tip">Ett prosjekt.<br><em>Tre</em> pipelines.</h2>
      <div class="zone zone-tex"><div class="counter">0</div><div class="counter-label">teksturer laget · trengte 20</div></div>
      <div class="zone zone-asset"><div class="counter">0</div><div class="counter-label">assets laget · trengte 50</div></div>
`;
    const svg = D.stage(el);
    glow(svg, { cx: 960, cy: 470 });
    const tip = ctx.$('.sq-tip');
    const zTex = ctx.$('.zone-tex'), zAsset = ctx.$('.zone-asset');

    let P = {};
    let loops = [];
    let loops2 = []; // breathing: runs across steps
    let zoomer = null;

    // ---------- building blocks ----------
    function defs() {
      const d = D.el('defs', {}, svg);
      const pat = D.el('pattern', { id: 'sq-hatch', width: 12, height: 12, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, d);
      D.el('rect', { x: 0, y: 0, width: 4, height: 12, style: 'fill: var(--note)', opacity: 0.55 }, pat);
    }

    // A pipeline bar: outline track + done fill + % label inside the fill.
    function pipeline(p, y, color, name) {
      const grp = D.g(svg, { 'data-unit': '' });
      const fillOf = lit(svg, HEX[color] || color, { hi: 0.45, lo: 0.35 });
      const track = D.el('rect', { x: p.x, y: y - BH / 2, width: p.w, height: BH, rx: 6, style: 'fill: rgba(0,0,0,.28); stroke: var(--deco)', 'stroke-width': 3 }, grp);
      const fill = D.el('rect', { x: p.x, y: y - BH / 2, width: 0, height: BH, rx: 6, style: `fill: ${fillOf}; filter: drop-shadow(0 4px 0 rgba(0,0,0,.45))` }, grp);
      const pct = D.text(grp, p.x + 10, y + 7, '', 'bar-pct', { style: 'font: 700 18px var(--font-mono); fill: #1a0d05' });
      const lbl = D.text(svg, 120, y + 11, name, 'head');
      return { grp, track, fill, pct, lbl, p, y, color: fillOf };
    }
    const setPct = (bar, v) => {
      bar.pct.textContent = `${Math.round(v * 100)} %`;
      const w = +bar.fill.getAttribute('width');
      bar.pct.setAttribute('x', bar.p.x + Math.max(10, w - 62));
    };
    const fillTo = (bar, frac, dur, ease = 'power2.out') => {
      const s = { v: (+bar.fill.getAttribute('width')) / bar.p.w };
      return gsap.to(s, {
        v: frac, duration: dur, ease,
        onUpdate: () => { bar.fill.setAttribute('width', bar.p.w * s.v); setPct(bar, s.v); },
      });
    };
    // Block: zigzag break at the fill end + hatched, dashed remainder that moves later.
    function block(bar, frac) {
      const bx = bar.p.x + bar.p.w * frac, y = bar.y;
      const zig = D.p(svg, `M${bx} ${y - 26} l7 8 l-7 8 l7 8 l-7 8 l7 8 l-7 8`, 'pencil');
      const rem = D.g(svg, { 'data-unit': '' });
      const w = bar.p.w * (1 - frac);
      const hatch = D.el('rect', { x: bx, y: y - BH / 2, width: w, height: BH, rx: 6, fill: 'url(#sq-hatch)' }, rem);
      D.el('rect', { x: bx, y: y - BH / 2, width: w, height: BH, rx: 6, fill: 'none', style: 'stroke: var(--fg)', 'stroke-width': 2.5, 'stroke-dasharray': '8 7' }, rem);
      const rfill = D.el('rect', { x: bx, y: y - BH / 2, width: 0, height: BH, rx: 6, style: `fill: ${bar.color}; filter: drop-shadow(0 4px 0 rgba(0,0,0,.45))` }, rem);
      gsap.set([zig, rem], { opacity: 0 });
      return { zig, rem, hatch, rfill, x: bx, w, cut: () => bar.track.setAttribute('width', bar.p.w * frac) };
    }
    const showBlock = (b) => gsap.timeline()
      .call(b.cut, null, 0)
      .set(b.zig, { opacity: 1 }, 0)
      .add(D.drawOn(b.zig, { duration: 0.3 }), 0)
      .fromTo(b.rem, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0);
    // Deadline: dashed vertical line + label under the chart + pencil multiplier.
    function deadline() {
      const grp = D.g(svg);
      D.p(grp, 'M0 318 V640', 'acc', { 'stroke-dasharray': '10 8' });
      const txt = D.text(grp, 0, 672, 'LANSERING: MARS', 'mono', { 'text-anchor': 'middle', style: 'font: 400 19px var(--font-mono); fill: var(--accent); letter-spacing: .06em' });
      const mult = D.pencil(grp, 130, 684, '', { size: 42, rotate: -6, anchor: 'start' });
      gsap.set(grp, { x: DEADLINE[0] });
      return { grp, txt, mult };
    }
    const moveDeadline = (tl, k, at) => {
      tl.to(P.dl.grp, { x: DEADLINE[k], duration: 1.1, ease: 'power3.inOut' }, at);
      tl.call(() => fx.scramble(P.dl.txt, `LANSERING: ${monthAt(DEADLINE[k]).toUpperCase()}`, { duration: 0.7 }), null, at + 0.4);
      tl.call(() => { P.dl.txt.textContent = `LANSERING: ${monthAt(DEADLINE[k]).toUpperCase()}`; P.dl.mult.textContent = `×${k + 1}`; }, null, at + 1.15);
      tl.fromTo(P.dl.mult, { opacity: 0 }, { opacity: 1, duration: 0.4 }, at + 1.15);
    };

    // the pencil multiplier lands hard next to the moved deadline (it lives in the moving group,
    // so the slam is a scale about its own box)
    const multSlam = (tl, at) => {
      tl.fromTo(P.dl.mult, { opacity: 0, scale: 2.4, transformOrigin: '30% 60%' }, { opacity: 1, scale: 1, transformOrigin: '30% 60%', duration: 0.4, ease: 'power4.in', immediateRender: false }, at);
      tl.to(P.dl.mult, { scale: 1.12, transformOrigin: '30% 60%', duration: 0.08, yoyo: true, repeat: 1 }, at + 0.4);
      tl.fromTo(P.dl.txt, { x: 0 }, { x: 3, duration: 0.045, yoyo: true, repeat: 5, immediateRender: false }, at + 0.4);
      tl.call(() => D.milestone(0.6), null, at + 0.4);
    };

    // ---------- motivation: a close-up of the same developer, and his coffee ----------
    // The inset is the chart's developer again (src/engine/minidev.js), 4.2 times bigger and
    // cropped to head and shoulders, so the audience sees it is him. Motivation is coffee: four
    // filled cups that he drains, step by step.
    const INSET = { x: 110, y: 700, w: 220, h: 160 };
    function portrait() {
      const grp = D.g(svg);
      const frame = D.g(grp, { 'data-unit': '' });
      D.text(frame, INSET.x, INSET.y - 12, 'NÆRBILDE', 'mono', { style: 'font: 700 13px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      D.el('rect', { x: INSET.x, y: INSET.y, width: INSET.w, height: INSET.h, rx: 12, style: 'fill: #1d1510; stroke: var(--deco); stroke-width: 2.5' }, frame);
      const cp = D.el('clipPath', { id: 'sq-inset' }, frame);
      D.el('rect', { x: INSET.x + 2, y: INSET.y + 2, width: INSET.w - 4, height: INSET.h - 4, rx: 10 }, cp);
      const view = D.g(frame, { 'clip-path': 'url(#sq-inset)' });
      // head and shoulders: scale 4.2, head about a third down the frame
      const K = 4.2;
      const holder = D.g(view, { transform: `translate(${INSET.x + 104} ${INSET.y + 58 + 56 * K}) scale(${K})` });
      const close = miniDev(holder, { idPrefix: 'sq-dev' });
      close.deskG.remove(); // no desk in the close-up
      // keep the outlines as fine as the rest of the slide at this size
      close.g.querySelectorAll('rect, circle, ellipse, path').forEach((n) => n.setAttribute('vector-effect', 'non-scaling-stroke'));
      close.g.removeAttribute('data-unit'); // part of the inset, not a unit of its own
      // coffee: four cups, each with its own level and a wisp of steam when full
      const meter = D.g(grp, { 'data-unit': '' });
      D.text(meter, 360, 760, 'KAFFE', 'mono', { style: 'font: 700 13px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      const cups = [0, 1, 2, 3].map((k) => {
        const x = 360 + k * 40, y = 778;
        const c = D.g(meter);
        const id = `sq-cup-${k}`;
        const cpc = D.el('clipPath', { id }, c);
        D.el('rect', { x: x + 2, y: y + 2, width: 22, height: 28, rx: 3 }, cpc);
        D.el('rect', { x, y, width: 26, height: 32, rx: 4, style: 'fill: #2a1d14; stroke: #fff3e3; stroke-width: 2.5' }, c);
        const level = D.el('rect', { x: x + 2, y: y + 2, width: 22, height: 28, style: 'fill: #6b3f22', 'clip-path': `url(#${id})` }, c);
        D.p(c, `M${x + 26} ${y + 8} q9 0 9 8 q0 8 -9 8`, '', { style: 'fill: none; stroke: #fff3e3; stroke-width: 2.5' });
        const steam = D.p(c, `M${x + 9} ${y - 5} q-3 -5 0 -10 M${x + 17} ${y - 5} q-3 -5 0 -10`, '', { style: 'fill: none; stroke: #b8a48e; stroke-width: 2; stroke-linecap: round' });
        return { c, level, steam, x, y };
      });
      return { grp, close, cups };
    }
    // levels per mood: 0 fresh · 1 first detour · 2 second detour · 3 stuck at 80 % · 4 published
    const MOOD = [
      { lv: [1, 1, 1, 1], face: 'smile', slump: 0 },
      { lv: [1, 1, 1, 0.35], face: 'flat', slump: 4 },
      { lv: [1, 0.5, 0, 0], face: 'frown', slump: 10 },
      { lv: [0.1, 0, 0, 0], face: 'tired', slump: 18, tip: true },
      { lv: [1, 0.3, 0, 0], face: 'smile', slump: 4 },
    ];
    function mood(tl, k, at = 0) {
      const m = MOOD[k];
      P.port.cups.forEach((cup, i) => {
        const h = 28 * m.lv[i];
        tl.to(cup.level, { attr: { y: cup.y + 2 + (28 - h), height: h }, duration: 0.9, ease: 'power2.inOut' }, at + i * 0.08);
        tl.to(cup.steam, { opacity: m.lv[i] > 0.9 ? 1 : 0, duration: 0.4 }, at + i * 0.08);
      });
      // the last empty cup tips over when he is done in
      const last = P.port.cups[3];
      tl.to(last.c, { rotation: m.tip ? 90 : 0, svgOrigin: `${last.x + 26} ${last.y + 32}`, duration: 0.6, ease: m.tip ? 'bounce.out' : 'power2.out' }, at + 0.4);
      P.port.close.face(tl, m.face, at);
      P.port.close.slump(tl, m.slump, at, 1.0);
    }

    // ---------- the developer on the chart (src/engine/minidev.js) ----------
    let typer = null, breath = null;
    const startTyping = (speed) => { typer?.kill(); typer = P.dev.typing(speed); };
    const stopTyping = () => { typer?.kill(); typer = null; loops.forEach((l) => l.kill()); loops = []; };
    const here = () => gsap.getProperty(P.dev.g, 'x');
    // to another row: a cut (out, move, in), never a walk through the chart
    function cutTo(tl, x, row, at) {
      tl.to(P.dev.g, { opacity: 0, duration: 0.25 }, at);
      tl.set(P.dev.g, { x, y: row + BH / 2 }, at + 0.25);
      tl.to(P.dev.g, { opacity: 1, duration: 0.25 }, at + 0.3);
      return at + 0.55;
    }

    // ---------- overshoot: a bar filled with small tiles, past a "trengte" mark ----------
    const MATERIALS = ['#8a6040', '#a5784e', '#7d7a73', '#9a958c', '#6f7b85', '#a3adb5', '#8c4a3c', '#5e6b4a', '#9a4a2e', '#b59a6e'];
    const PROPS = ['#c9935a', '#a5784e', '#8a6040', '#d9b27a', '#7a5233', '#b98a5a'];
    // inside: the bar group to live in, under its % label (so the label stays on top)
    function mosaic(tl, x, w, row, palette, at, dur, inside = null) {
      const g = inside ? D.el('g', {}, null) : D.g(svg, { 'data-unit': '' });
      if (inside) inside.insertBefore(g, inside.querySelector('.bar-pct'));
      const cols = Math.floor(w / 11), rows = 4, tw = (w - 2) / cols, th = (BH - 2) / rows;
      const colsG = [];
      for (let c = 0; c < cols; c++) {
        const cg = D.g(g, { opacity: 0 });
        for (let r = 0; r < rows; r++) {
          const k = (c * 7 + r * 13) % palette.length;
          D.el('rect', { x: x + 1 + c * tw + 0.6, y: row - BH / 2 + 1 + r * th + 0.6, width: tw - 1.2, height: th - 1.2, rx: 1.2, style: `fill: ${palette[k]}` }, cg);
        }
        colsG.push(cg);
      }
      tl.to(colsG, { opacity: 1, duration: 0.12, stagger: dur / cols, ease: 'none' }, at);
      return g;
    }
    function need(tl, x, row, label, at) {
      const g = D.g(svg, { 'data-unit': '', 'data-overlap-ok': '' }); // a mark on the bar, by design
      D.p(g, `M${x} ${row - BH / 2 - 8} V${row + BH / 2 + 2}`, '', { style: 'fill: none; stroke: #fff3e3; stroke-width: 3; stroke-linecap: round' });
      D.text(g, x + 6, row - BH / 2 - 10, label.toUpperCase(), 'need', { style: 'font: 700 14px var(--font-mono); letter-spacing: .1em; fill: #fff3e3' });
      tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.4 }, at);
      return g;
    }

    // ---------- the finale: an endless zoom into the developer's laptop screen ----------
    // Everything on the chart moves into one world group. Copies of it are nested into the
    // laptop screen, each inside the last (the transform T maps the frame onto the screen).
    // The camera zooms about T's fixed point by 1/k, the scale of T, and loops: after one
    // loop the first copy fills the frame exactly as the original did, so the seam is invisible.
    function dive() {
      const scr = P.dev.screen.getBoundingClientRect();
      const box = svg.getBoundingClientRect();
      const f = 1600 / box.width;
      const sx = (scr.left - box.left) * f, sy = (scr.top - box.top) * f, sw = scr.width * f;
      const k = sw / 1600;                     // the screen is 16:9, like the frame
      // the dive stays inside the frame: an untransformed, clipped wrapper around the world
      const defsEl = svg.querySelector('defs') || D.el('defs', {}, svg);
      if (!svg.querySelector('#sq-frame')) D.el('rect', { x: 0, y: 0, width: 1600, height: 900 }, D.el('clipPath', { id: 'sq-frame' }, defsEl));
      const wrap = D.g(svg, { 'clip-path': 'url(#sq-frame)' });
      const world = D.g(wrap);
      [...svg.childNodes].filter((n) => n !== wrap && n.tagName !== 'defs').forEach((n) => world.append(n));
      const T = (n) => `translate(${sx * (1 - k ** n) / (1 - k)} ${sy * (1 - k ** n) / (1 - k)}) scale(${k ** n})`;
      const base = world.cloneNode(true);
      [1, 2, 3].forEach((n) => {
        const c = base.cloneNode(true);
        c.setAttribute('transform', T(n));
        c.setAttribute('data-bg', '');
        world.append(c);
      });
      const F = [sx / (1 - k), sy / (1 - k)];   // fixed point of T
      const z = { p: 0 };
      zoomer = gsap.to(z, {
        p: 1, duration: 4.5, ease: 'none', repeat: -1,
        onUpdate: () => {
          const S = (1 / k) ** z.p;
          world.setAttribute('transform', `translate(${F[0]} ${F[1]}) scale(${S}) translate(${-F[0]} ${-F[1]})`);
        },
      });
      ctx.track(zoomer);
      gsap.to(tip, { opacity: 0, duration: 0.6 }); // the title would sit still over the dive
    }

    const counter = (zone, to, dur, ease, at, tl, suffix = '') => {
      const c = zone.querySelector('.counter');
      const s = { v: 0 };
      tl.fromTo(zone, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4 }, at);
      tl.to(s, { v: to, duration: dur, ease, onUpdate: () => { c.textContent = Math.round(s.v).toLocaleString('nb-NO') + (s.v >= to ? suffix : ''); } }, at + 0.2);
      // it lands: a pop, and the number goes gold
      tl.fromTo(c, { scale: 1.35, transformOrigin: '0% 70%' }, { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.45)', immediateRender: false }, at + 0.2 + dur);
      tl.call(() => { c.style.color = 'var(--accent-2)'; c.style.textShadow = '0 .06em 0 #8a3c06, 0 0 .4em rgba(255,170,60,.45)'; }, null, at + 0.2 + dur);
    };

    // ---------- steps ----------
    const reset = () => {
      loops.forEach((l) => l.kill()); loops = [];
      loops2.forEach((l) => l.kill()); loops2 = [];
      typer?.kill(); typer = null;
      svg.innerHTML = ''; delete svg.__k;
      gsap.set([zTex, zAsset], { opacity: 0, x: 0, y: 0 });
      [zTex, zAsset].forEach((z) => { const c = z.querySelector('.counter'); c.style.color = ''; c.style.textShadow = ''; });
      zoomer?.kill(); zoomer = null;
      gsap.set(tip, { opacity: 1 });
      P = {};
      defs();
    };

    const play = (i, instant) => {
      const tl = gsap.timeline();

      const d = P.dev;
      // a split and a push: crack on, chop, step up, brace, and push the rest out to its new place
      const splitPush = (bar, frac, key, to, at, { speed, tired }) => {
        const bx = bar.p.x + bar.p.w * frac;
        tl.call(stopTyping, null, at);
        d.desk(tl, false, at);
        d.pose(tl, 'idle', at, 0.3);
        d.pose(tl, 'chopUp', at + 0.35, 0.45, 'power2.out');            // anticipation
        d.pose(tl, 'chopDown', at + 0.85, 0.12, 'power4.in');           // the chop
        P[key] = block(bar, frac);
        tl.add(showBlock(P[key]), at + 0.95);
        tl.fromTo(bar.grp, { x: 0 }, { x: 2, duration: 0.05, yoyo: true, repeat: 3, immediateRender: false }, at + 0.97);
        burst(tl, svg, bx, bar.y, at + 0.95, { n: 10, spread: 90, coins: 0, colors: ['#fff3e3', '#ffd23f', '#ff6f9c'] });
        tl.call(() => D.milestone(0.5), null, at + 0.95);
        d.pose(tl, 'idle', at + 1.15, 0.35);
        let t = d.walk(tl, bx + 2, bx - 12, at + 1.4, { speed: 60 });
        d.pose(tl, 'push', t, 0.45, 'power2.out');                     // brace
        d.face(tl, tired ? 'tired' : 'frown', t);
        const dist = Math.abs(to - bx);
        const end = d.walk(tl, bx - 12, to - 12, t + 0.5, { speed, push: true });
        tl.to(P[key].rem, { x: to - bx, duration: end - t - 0.5, ease: 'none' }, t + 0.5);
        void dist;
        return { t: t + 0.5, end };
      };
      // the next pipeline: he drags it in, leaning back, then steps to its start and types
      const place = (pipe, x, row, at, { tired }) => {
        let t = cutTo(tl, x + pipe.p.w * 0.45, row, at);
        d.desk(tl, false, at);
        d.pose(tl, 'drag', t, 0.35);
        tl.to(pipe.track, { attr: { width: pipe.p.w }, duration: 1.2, ease: 'power2.out' }, t + 0.15);
        tl.add(D.fadeIn(pipe.lbl), t + 0.2);
        t = d.walk(tl, x + pipe.p.w * 0.45, x + 2, t + 0.3, { speed: tired ? 70 : 95 });
        d.pose(tl, 'idle', t, 0.3);
        d.desk(tl, true, t);
        d.pose(tl, 'type', t + 0.3, 0.35);
        return t + 0.65;
      };

      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        const grid = D.g(svg, { 'data-bg': '' });
        MONTHS.forEach((m, k) => {
          D.text(grid, X0 + k * MW + MW / 2, 268, m, 'mono', { 'text-anchor': 'middle', style: 'font: 400 18px var(--font-mono); fill: var(--muted); letter-spacing: .06em' });
          D.p(grid, `M${X0 + k * MW} 318 V640`, 'thin', { opacity: 0.3 });
        });
        D.p(grid, `M${X0 + 12 * MW} 318 V640`, 'thin', { opacity: 0.3 });
        tl.add(D.fadeIn(grid), 0.3);
        P.game = pipeline(GAME, ROW.game, 'var(--accent)', 'Game pipeline');
        tl.add(D.fadeIn([P.game.grp, P.game.lbl]), 0.5);
        P.dl = deadline();
        tl.add(D.fadeIn(P.dl.grp), 0.7);
        P.port = portrait();
        loops2.push(P.port.close.breathe());
        tl.add(D.fadeIn(P.port.grp), 0.8);
        mood(tl, 0, 0.8);
        P.dev = miniDev(svg, { idPrefix: 'sq-dev' });
        const dd = P.dev;
        gsap.set(dd.g, { x: GAME.x + 2, y: ROW.game + BH / 2 });
        dd.cup(0);
        breath = dd.breathe(); loops2.push(breath);
        tl.fromTo(dd.g, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.8);
        // eager: he cracks on, typing fast, nodding along; the bar fills under his hands
        dd.pose(tl, 'type', 1.0, 0.35);
        tl.call(() => startTyping(1.25), null, 1.2);
        tl.add(fillTo(P.game, GAME.block, 2.4), 1.2);
        tl.to(dd.g, { x: GAME.x + GAME.w * GAME.block + 2, duration: 2.4, ease: 'power2.out' }, 1.2);
        // he stops, leans back, scratches his head: something is missing
        tl.call(stopTyping, null, 3.6);
        dd.pose(tl, 'scratch', 3.7, 0.4);
        dd.face(tl, 'o', 3.8);
        P.th = dd.think(tl, 'Trenger: 50 assets', 4.0);
      }

      if (i === 1) {
        d.pop(tl, P.th, 0);
        d.face(tl, 'flat', 0.1);
        P.asset = pipeline(ASSET, ROW.asset, 'var(--accent-2)', '3D asset pipeline');
        gsap.set(P.asset.track, { attr: { width: 0 } }); gsap.set(P.asset.lbl, { opacity: 0 });
        const { t, end } = splitPush(P.game, GAME.block, 'gameBlock', AFTER1.gameRest, 0.3, { speed: 85 });
        tl.to(P.dl.grp, { x: DEADLINE[1], duration: end - t, ease: 'none' }, t);
        tl.call(() => { P.dl.txt.textContent = `LANSERING: ${monthAt(DEADLINE[1]).toUpperCase()}`; P.dl.mult.textContent = '×2'; }, null, end);
        multSlam(tl, end);
        // he straightens up and wipes his brow
        d.pose(tl, 'wipe', end + 0.1, 0.35);
        d.pose(tl, 'idle', end + 0.6, 0.35);
        d.slump(tl, 4, end + 0.6);
        mood(tl, 1, end);
        const fin = place(P.asset, ASSET.x, ROW.asset, end + 1.1, { tired: false });
        tl.call(() => startTyping(1.0), null, fin);
        tl.call(() => d.cup(1), null, fin);
        d.face(tl, 'flat', fin);
      }

      if (i === 2) {
        tl.call(() => startTyping(0.95), null, 0.1);
        tl.add(fillTo(P.asset, ASSET.block, 2.0), 0.1);
        tl.to(d.g, { x: ASSET.x + ASSET.w * ASSET.block + 2, duration: 2.0, ease: 'power2.out' }, 0.1);
        tl.call(stopTyping, null, 2.2);
        // not again: a hand to the face
        d.pose(tl, 'facepalm', 2.3, 0.4);
        d.face(tl, 'frown', 2.3);
        P.th = d.think(tl, 'Trenger: 20 teksturer', 2.7);
      }

      if (i === 3) {
        d.pop(tl, P.th, 0);
        P.tex = pipeline(TEX, ROW.tex, 'var(--accent)', 'Texture pipeline');
        gsap.set(P.tex.track, { attr: { width: 0 } }); gsap.set(P.tex.lbl, { opacity: 0 });
        const { t, end } = splitPush(P.asset, ASSET.block, 'assetBlock', AFTER3.assetRest, 0.3, { speed: 62, tired: true });
        // the game's rest gets knocked along too
        tl.to(P.gameBlock.rem, { x: AFTER3.gameRest - P.gameBlock.x, duration: end - t, ease: 'none' }, t + 0.15);
        tl.to(P.dl.grp, { x: DEADLINE[2], duration: end - t, ease: 'none' }, t + 0.15);
        tl.call(() => { P.dl.txt.textContent = `LANSERING: ${monthAt(DEADLINE[2]).toUpperCase()}`; P.dl.mult.textContent = '×3'; }, null, end + 0.15);
        multSlam(tl, end + 0.15);
        // he looks up at it, and sighs
        d.pose(tl, 'idle', end + 0.1, 0.4);
        d.pose(tl, 'lookL', end + 0.5, 0.35);
        d.slump(tl, 10, end + 0.9);
        const s1 = d.sigh(tl, end + 1.0);
        d.think(tl, 'Pff.', end + 1.1, 1.4);
        mood(tl, 2, end + 0.9);
        const fin = place(P.tex, TEX.x, ROW.tex, s1 + 0.4, { tired: true });
        tl.call(() => startTyping(0.8), null, fin);
        tl.call(() => d.cup(2), null, fin);
        d.face(tl, 'tired', fin);
      }

      if (i === 4) {
        // textures: needed 20, made 500. A burst of the old energy.
        tl.call(() => startTyping(1.6), null, 0);
        d.face(tl, 'smile', 0.2);
        tl.add(fillTo(P.tex, 1, 2.4, 'power1.inOut'), 0);
        tl.to(d.g, { x: TEX.x + TEX.w + 12, duration: 2.4, ease: 'power1.inOut' }, 0);
        tl.call(stopTyping, null, 2.4);
        d.pose(tl, 'idle', 2.5, 0.3);
        counter(zTex, 500, 2.4, 'power2.in', 0.3, tl);
        mosaic(tl, TEX.x, TEX.w, ROW.tex, MATERIALS, 0, 2.4, P.tex.grp);
        tl.call(() => P.tex.pct.setAttribute('style', 'font: 700 18px var(--font-mono); fill: #fff3e3; paint-order: stroke; stroke: #1a0d05; stroke-width: 4'), null, 0.4);
        need(tl, TEX.x + TEX.w * (20 / 500), ROW.tex, 'trengte 20', 0.2);
        P.subT = D.text(svg, 120, ROW.tex + 40, '500 teksturer', 'mono', { style: 'font: 400 18px var(--font-mono); fill: var(--accent)' });
        tl.add(D.fadeIn(P.subT), 2.6);
      }

      if (i === 5) {
        // assets resume: needed 50, made 20 000+, published. He allows himself a fist pump.
        tl.to(zTex, { opacity: 0, duration: 0.3 }, 0);
        const rem = P.assetBlock;
        cutTo(tl, AFTER3.assetRest + 2, ROW.asset, 0.1);              // the pushed rest starts here
        d.pose(tl, 'type', 0.5, 0.3);
        tl.call(() => startTyping(1.3), null, 0.7);
        tl.to([rem.hatch, rem.zig], { opacity: 0, duration: 0.4 }, 0.3);
        const sv = { v: 0 };
        tl.to(sv, { v: 1, duration: 2.4, ease: 'power1.inOut', onUpdate: () => { rem.rfill.setAttribute('width', rem.w * sv.v); setPct(P.asset, ASSET.block + (1 - ASSET.block) * sv.v); } }, 0.7);
        tl.to(d.g, { x: AFTER3.assetRest + rem.w + 2, duration: 2.4, ease: 'power1.inOut' }, 0.7);
        tl.call(stopTyping, null, 3.1);
        counter(zAsset, 20000, 3, 'expo.in', 0.4, tl, '+');
        mosaic(tl, AFTER3.assetRest, rem.w, ROW.asset, PROPS, 0.7, 2.4);
        need(tl, ASSET.x + 2, ROW.asset, 'trengte 50', 0.4);
        P.subA = D.text(svg, 120, ROW.asset + 40, '20 000+ assets', 'mono', { style: 'font: 400 18px var(--font-mono); fill: var(--accent-2)' });
        tl.add(D.fadeIn(P.subA), 2.8);
        const sx = (ASSET.x + ASSET.w * ASSET.block + AFTER3.assetRest) / 2;
        P.stamp = D.g(svg, { 'data-unit': '' });
        D.stamp(P.stamp, sx, ROW.asset, 'PUBLISERT', { size: 24, rotate: -6 });
        slam(tl, P.stamp, sx, ROW.asset, 3.0, { from: 2.6, shake: P.asset.grp, burst: null, milestone: 1 });
        burst(tl, svg, sx, ROW.asset, 3.42, { n: 26, spread: 260, coins: 3 });
        d.pose(tl, 'fist', 3.45, 0.25, 'back.out(3)');
        d.face(tl, 'smile', 3.45);
        tl.to(d.g, { y: `-=6`, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' }, 3.5);
        d.pose(tl, 'idle', 4.2, 0.5);
        mood(tl, 4, 3.4);
        tl.call(() => d.cup(3), null, 3.4);
      }

      if (i === 6) {
        // back to the game: resumes to 80 % and stalls; he jabs at it, then sinks onto the laptop
        tl.call(stopTyping, null, 0);
        tl.to(zAsset, { opacity: 0, duration: 0.3 }, 0);
        const rem = P.gameBlock;
        const gx = AFTER3.gameRest;                                 // the pushed rest starts here
        cutTo(tl, gx + 2, ROW.game, 0.1);
        tl.to([rem.hatch, rem.zig], { opacity: 0, duration: 0.4 }, 0.2);
        const target = (GAME.final - GAME.block) / (1 - GAME.block);
        d.pose(tl, 'type', 0.5, 0.3);
        d.face(tl, 'flat', 0.5);
        tl.call(() => startTyping(1.0), null, 0.7);
        const sv = { v: 0 };
        tl.to(sv, { v: target, duration: 2, ease: 'power2.out', onUpdate: () => { rem.rfill.setAttribute('width', rem.w * sv.v); setPct(P.game, GAME.block + (1 - GAME.block) * sv.v); } }, 0.7);
        tl.to(d.g, { x: gx + rem.w * target + 2, duration: 2, ease: 'power2.out' }, 0.7);
        tl.call(stopTyping, null, 2.7);
        d.face(tl, 'frown', 2.7);
        d.pose(tl, 'chopDown', 2.9, 0.12, 'power4.in');               // jab, jab
        d.pose(tl, 'type', 3.05, 0.15);
        d.pose(tl, 'chopDown', 3.3, 0.12, 'power4.in');
        d.pose(tl, 'type', 3.45, 0.15);
        d.slump(tl, 30, 3.8, 1.6);
        d.pose(tl, 'slumpDesk', 3.8, 1.6, 'sine.inOut');
        d.face(tl, 'tired', 4.2);
        mood(tl, 3, 3.6);
        // the bar keeps trying for 81 %
        const cs = { v: target };
        const nudge = target + 5 / rem.w;
        tl.call(() => loops.push(gsap.timeline({ repeat: -1, repeatDelay: 1.6 })
          .to(cs, { v: nudge, duration: 1.1, ease: 'sine.inOut', onUpdate: () => rem.rfill.setAttribute('width', rem.w * cs.v) })
          .to(cs, { v: target, duration: 0.2, ease: 'power3.in', onUpdate: () => rem.rfill.setAttribute('width', rem.w * cs.v) })), null, instant ? 0 : 5.4);
      }

      if (i === 7) {
        // three pipelines, one developer: a spotlight hops between rows, and so does he
        tl.call(stopTyping, null, 0);
        const spot = D.el('rect', { x: 100, y: ROW.game - 40, width: 1430, height: 80, rx: 10, style: 'fill: var(--accent-2)', opacity: 0, 'data-bg': '' }, svg);
        svg.insertBefore(spot, svg.firstChild.nextSibling);
        tl.to(spot, { opacity: 0.08, duration: 0.4 }, 0);
        d.slump(tl, 12, 0, 0.6);
        d.pose(tl, 'idle', 0, 0.6);
        d.desk(tl, false, 0.2);
        const gEnd = AFTER3.gameRest + P.gameBlock.w * ((GAME.final - GAME.block) / (1 - GAME.block));
        const at = { game: [gEnd + 2, ROW.game], asset: [AFTER3.assetRest + P.assetBlock.w + 2, ROW.asset], tex: [TEX.x + TEX.w + 12, ROW.tex] };
        const order = ['asset', 'tex', 'game', 'tex', 'asset', 'game'];
        P.th = d.think(tl, 'Hvilken nå?', 0.6);
        const hop = gsap.timeline({ repeat: -1 });
        order.forEach((r, k) => {
          const t0 = k * 1.1 + 0.4;
          hop.to(spot, { attr: { y: at[r][1] - 40 }, duration: 0.35, ease: 'power3.inOut' }, t0);
          hop.to(d.g, { opacity: 0, duration: 0.15 }, t0);
          hop.set(d.g, { x: at[r][0], y: at[r][1] + BH / 2 }, t0 + 0.15);
          hop.to(d.g, { opacity: 1, duration: 0.15 }, t0 + 0.2);
          // a look left, a look right: which one?
          [['lookL', 0.45], ['lookR', 0.75]].forEach(([n, dt]) => {
            const sub = gsap.timeline(); d.pose(sub, n, 0, 0.2); hop.add(sub, t0 + dt);
          });
        });
        tl.call(() => loops.push(hop), null, 1.2);
        if (instant) hop.pause(0);
        P.spot = spot;
      }

      if (i === 8) {
        // his answer to too many pipelines: another pipeline. Then the dive into his screen.
        tl.call(stopTyping, null, 0);
        tl.to([P.dl.grp, P.th], { opacity: 0, duration: 0.4 }, 0);
        const R4 = 652;
        tl.to(P.spot, { attr: { y: R4 - 40 }, duration: 0.5, ease: 'power3.inOut' }, 0.2);
        P.pick = pipeline({ x: TEX.x + TEX.w, w: 3 * MW }, R4, '#7fd0ff', 'Pipeline-velger');
        gsap.set(P.pick.track, { attr: { width: 0 } }); gsap.set(P.pick.lbl, { opacity: 0 });
        // an idea: he straightens up
        d.slump(tl, 2, 0.3, 0.5);
        d.face(tl, 'o', 0.3);
        const t = place(P.pick, TEX.x + TEX.w, R4, 0.5, { tired: false });
        d.face(tl, 'smile', t);
        tl.call(() => startTyping(1.4), null, t);
        tl.set(P.pick.pct, { opacity: 0 }, t); // 6 % is too short for a label, and he stands there
        tl.add(fillTo(P.pick, 0.06, 0.8), t);
        P.th = d.think(tl, 'Løsningen: én pipeline til.', t + 0.4, 2.0); // gone before the dive
        tl.call(() => { if (!instant && !ctx.deck?.instant) dive(); }, null, t + 2.6);
      }

      // focus: the pipeline this step is about; the other rows step back
      const ROWN = {
        game: () => [P.game?.grp, P.game?.lbl, P.gameBlock?.zig, P.gameBlock?.rem],
        asset: () => [P.asset?.grp, P.asset?.lbl, P.assetBlock?.zig, P.assetBlock?.rem, P.subA, P.stamp],
        tex: () => [P.tex?.grp, P.tex?.lbl, P.subT],
      };
      const ACTIVE = { 1: 'game', 2: 'asset', 3: 'asset', 4: 'tex', 5: 'asset', 6: 'game' };
      if (ACTIVE[i]) ctx.dim(tl, () => Object.keys(ROWN).filter((k) => k !== ACTIVE[i]).flatMap((k) => ROWN[k]()), 0.3);
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    return { ...s, dispose() { loops.forEach((l) => l.kill()); loops2.forEach((l) => l.kill()); typer?.kill(); zoomer?.kill(); } };
  },
};
