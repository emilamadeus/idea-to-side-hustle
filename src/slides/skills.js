import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, attempt, FILL } from '../engine/props.js';
import { glow, lit, floor, burst, card3d } from '../engine/juice.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));

/*
  Tip: turn what you repeat into a skill. The real one from the 3D asset pipeline: Claude needs
  concept images in one exact style, so it wrote a skill for ChatGPT.
    0. Without a skill: the same long prompt every time (style, angles, size, file name, folder).
       Four requests come back in four different looks, saved under four random names.
    1. Claude writes the skill once: concept-image-skill, the recipe on one card.
    2. New session, one line: "concept-image-skill medieval castle furniture 50". Fifty different
       pieces (chairs, tables, chests, beds, shelves …), all in the same style, land in
       medieval/castle/furniture/.
    3. Nobody has to type it: ChatGPT reads the order in the shared file and runs the skill.
       (Sets up the Claude ↔ ChatGPT loop in Bak kulissene.)

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    attempt    x 560–960, y 120–154
    phone      x 80–520, y 262–782 (ChatGPT)
    step 0     four sheets x 620–1458, y 210–450; file names y 486
    step 1     skill card x 760–1320, y 196–606
    step 2     50 tiles x 624–1456, y 200–522; folder strip x 624–1456, y 560–640
    step 3     shared file x 700–1380, y 220–470
*/

// one sheet: a chair drawn in a given style
function chair(g, x, y, w, h, st) {
  D.el('rect', { x, y, width: w, height: h, rx: Math.min(10, w * 0.06), style: `fill: ${st.sheet}; stroke: ${st.edge || 'none'}`, 'stroke-width': 2 }, g);
  const cx = x + w / 2, cy = y + h * 0.56, s = Math.min(w, h) / 120;
  const ink = { style: `fill: ${st.fill}; stroke: ${st.ink}`, 'stroke-width': st.sw * s + 0.6, 'stroke-linejoin': 'round' };
  if (st.pixel) {
    const p = 8 * s;
    [[-2, -5], [-2, -4], [-2, -3], [-2, -2], [-2, -1], [-1, -1], [0, -1], [1, -1], [-2, 0], [1, 0], [-2, 1], [1, 1]]
      .forEach(([i, j]) => D.el('rect', { x: cx + i * p, y: cy + j * p, width: p, height: p, style: `fill: ${st.fill}` }, g));
    return;
  }
  D.el('rect', { x: cx - 26 * s, y: cy - 52 * s, width: 10 * s, height: 62 * s, rx: 2 * s, ...ink }, g); // back post
  D.el('rect', { x: cx - 26 * s, y: cy - 4 * s, width: 50 * s, height: 10 * s, rx: 2 * s, ...ink }, g);  // seat
  D.el('rect', { x: cx - 26 * s, y: cy + 6 * s, width: 7 * s, height: 30 * s, rx: 2 * s, ...ink }, g);  // legs
  D.el('rect', { x: cx + 17 * s, y: cy + 6 * s, width: 7 * s, height: 30 * s, rx: 2 * s, ...ink }, g);
  D.el('rect', { x: cx - 26 * s, y: cy - 46 * s, width: 30 * s, height: 8 * s, rx: 2 * s, ...ink }, g);  // back rail
}
// fifty different pieces in one style: the same palette and line on every sheet, a new piece each time
const PIECES = [
  // [x, y, w, h] rects in a 100×100 box, bottom at y 80
  [[18, 20, 10, 60], [18, 46, 50, 10], [18, 56, 7, 24], [61, 56, 7, 24], [18, 24, 34, 8]],         // chair
  [[12, 40, 76, 10], [18, 50, 8, 30], [74, 50, 8, 30]],                                            // table
  [[30, 46, 40, 9], [33, 55, 6, 25], [61, 55, 6, 25], [47, 55, 6, 25]],                            // stool
  [[8, 50, 84, 9], [12, 59, 7, 21], [81, 59, 7, 21], [8, 38, 84, 6]],                              // bench
  [[16, 40, 68, 40], [16, 34, 68, 10], [46, 46, 8, 10]],                                           // chest
  [[24, 12, 52, 68], [49, 16, 2, 60], [40, 42, 6, 8], [54, 42, 6, 8]],                             // cabinet
  [[8, 50, 84, 16], [8, 30, 10, 50], [82, 44, 10, 36], [20, 44, 22, 8]],                           // bed
  [[20, 12, 60, 68], [24, 30, 52, 4], [24, 48, 52, 4], [24, 64, 52, 4]],                           // shelf
  [[30, 24, 40, 56], [27, 34, 46, 5], [27, 66, 46, 5]],                                            // barrel
  [[46, 22, 8, 50], [34, 72, 32, 8], [40, 14, 20, 8], [47, 4, 6, 10]],                             // candle stand
];
function piece(g, x, y, w, h, k, st) {
  D.el('rect', { x, y, width: w, height: h, rx: 4, style: `fill: ${st.sheet}` }, g);
  const parts = PIECES[k % PIECES.length];
  const sc = Math.min(w, h) / 100 * (0.82 + ((k * 37) % 5) * 0.04); // a little variety in size
  const ox = x + w / 2 - 50 * sc, oy = y + h * 0.5 - 46 * sc;
  parts.forEach(([px, py, pw, ph]) => D.el('rect', { x: ox + px * sc, y: oy + py * sc, width: pw * sc, height: ph * sc, rx: 1.5, style: `fill: ${st.fill}; stroke: ${st.ink}`, 'stroke-width': 1.4 }, g));
}
// the house style the skill fixes
const HOUSE = { sheet: '#efe4d2', fill: '#c9935a', ink: '#3a2416', sw: 3 };
// what four free-hand requests came back as
const DRIFT = [
  { sheet: '#dfe9f2', fill: '#7fa7c9', ink: '#2c4a66', sw: 1.5 },
  { sheet: '#3a3a3a', fill: '#9a9a9a', ink: '#1a1a1a', sw: 2 },
  { sheet: '#f7e9a8', fill: '#e05a3a', ink: '#5a1a0a', sw: 0, pixel: true },
  { sheet: '#fff3e3', fill: 'none', ink: '#6b5a48', sw: 2.5, edge: '#cdbfae' },
];

