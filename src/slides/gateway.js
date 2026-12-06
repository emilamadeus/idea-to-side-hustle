import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, paperCard, FILL } from '../engine/props.js';
import { glow, lit, floor, burst, slam } from '../engine/juice.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));
const land = (tl, node, x, y, at, o = {}) => { const h = slam(tl, node, x, y, at, o); if (o.burst !== false) hush(node.parentNode.lastElementChild); return h; };

/*
  Tip: let the AI follow what another team ships. A station with a split-flap departure board:
  every status is a row of flap tiles that cascade through letters when it changes.
    0. Board of backend features, all BLOKKERT AV GATEWAY. You ask Claude to keep watch.
    1. Build 410 arrives: privacy mode and snapshots unload; two rows flip to KAN BYGGES.
    2. Build 411 arrives with nothing for cameras and rolls straight through. Nothing flips.
    3. Build 412: recordings unload; motion still blocked.
  Meanwhile your pile of unread changelogs grows: real documents, each its build and a pink ULEST.
    4. The design asks for exclusion zones. Asked first, the AI reads the gateway source:
       there are none, only a privacy mask. Nobody builds against something that doesn't exist.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    chat       x 80–520, y 262–560
    changelogs x 110–470, y 580–770 (the pile grows downward)
    board      x 600–1480, y 150–400
    track      x 560–1480, y 440–690 (clipped to this band); step 4: design card x 620–1060, the gateway's code
               x 1100–1480, y 450–552, stamp under it (centre 1290, 630)
*/

const FEATS = ['Privacy mode i appen', 'Snapshots i appen', 'Opptak i appen', 'Bevegelsesvarsler'];
const BUILDS = {
  1: { n: 410, cargo: [0, 1], reply: '410: privacy mode og snapshots er klare. Kan bygges nå.' },
  2: { n: 411, cargo: [], reply: '411: ingenting for kamera. Hopp over den.' },
  3: { n: 412, cargo: [2], reply: '412: opptak er klart. Bevegelse mangler fortsatt.' },
};
const RAIL = 650;