export default {
  id: 'skills',
  title: 'Skills',
  steps: 4,
  notes: [
    'Uten skill: samme lange prompt hver gang. Fire bestillinger, fire stiler, fire tilfeldige filnavn.',
    'Claude skriver oppskriften én gang: stil, vinkler, format, filnavn, mappe.',
    'Nå er det én linje. Femti forskjellige møbler, samme stil, rett i riktig mappe.',
    'Og ingen trenger å skrive den: ChatGPT leser bestillingen i den delte fila. Mer om den sløyfa senere.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Arbeidsflyt</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Gjør det du gjentar<br>til en <em>skill</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 420 });
    const tip = ctx.$('.tip');
    let P = {};
    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };
    // a ring that spreads from a tick and fades
    const ping = (tl, x, y, at, c = '#1f9d63') => {
      const r = D.el('circle', { cx: x, cy: y, r: 10, style: `fill: none; stroke: ${c}`, 'stroke-width': 3.5, opacity: 0, 'data-bg': '' }, svg);
      tl.fromTo(r, { opacity: 1, attr: { r: 8 } }, { opacity: 0, attr: { r: 40 }, duration: 0.6, ease: 'power2.out', immediateRender: false }, at);
    };
    const mono = (size, fill) => `font: 700 ${size}px var(--font-mono); fill: ${fill}`;

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.att = attempt(svg, 560, 120);
        P.att.show(tl, 'UTEN SKILL', 0.3);
        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'ChatGPT', size: 17 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.chat.user(tl, 'Du er en verdensklasse konseptkunstner. Tenk steg for steg. Konseptark av en middelaldersk stol. Tegnet stil, varm palett, tre vinkler, 2048 px. Kall den stol_01 og legg den i medieval/castle/furniture. VIKTIG!!!', 0.8);
        const t = P.chat.think(tl, 1.6, 1.0);
        P.chat.reply(tl, 'Her er konseptarket.', t);
        // four requests, four looks, four names
        P.sheets = D.g(svg);
        const names = ['IMG_2231.png', 'stol (2).png', 'download.png', 'konsept_ny.png'];
        DRIFT.forEach((st, k) => {
          const x = 620 + k * 216;
          const g = D.g(P.sheets, { 'data-unit': '' });
          floor(D.g(g, { 'data-bg': '' }), x + 95, 462, 90);
          D.el('rect', { x: x + 3, y: 218, width: 190, height: 240, rx: 10, style: 'fill: #000; opacity: .4', 'data-bg': '' }, g);
          chair(g, x, 210, 190, 240, st);
          D.el('rect', { x: x + 6, y: 214, width: 178, height: 60, rx: 8, style: 'fill: #fff; opacity: .08', 'data-bg': '' }, g);
          D.text(g, x + 95, 486, names[k], 'fn', { 'text-anchor': 'middle', style: mono(15, 'var(--muted)') });
          // each sheet is tossed onto the table: it spins in from above and settles with a bounce
          const o = `${x + 95} 330`;
          tl.fromTo(g, { opacity: 0, y: -70, rotation: [-9, 7, -5, 8][k], svgOrigin: o }, { opacity: 1, y: 0, rotation: 0, svgOrigin: o, duration: 0.7, ease: 'back.out(1.8)' }, t + 0.3 + k * 0.45);
        });
      }

      if (i === 1) {
        // Claude writes the recipe once
        tl.to(P.sheets, { opacity: 0, duration: 0.4 }, 0);
        const c = card3d(svg, 760, 196, 560, 410, { color: '#ff5a1f', rx: 16, depth: 12, glow: 0.35, stroke: 2.5 });
        floor(D.g(c, { 'data-bg': '' }), 1040, 630, 280);
        c.insertBefore(c.lastChild, c.firstChild);
        D.text(c, 790, 240, 'concept-image-skill', 'sk', { style: 'font: 800 28px var(--font-mono); fill: var(--accent)' });
        D.text(c, 790, 270, 'SKREVET AV CLAUDE', 'sb', { style: 'font: 700 13px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
        D.p(c, 'M790 290 H1290', '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2 });
        const rows = [
          ['Stil', 'tegnet, varm palett, lys bakgrunn'],
          ['Vinkler', 'front, side, tre kvart'],
          ['Format', '2048 px, PNG'],
          ['Filnavn', '<underkategori>_<nr>.png'],
          ['Mappe', '<era>/<kategori>/<underkategori>/'],
          ['Inn', '<era> <kategori> <underkategori> <antall>'],
        ];
        rows.forEach(([k, v], j) => {
          const y = 334 + j * 46;
          const r = D.g(c);
          D.text(r, 790, y, k, 'rk', { style: mono(15, 'var(--muted)') });
          D.text(r, 900, y, v, 'rv', { style: 'font: 600 19px var(--font-display); fill: var(--fg)' });
          tl.fromTo(r, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.4, ease: 'back.out(2)' }, 1.0 + j * 0.22);
        });
        // the recipe card lands: up from below with weight, a little overshoot, settled
        tl.fromTo(c, { opacity: 0, y: 60, scale: 0.94, svgOrigin: '1040 606' }, { opacity: 1, y: 0, scale: 1, svgOrigin: '1040 606', duration: 0.8, ease: 'back.out(1.7)' }, 0.5);
        P.card = c;
        // focus: this step is Claude's recipe; the ChatGPT chat from before steps back
        ctx.focus(tl, [c, P.att.g], 0.4);
      }

      if (i === 2) {
        // a new session: one line
        P.att.show(tl, 'MED SKILL · NY SESSION', 0);
        P.chat.clear(tl, 0);
        tl.to(P.card, { opacity: 0, duration: 0.4 }, 0);
        P.chat.user(tl, 'concept-image-skill medieval castle furniture 50', 0.6);
        const t = P.chat.think(tl, 1.2, 1.0);
        P.chat.reply(tl, '50 konseptark lagret i medieval/castle/furniture/.', t);
        // fifty sheets, one style
        P.grid = D.g(svg, { 'data-unit': '' });
        const tiles = [];
        for (let r = 0; r < 5; r++) for (let q = 0; q < 10; q++) {
          const g = D.g(P.grid);
          piece(g, 624 + q * 84, 200 + r * 66, 76, 58, r * 10 + q * 3 + r, HOUSE);
          tiles.push(g);
        }
        // fifty sheets in a wave from the top left: each pops in and settles
        tiles.forEach((g, n) => {
          const r = Math.floor(n / 10), q = n % 10, o = `${624 + q * 84 + 38} ${200 + r * 66 + 29}`;
          tl.fromTo(g, { opacity: 0, scale: 0.3, svgOrigin: o }, { opacity: 1, scale: 1, svgOrigin: o, duration: 0.5, ease: 'back.out(2.6)' }, t + 0.3 + (q + r) * 0.07);
        });
        boom(tl, svg, 1040, 360, t + 1.4, { n: 30, spread: 380, coins: 0 });
        tl.call(() => D.milestone(1), null, t + 1.4);
        const f = D.g(svg, { 'data-unit': '' });
        D.el('rect', { x: 626, y: 568, width: 828, height: 80, rx: 12, style: 'fill: #050302', 'data-bg': '' }, f);
        D.el('rect', { x: 624, y: 560, width: 832, height: 80, rx: 12, style: `fill: ${lit(svg, '#1d140e', { hi: 0.1, lo: 0.3 })}; stroke: #b98a5e`, 'stroke-width': 2 }, f);
        D.text(f, 648, 592, 'medieval/castle/furniture/', 'fp', { style: mono(18, 'var(--accent)') });
        D.text(f, 648, 622, 'furniture_01.png   furniture_02.png   …   furniture_50.png', 'ff', { style: mono(16, 'var(--fg)') });
        tl.fromTo(f, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.55, ease: 'back.out(2)' }, t + 1.9);
        P.folder = f;
      }

      if (i === 3) {
        // nobody types it: ChatGPT reads the order in the shared file
        tl.to([P.grid, P.folder], { opacity: 0, duration: 0.4 }, 0);
        const q = D.g(svg, { 'data-unit': '' });
        floor(D.g(q, { 'data-bg': '' }), 1040, 490, 330);
        D.el('rect', { x: 704, y: 230, width: 672, height: 250, rx: 14, style: 'fill: #000; opacity: .35', 'data-bg': '' }, q);
        D.el('rect', { x: 700, y: 220, width: 680, height: 250, rx: 14, style: `fill: ${lit(svg, '#fff3e3', { hi: 0.4, lo: 0.1 })}` }, q);
        D.text(q, 726, 256, 'asset-queue.md', 'qf', { style: mono(16, '#7a5a3a') });
        D.text(q, 726, 300, 'Bestilt av Claude:', 'qh', { style: 'font: 700 18px var(--font-display); fill: #1a120c' });
        const lines = ['medieval castle furniture 50', 'medieval castle kitchen 30', 'medieval village tools 40'];
        const marks = lines.map((l, k) => {
          const y = 346 + k * 40;
          // the box ticks in place: [ ] becomes [x]
          const m = D.text(q, 726, y, k === 0 ? '[x]' : '[ ]', 'qb', { style: mono(18, k === 0 ? '#1f9d63' : '#7a5a3a') });
          D.text(q, 776, y, `concept-image-skill ${l}`, 'ql', { style: 'font: 700 18px var(--font-mono); fill: #1a120c' });
          return m;
        });
        tl.fromTo(q, { opacity: 0, y: 40, rotation: 2, svgOrigin: '1040 470' }, { opacity: 1, y: 0, rotation: 0, svgOrigin: '1040 470', duration: 0.75, ease: 'back.out(1.8)' }, 0.5);
        // no prompt from anyone: ChatGPT checks the file on its own
        let t = P.chat.think(tl, 1.2, 1.4, { label: 'Leser asset-queue.md' });
        P.chat.reply(tl, 'medieval castle kitchen 30: ferdig.', t);
        tl.call(() => { marks[1].textContent = '[x]'; marks[1].setAttribute('style', mono(18, '#1f9d63')); }, null, t + 0.1);
        tl.fromTo(marks[1], { scale: 1.8, svgOrigin: '744 380' }, { scale: 1, svgOrigin: '744 380', duration: 0.5, ease: 'elastic.out(1, 0.4)', immediateRender: false }, t + 0.1);
        ping(tl, 744, 380, t + 0.1);
        t = P.chat.think(tl, t + 0.8, 1.2, { label: 'Leser asset-queue.md' });
        P.chat.reply(tl, 'medieval village tools 40: ferdig.', t);
        tl.call(() => { marks[2].textContent = '[x]'; marks[2].setAttribute('style', mono(18, '#1f9d63')); }, null, t + 0.1);
        tl.fromTo(marks[2], { scale: 1.8, svgOrigin: '744 420' }, { scale: 1, svgOrigin: '744 420', duration: 0.5, ease: 'elastic.out(1, 0.4)', immediateRender: false }, t + 0.1);
        ping(tl, 744, 420, t + 0.1);
        boom(tl, svg, 1040, 345, t + 0.3, { n: 22, spread: 280, coins: 2, ring: '#8fe3a2' });
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