export default {
  id: 'gateway',
  title: 'Følg gateway-teamet',
  steps: 5,
  notes: [
    'Gateway-teamet leverer nye builds hele tiden. Hva kan vi bygge i backend nå?',
    'Build 410: to ting låst opp.',
    '411: ingenting for kamera. Den sier hopp over.',
    '412: opptak. Bevegelse er fortsatt blokkert. Og changelogene? Uleste.',
    'Designet ville ha eksklusjonssoner. AI-en sjekket gateway-koden først: finnes ikke, bare privacy mask.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Gateway</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*2.8)">La agenten følge<br><em>andre team</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 400 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };
    let TILE = null;   // the flap tiles' lit gradient, made once per drawing
    const tileFill = () => {
      if (TILE && svg.contains(TILE.el)) return TILE.url;
      const lg = D.el('linearGradient', { id: `gw-tile-${Math.random().toString(36).slice(2, 7)}`, x1: 0, y1: 0, x2: 0, y2: 1 }, D.el('defs', {}, svg));
      [[0, '#3a2a1e'], [0.48, '#241a13'], [0.52, '#140e09'], [1, '#22180f']].forEach(([o, c]) => D.el('stop', { offset: o, 'stop-color': c }, lg));
      TILE = { el: lg, url: `url(#${lg.id})` };
      return TILE.url;
    };

    // split-flap tiles: one per character; a change cascades through random letters, tile by tile
    const GLYPHS = 'ABCDEFGHIJKLMNOPRSTUVWXYZÆØÅ0123456789';
    function flaps(parent, x, y, n, str, color) {
      const g = D.g(parent);
      const tiles = [];
      for (let k = 0; k < n; k++) {
        const tx = x + k * 17;
        D.el('rect', { x: tx, y: y - 23, width: 15, height: 30, rx: 2, style: `fill: ${tileFill()}`, 'data-bg': '' }, g);
        D.p(g, `M${tx} ${y - 8} h15`, '', { style: 'fill: none; stroke: #0e0a07', 'stroke-width': 2, 'data-bg': '' });
        tiles.push(D.text(g, tx + 7.5, y, ' ', 'fl', { 'text-anchor': 'middle', style: `font: 700 18px var(--font-mono); fill: ${color}` }));
      }
      const put = (txt, c) => tiles.forEach((t, k) => { t.textContent = txt[k] || ' '; if (c) t.setAttribute('style', `font: 700 18px var(--font-mono); fill: ${c}`); });
      put(str.padEnd(n));
      return {
        g,
        set(tl, txt, at, c) {
          const goal = txt.padEnd(n);
          tiles.forEach((t, k) => {
            const t0 = at + k * 0.035;
            for (let j = 0; j < 4; j++) {
              tl.call(() => { t.textContent = goal[k] === ' ' && j === 3 ? ' ' : GLYPHS[(k * 7 + j * 11 + Math.floor(t0 * 13)) % GLYPHS.length]; }, null, t0 + j * 0.06);
            }
            tl.call(() => { t.textContent = goal[k]; if (c) t.setAttribute('style', `font: 700 18px var(--font-mono); fill: ${c}`); }, null, t0 + 0.26);
            // the last flap falls with weight: squashed, then springs to full height
            tl.fromTo(t, { scaleY: 0.1, svgOrigin: `${x + k * 17 + 7.5} ${y - 8}` }, { scaleY: 1, svgOrigin: `${x + k * 17 + 7.5} ${y - 8}`, duration: 0.35, ease: 'back.out(3)', immediateRender: false }, t0 + 0.26);
          });
        },
      };
    }
    function board(g) {
      const b = D.g(g, { 'data-unit': '' });
      D.el('rect', { x: 602, y: 162, width: 876, height: 250, rx: 10, style: 'fill: #050302', 'data-bg': '' }, b);
      D.el('rect', { x: 600, y: 150, width: 880, height: 250, rx: 10, style: `fill: ${lit(svg, '#16100b', { hi: 0.08, lo: 0.3 })}; stroke: #b98a5e`, 'stroke-width': 2.5, 'data-bg': '' }, b);
      D.el('rect', { x: 606, y: 154, width: 868, height: 30, rx: 8, style: 'fill: #fff; opacity: .04', 'data-bg': '' }, b);
      D.text(b, 624, 186, 'BACKEND · KAMERA', 'bh', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      D.text(b, 1328, 186, 'SISTE BUILD', 'lb', { 'text-anchor': 'end', style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      P.last = flaps(b, 1344, 190, 3, '---', '#ffd23f');
      return FEATS.map((f, k) => {
        const y = 240 + k * 42;
        D.text(b, 624, y, f, 'bf', { style: 'font: 700 22px var(--font-mono); fill: var(--fg)' });
        const flap = flaps(b, 1132, y, 19, 'BLOKKERT AV GATEWAY', '#ff6f9c');
        return { flap, y };
      });
    }
    const flip = (tl, row, at) => {
      row.flap.set(tl, 'KAN BYGGES', at, '#8fe3a2');
      const hl = D.el('rect', { x: 612, y: row.y - 28, width: 856, height: 38, rx: 8, style: 'fill: #8fe3a2', opacity: 0, 'data-bg': '' }, svg);
      tl.fromTo(hl, { opacity: 0.35 }, { opacity: 0, duration: 0.9, ease: 'power2.out', immediateRender: false }, at + 0.35);
      boom(tl, svg, 1300, row.y - 10, at + 0.4, { n: 14, spread: 160, coins: 1, ring: '#8fe3a2' });
    };
    function train(g, n, cargo) {
      const t = D.g(g);
      D.el('rect', { x: 0, y: RAIL - 96, width: 170, height: 82, rx: 10, style: `fill: ${lit(svg, '#c4562a', { hi: 0.4, lo: 0.35 })}; stroke: #1a120c`, 'stroke-width': 2.6 }, t);
      D.el('rect', { x: 10, y: RAIL - 90, width: 150, height: 14, rx: 6, style: 'fill: #fff; opacity: .2' }, t);
      D.el('rect', { x: 110, y: RAIL - 130, width: 50, height: 40, rx: 4, style: `fill: ${lit(svg, '#9a4a22', { hi: 0.35, lo: 0.3 })}; stroke: #1a120c`, 'stroke-width': 2.6 }, t);
      D.text(t, 60, RAIL - 46, String(n), 'tn', { 'text-anchor': 'middle', style: 'font: 800 34px var(--font-display); fill: #fff3e3' });
      const crates = [];
      [0, 1].forEach((w) => {
        const wx = 190 + w * 190;
        D.el('rect', { x: wx, y: RAIL - 54, width: 170, height: 40, rx: 4, style: `fill: ${lit(svg, '#4b4f57', { hi: 0.3, lo: 0.3 })}; stroke: #1a120c`, 'stroke-width': 2.6 }, t);
        const c = cargo[w];
        if (c !== undefined) {
          const cr = D.g(t, { 'data-unit': '' });
          D.el('rect', { x: wx + 10, y: RAIL - 106, width: 150, height: 52, rx: 4, style: `fill: ${lit(svg, '#ffd23f', { hi: 0.45, lo: 0.25 })}; stroke: #1a120c`, 'stroke-width': 2.6 }, cr);
          D.text(cr, wx + 85, RAIL - 74, FEATS[c].split(' ')[0], 'cr', { 'text-anchor': 'middle', style: 'font: 700 17px var(--font-mono); fill: #1a120c' });
          crates.push({ cr, feat: c });
        }
      });
      for (let k = 0; k < 6; k++) {
        D.el('circle', { cx: 30 + k * 76, cy: RAIL - 8, r: 14, ...FILL('#1a120c') }, t);
        D.el('circle', { cx: 30 + k * 76, cy: RAIL - 8, r: 5, style: 'fill: #8b8f96' }, t);
      }
      return { t, crates };
    }
    // a changelog as a real document: its build in the header, a few lines, and nobody read it
    function changelog(g, k, n) {
      const c = D.g(g, { 'data-bg': '' });
      const x = 130 + (k % 2) * 24, y = 640 + k * 34, r = (k % 3) - 1.5; // newer on top, lower: every build number stays readable
      const doc = D.g(c, { transform: `rotate(${r} ${x + 150} ${y - 30})` });
      D.el('rect', { x, y: y - 60, width: 300, height: 60, rx: 3, style: 'fill: #fff3e3; stroke: #1a120c', 'stroke-width': 2 }, doc);
      D.text(doc, x + 14, y - 41, `BUILD ${n} · CHANGELOG`, 'cl', { style: 'font: 700 12px var(--font-mono); letter-spacing: .06em; fill: #1a120c' });
      D.p(doc, `M${x + 14} ${y - 27} h120 M${x + 14} ${y - 15} h160`, '', { style: 'fill: none; stroke: #b9a88f', 'stroke-width': 3 });
      const st = D.g(doc, { transform: `rotate(-8 ${x + 248} ${y - 22})` });
      D.el('rect', { x: x + 212, y: y - 34, width: 72, height: 22, rx: 3, style: 'fill: none; stroke: #e0436f', 'stroke-width': 2.5 }, st);
      D.text(st, x + 248, y - 18, 'ULEST', 'cu', { 'text-anchor': 'middle', style: 'font: 800 13px var(--font-mono); letter-spacing: .12em; fill: #e0436f' });
      return c;
    }

    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.rows = board(svg);
        tl.fromTo(svg.lastChild, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.3);
        // the track, clipped to its band
        const cp = D.el('clipPath', { id: 'gw-clip' }, svg);
        D.el('rect', { x: 560, y: 430, width: 920, height: 270 }, cp);
        const rails = D.g(svg, { 'data-bg': '' });
        D.p(rails, `M560 ${RAIL} H1480 M560 ${RAIL + 10} H1480`, '', { style: 'fill: none; stroke: #8b8f96', 'stroke-width': 4 });
        for (let x = 570; x < 1480; x += 40) D.p(rails, `M${x} ${RAIL + 4} v18`, '', { style: 'fill: none; stroke: #4a3c30', 'stroke-width': 6 });
        P.tracks = D.g(svg, { 'clip-path': 'url(#gw-clip)' });
        tl.fromTo(rails, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.4);
        P.chat = chatPhone(svg, 80, 262, 440, 300, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.5);
        P.chat.user(tl, 'Følg med på gateway-buildene. Si fra hva vi kan bygge.', 0.9);
        const t = P.chat.think(tl, 1.6, 1.0);
        P.chat.reply(tl, 'Ok.', t);
        P.logs = D.g(svg);
        P.nlogs = 0;
      }

      if (BUILDS[i]) {
        const b = BUILDS[i];
        const tr = train(P.tracks, b.n, b.cargo);
        const empty = !b.cargo.length;
        gsap.set(tr.t, { x: 1500 });
        tl.to(tr.t, { x: 720, duration: 1.2, ease: empty ? 'none' : 'power3.out' }, 0);
        if (!empty) {
          tl.to(tr.t, { y: -3, duration: 0.1, ease: 'power2.out' }, 1.1);
          tl.to(tr.t, { y: 0, duration: 0.5, ease: 'bounce.out' }, 1.2);
        }
        P.last.set(tl, String(b.n), 0.6, '#ffd23f');
        // a changelog lands on your pile every time
        const c = changelog(P.logs, P.nlogs++, b.n);
        tl.fromTo(c, { opacity: 0, y: -90, rotation: -10, transformOrigin: '50% 50%' }, { opacity: 1, y: 0, rotation: 0, duration: 0.7, ease: 'bounce.out' }, 0.4);
        let t = 1.2;
        if (empty) {
          tl.to(tr.t, { x: -700, duration: 1.4, ease: 'none' }, 1.2);
          tl.set(tr.t, { opacity: 0 }, 2.6);
          t = 1.6;
        } else {
          tr.crates.forEach((c2, k) => {
            const row = P.rows[c2.feat];
            // the crate leaves the (clipped) train as a twin that can fly up to the board
            const cx = 720 + 190 + k * 190 + 85, cy = RAIL - 80;
            const tw = c2.cr.cloneNode(true);
            tw.setAttribute('data-bg', '');
            svg.appendChild(tw);
            gsap.set(tw, { x: 720, opacity: 0 });
            tl.set(c2.cr, { opacity: 0 }, 1.4 + k * 0.3);
            tl.set(tw, { opacity: 1 }, 1.4 + k * 0.3);
            tl.to(tw, { x: 720 + 1290 - cx, y: row.y - 10 - cy, scale: 0.3, transformOrigin: '50% 50%', duration: 0.6, ease: 'power2.in' }, 1.4 + k * 0.3);
            tl.to(tw, { opacity: 0, duration: 0.15 }, 1.95 + k * 0.3);
            flip(tl, row, 2.0 + k * 0.3);
          });
          tl.to(tr.t, { x: -700, duration: 1.4, ease: 'power2.in' }, 2.6);
          tl.set(tr.t, { opacity: 0 }, 4.0);
          t = 2.4;
        }
        P.chat.reply(tl, b.reply, t);
        // focus: the arriving build, the board and the answer; the changelog pile joins on the last one
        ctx.focus(tl, [P.rows[0].flap.g.parentNode, P.tracks, P.chat.root, svg.lastChild, i === 3 ? P.logs : null], 0);
      }
      if (i === 4) {
        // the design asks for something the gateway doesn't have; checked before anyone builds it
        const card = paperCard(svg, 620, 450, 440, 'DESIGN · KAMERA', ['Privacy mode', 'Opptak', 'Eksklusjonssoner'], { size: 22, lineGap: 14 });
        tl.fromTo(card, { opacity: 0, y: 60, rotation: -4, transformOrigin: '50% 0%' }, { opacity: 1, y: 0, rotation: 0, duration: 0.75, ease: 'back.out(1.8)' }, 0.2);
        P.chat.user(tl, 'Designet vil ha eksklusjonssoner. Kan vi bygge det?', 0.8);
        const t = P.chat.think(tl, 1.5, 1.5);
        P.chat.reply(tl, 'Nei. Gateway-koden har bare privacy mask, ingen soner.', t);
        const strike = D.p(svg, 'M634 584 L864 580', 'pencil', { 'data-bg': '' });
        tl.add(D.drawOn(strike, { duration: 0.4 }), t + 0.6);
        // what the agent read: the gateway's own code, open beside the design
        const code = D.g(svg, { 'data-unit': '' });
        D.el('rect', { x: 1100, y: 450, width: 380, height: 102, rx: 8, style: 'fill: #12100d; stroke: var(--deco)', 'stroke-width': 2 }, code);
        D.text(code, 1118, 474, 'gateway/src/privacy.ts', 'gf', { style: 'font: 700 13px var(--font-mono); fill: var(--muted)' });
        D.text(code, 1118, 506, 'privacyMask: Rect[]', 'g1', { style: 'font: 700 18px var(--font-mono); fill: #8fe3a2' });
        D.text(code, 1118, 538, '// soner: ingen', 'g2', { style: 'font: 700 18px var(--font-mono); fill: #ff6f9c' });
        tl.fromTo(code, { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.6, ease: 'back.out(1.8)' }, t - 0.2);
        const st = D.stamp(D.g(svg, { 'data-unit': '' }), 1290, 630, 'FINNES IKKE', { size: 34, rotate: -5 });
        land(tl, st.parentNode, 1290, 630, t + 1.0, { from: 2.6, shake: svg, burst: { n: 12, spread: 150, coins: 0, ring: '#ff6f9c', colors: ['#ff6f9c', '#fff3e3', '#c9ad92'] }, milestone: 0.8 });
        ctx.focus(tl, [card, strike, st.parentNode, code, P.chat.root], 0.2);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
