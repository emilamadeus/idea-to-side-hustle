import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { onRelay, relaySend, relayState, relayControl } from '../engine/relay.js';
import { startCue } from '../engine/startcue.js';

/*
  Merge Conflict, the break's third game (not in the talk's order; the pause opens it with M or its
  button). A rock-paper-scissors tournament with three developer moves:
    Implement beats Refactor   (nothing to refactor until it is built: the arrows spin out)
    Test beats Implement       (the test finds the bug: the code block turns red, BUG)
    Refactor beats Test        (the refactor breaks the tests: the check turns into a cross)
    0. The lobby: every phone with the game open joins by itself.
    1. Start: the deck pairs everyone (one sits out a round when the count is odd), every phone picks
       in secret within 8 s (6 s after a draw; no pick: a random one; when every move is in, the
       reveal starts at once), then all matches reveal at once. A draw is
       played again at once. Winners go on; the last two play the final, best of three. Players who
       are out watch the TV.

  Who decides what: the deck pairs, times and decides (so a deck reload ends it cleanly); the relay
  opens it on the phones and passes messages through.
    deck → mc-open · mc-round { r, of, final, left, m: [[mid, aId, bId, aName, bName, sa, sb]…], bye }
           mc-result { r, final, res: [[mid, pa, pb, w (0 a, 1 b, -1 draw), sa, sb, done]…] }
           mc-end { winner, name, ranks: [[id, round out (0 = winner)]…], of }
    deck ← mjoin { id } · mpick { id, k }

  Layout zones (svg units):
    tip       x 80–540, y 110–240
    rules     x 80–540, y 258–458 (a triangle: each move points at the one it beats; the phones' shape)
    status    x 80–540: label y 494, clock y 574, ladder y 612–646, last winner y 700–728 (lobby)
    start cue over the field, x 820–1280, y 572–740 (lobby only)
    matches   x 600–1500, y 125–760 (a grid of match cards; the final is one big card)
*/

const PICK = 8000, REPICK = 6000, REVEAL = 2800, MAXCARDS = 16; // ms: first pick, a replay after a draw, the reveal
const MX = 600, MY = 125, MW = 900, MH = 635;
const KINDS = ['impl', 'test', 'refac'];
const NAME = { impl: 'Implement', test: 'Test', refac: 'Refactor' };
const COLOR = { impl: '#ffd23f', test: '#8fe3a2', refac: '#c9a6ff' };
const BEATS = { impl: 'refac', test: 'impl', refac: 'test' };
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const colorOf = (n) => DOT[((n || 1) - 1 + DOT.length * 100) % DOT.length];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let memo = null; // the last tournament's winner, for a reopened lobby

// the three moves as drawn icons: a code block, a check, two turning arrows
function icon(parent, cx, cy, r, k) {
  const g = D.g(parent, { 'data-unit': '' });
  D.el('circle', { cx, cy, r, style: `fill: ${COLOR[k]}; stroke: #1a120c`, 'stroke-width': Math.max(2.5, r * 0.09) }, g);
  const s = r / 24, ink = 'fill: none; stroke: #1a120c; stroke-linecap: round; stroke-linejoin: round';
  if (k === 'impl') {
    D.p(g, `M${cx - 6 * s} ${cy - 9 * s} L${cx - 14 * s} ${cy} L${cx - 6 * s} ${cy + 9 * s} M${cx + 6 * s} ${cy - 9 * s} L${cx + 14 * s} ${cy} L${cx + 6 * s} ${cy + 9 * s} M${cx + 3 * s} ${cy - 12 * s} L${cx - 3 * s} ${cy + 12 * s}`, '', { style: ink, 'stroke-width': 3.4 * s, class: 'glyph' });
  } else if (k === 'test') {
    D.p(g, `M${cx - 11 * s} ${cy + 1 * s} L${cx - 3 * s} ${cy + 9 * s} L${cx + 12 * s} ${cy - 9 * s}`, '', { style: ink, 'stroke-width': 4.4 * s, class: 'glyph' });
  } else {
    D.p(g, `M${cx + 11 * s} ${cy - 4 * s} A ${12 * s} ${12 * s} 0 0 0 ${cx - 11 * s} ${cy - 2 * s} M${cx - 11 * s} ${cy + 4 * s} A ${12 * s} ${12 * s} 0 0 0 ${cx + 11 * s} ${cy + 2 * s}`, '', { style: ink, 'stroke-width': 3.6 * s, class: 'glyph' });
    D.p(g, `M${cx + 11 * s} ${cy - 11 * s} L${cx + 11 * s} ${cy - 3 * s} L${cx + 3 * s} ${cy - 3 * s} M${cx - 11 * s} ${cy + 11 * s} L${cx - 11 * s} ${cy + 3 * s} L${cx - 3 * s} ${cy + 3 * s}`, '', { style: ink, 'stroke-width': 3.6 * s });
  }
  return g;
}

export default {
  id: 'merge',
  title: 'Merge Conflict',
  steps: 2,
  notes: [
    'Merge Conflict. Implement slår Refactor, Test slår Implement, Refactor slår Test. Telefonene blir med av seg selv.',
    'Klikk for start. Åtte sekunder per valg, eller til alle har valgt, alle kamper samtidig. Finalen er best av tre.',
  ],

  create(ctx) {
    const { el } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Pausespill</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Merge <em>Conflict</em></h2>`;
    const svg = D.stage(el);
    let G = null, P = {}, timers = [];
    const later = (ms, fn) => { const t = gsap.delayedCall(ms / 1000, fn); timers.push(t); return t; };
    const stopTimers = () => { timers.forEach((t) => t.kill()); timers = []; };
    const live = () => G?.live;
    const send = (m) => { if (live()) relaySend(m, relayControl); };

    // ---------- the left column ----------
    const label = (y, s, fill = 'var(--muted)') => D.text(svg, 80, y, s, 'tl', { style: `font: 700 16px var(--font-mono); letter-spacing: .16em; fill: ${fill}` });
    function side() {
      rules();
      P.lab = label(494, 'PÅ BANEN · 0');
      P.clock = D.text(svg, 80, 574, '', 'ck', { style: 'font: 700 72px var(--font-mono); letter-spacing: -.04em; fill: var(--accent-2)' });
      P.ladder = D.g(svg);
      P.lastLab = label(700, '');
      P.last = D.text(svg, 80, 728, '', 'sp', { style: 'font: 700 22px var(--font-display); fill: var(--fg)' });
    }
    // the rules as a triangle (as on the phones): each move points at the one it beats
    function rules() {
      const g = D.g(svg, { 'data-unit': '' });
      // the phones' shape (168 × 130 there), at 150 × 116; C is the middle the arrows bow away from
      const P0 = { impl: [205, 296], refac: [280, 412], test: [130, 412] }, C = [205, 373], R = 19;
      const arrow = (a, b) => {
        const [x1, y1] = P0[a], [x2, y2] = P0[b], dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
        const sx = x1 + ux * (R + 8), sy = y1 + uy * (R + 8), ex = x2 - ux * (R + 11), ey = y2 - uy * (R + 11);
        let ox = (sx + ex) / 2 - C[0], oy = (sy + ey) / 2 - C[1]; const ol = Math.hypot(ox, oy) || 1; ox /= ol; oy /= ol;
        const mx = (sx + ex) / 2 + ox * 14, my = (sy + ey) / 2 + oy * 14, ang = Math.atan2(ey - my, ex - mx), h = 8;
        const ink = { style: 'fill: none; stroke: #d1b493; stroke-linecap: round; stroke-linejoin: round', 'stroke-width': 2.5, 'data-bg': '' };
        D.p(g, `M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}`, '', ink);
        D.p(g, `M${ex - h * Math.cos(ang - 0.5)} ${ey - h * Math.sin(ang - 0.5)} L${ex} ${ey} L${ex - h * Math.cos(ang + 0.5)} ${ey - h * Math.sin(ang + 0.5)}`, '', ink);
        D.text(g, (mx + (sx + ex) / 2) / 2 + ox * 20, (my + (sy + ey) / 2) / 2 + oy * 20 + 5, 'SLÅR', 'sl', { 'text-anchor': 'middle', style: 'font: 700 12px var(--font-mono); letter-spacing: .12em; fill: var(--muted)' });
      };
      arrow('impl', 'refac'); arrow('refac', 'test'); arrow('test', 'impl');
      KINDS.forEach((k) => {
        const [x, y] = P0[k];
        icon(g, x, y, R, k);
        D.text(g, x, k === 'impl' ? y - R - 10 : y + R + 24, NAME[k], 'rn', { 'text-anchor': 'middle', style: 'font: 800 18px var(--font-display); fill: var(--fg)' });
      });
    }
    function ladder() {
      P.ladder.innerHTML = '';
      G.counts.forEach((n, i) => {
        const x = 80 + i * 64, on = i === G.r, done = i < G.r;
        const g = D.g(P.ladder, { 'data-unit': '' });
        D.el('rect', { x, y: 612, width: 52, height: 34, rx: 8, style: `fill: ${on ? 'var(--accent)' : '#1d1510'}; stroke: ${on ? '#1a120c' : 'var(--deco)'}`, 'stroke-width': 2, opacity: done ? 0.45 : 1 }, g);
        D.text(g, x + 26, 635, String(n), 'lad', { 'text-anchor': 'middle', style: `font: 700 17px var(--font-mono); fill: ${on ? '#1a120c' : 'var(--fg)'}` });
      });
    }
    let clockT = null;
    function countdown(ms) {
      clockT?.kill();
      const o = { s: ms / 1000 };
      P.clock.textContent = String(Math.ceil(o.s));
      clockT = gsap.to(o, { s: 0, duration: ms / 1000, ease: 'none', onUpdate: () => { P.clock.textContent = String(Math.ceil(o.s)); } });
      timers.push(clockT);
    }

    // ---------- players ----------
    const personFor = (id) => (relayState.people || []).find((q) => q.id === id);
    const add = (id, { bot = false, name } = {}) => {
      if (G.players.has(id)) return;
      const q = personFor(id);
      const p = { id, bot, name: name || q?.name || `Gjest ${G.players.size + 1}`, color: bot ? DOT[(G.players.size + 3) % DOT.length] : colorOf(q?.n || G.players.size + 1), out: -1 };
      G.players.set(id, p);
      if (G.phase === 'lobby') lobby();
    };
    const offRelay = onRelay((m) => {
      if (!G) return;
      if (m.type === 'mjoin' && G.phase === 'lobby') add(m.id);
      if (m.type === 'mpick' && G.phase === 'pick') {
        const mt = G.play.find((x) => x.a.id === m.id || x.b.id === m.id);
        if (!mt) return;
        if (mt.a.id === m.id) mt.pa = m.k; else mt.pb = m.k;
        mark(mt);
        allIn();
      }
    });

    // ---------- the lobby: the names that joined ----------
    function lobby() {
      P.lab.textContent = `PÅ BANEN · ${G.players.size}`;
      P.grid?.remove();
      P.grid = D.g(svg);
      const list = [...G.players.values()].slice(0, 32), cols = 4, cw = (MW - 3 * 14) / 4, ch = 44;
      list.forEach((p, i) => {
        const x = MX + (i % cols) * (cw + 14), y = MY + Math.floor(i / cols) * (ch + 12);
        const g = D.g(P.grid, { 'data-unit': '' });
        D.el('rect', { x, y, width: cw, height: ch, rx: 10, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, g);
        D.el('circle', { cx: x + 22, cy: y + ch / 2, r: 8, style: `fill: ${p.color}; stroke: #1a120c`, 'stroke-width': 2 }, g);
        D.text(g, x + 40, y + ch / 2 + 7, p.name.slice(0, 16), 'pn', { style: 'font: 700 19px var(--font-display); fill: var(--fg)' });
      });
    }

    // ---------- the matches on the TV ----------
    function grid(list) {
      P.grid?.remove();
      P.grid = D.g(svg);
      if (G.final) return finalCard(list[0]);
      const shown = list.slice(0, MAXCARDS), n = shown.length;
      const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4, rows = Math.ceil(n / cols);
      const cw = (MW - (cols - 1) * 14) / cols, ch = Math.min(150, (MH - (rows - 1) * 12) / rows);
      shown.forEach((m, i) => {
        const x = MX + (i % cols) * (cw + 14), y = MY + Math.floor(i / cols) * (ch + 12);
        card(m, x, y, cw, ch);
      });
    }
    function card(m, x, y, w, h) {
      const g = D.g(P.grid, { 'data-unit': '' });
      D.el('rect', { x, y, width: w, height: h, rx: 12, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, g);
      const r = Math.min(24, h * 0.2), cy = y + h * 0.42, fs = Math.max(15, Math.min(22, h * 0.15));
      const chars = Math.max(5, Math.floor((w / 2 - 12) / (fs * 0.52)));
      const na = D.text(g, x + w * 0.25, y + h * 0.84, m.a.name.slice(0, chars), 'na', { 'text-anchor': 'middle', style: `font: 700 ${fs}px var(--font-display); fill: var(--fg)` });
      const nb = D.text(g, x + w * 0.75, y + h * 0.84, m.b.name.slice(0, chars), 'nb', { 'text-anchor': 'middle', style: `font: 700 ${fs}px var(--font-display); fill: var(--fg)` });
      D.text(g, x + w / 2, cy + 6, 'vs', 'vs', { 'text-anchor': 'middle', style: 'font: 700 15px var(--font-mono); fill: var(--muted)' });
      m.ui = { g, ax: x + w * 0.25, bx: x + w * 0.75, cy, r, na, nb, slots: [slot(g, x + w * 0.25, cy, r), slot(g, x + w * 0.75, cy, r)] };
      mark(m);
    }
    // before the reveal: a dashed ring, filled when that player has picked
    function slot(g, cx, cy, r) {
      const s = D.g(g);
      D.el('circle', { cx, cy, r, style: 'fill: #120b07; stroke: #6f5848', 'stroke-width': 2.5, 'stroke-dasharray': '5 5' }, s);
      const q = D.text(s, cx, cy + r * 0.33, '?', 'q', { 'text-anchor': 'middle', style: `font: 700 ${r}px var(--font-mono); fill: #6f5848` });
      return { s, q, r, cx, cy };
    }
    function mark(m) {
      if (!m.ui) return;
      [m.pa, m.pb].forEach((k, i) => {
        const sl = m.ui.slots[i];
        if (!sl) return;
        const c = sl.s.firstChild;
        c.setAttribute('style', k ? 'fill: #2e231a; stroke: var(--accent-2)' : 'fill: #120b07; stroke: #6f5848');
        sl.q.textContent = k ? '✓' : '?';
        sl.q.setAttribute('style', `font: 700 ${sl.r}px var(--font-mono); fill: ${k ? 'var(--accent-2)' : '#6f5848'}`);
      });
    }
    function finalCard(m) {
      const x = 640, y = 210, w = 820, h = 400;
      const g = D.g(P.grid, { 'data-unit': '' });
      D.el('rect', { x, y, width: w, height: h, rx: 18, style: 'fill: #1d1510; stroke: var(--accent)', 'stroke-width': 3 }, g);
      D.text(g, x + w / 2, y + 52, 'FINALEN · BEST AV TRE', 'fh', { 'text-anchor': 'middle', style: 'font: 700 18px var(--font-mono); letter-spacing: .16em; fill: var(--accent)' });
      const r = 62, cy = y + 180;
      const na = D.text(g, x + w * 0.25, y + 300, m.a.name.slice(0, 14), 'na', { 'text-anchor': 'middle', style: 'font: 800 40px var(--font-display); fill: var(--fg)' });
      const nb = D.text(g, x + w * 0.75, y + 300, m.b.name.slice(0, 14), 'nb', { 'text-anchor': 'middle', style: 'font: 800 40px var(--font-display); fill: var(--fg)' });
      m.score = D.text(g, x + w / 2, cy + 16, `${m.sa} – ${m.sb}`, 'sc', { 'text-anchor': 'middle', style: 'font: 700 44px var(--font-mono); fill: var(--fg)' });
      m.caption = D.text(g, x + w / 2, y + 366, '', 'cap', { 'text-anchor': 'middle', style: 'font: 700 24px var(--font-display); fill: var(--accent-2)' });
      m.ui = { g, ax: x + w * 0.25, bx: x + w * 0.75, cy, r, na, nb, slots: [slot(g, x + w * 0.25, cy, r), slot(g, x + w * 0.75, cy, r)] };
      mark(m);
    }

    // the reveal: both moves flip in, then the winner's move does its thing to the loser's
    function reveal(m, w) {
      const u = m.ui;
      if (!u) return;
      const tl = gsap.timeline();
      u.slots.forEach((sl) => tl.to(sl.s, { opacity: 0, duration: 0.15 }, 0));
      const ia = icon(u.g, u.ax, u.cy, u.r, m.pa), ib = icon(u.g, u.bx, u.cy, u.r, m.pb);
      [ia, ib].forEach((ic, i) => tl.fromTo(ic, { scale: 0.2, opacity: 0, svgOrigin: `${i ? u.bx : u.ax} ${u.cy}` }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.4)' }, 0.1 + i * 0.08));
      if (w < 0) {
        [ia, ib].forEach((ic, i) => tl.to(ic, { rotation: i ? 10 : -10, svgOrigin: `${i ? u.bx : u.ax} ${u.cy}`, duration: 0.1, yoyo: true, repeat: 3 }, 0.6));
        const t = D.text(u.g, (u.ax + u.bx) / 2, u.cy + u.r + 22, 'UAVGJORT', 'dr', { 'text-anchor': 'middle', style: `font: 700 ${Math.max(13, u.r * 0.55)}px var(--font-mono); letter-spacing: .12em; fill: var(--accent-2)` });
        tl.fromTo(t, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.7);
        if (m.caption) m.caption.textContent = 'Uavgjort. Ny runde.';
        return tl;
      }
      const win = w ? ib : ia, lose = w ? ia : ib, wx = w ? u.bx : u.ax, lx = w ? u.ax : u.bx, k = w ? m.pb : m.pa, lk = w ? m.pa : m.pb;
      // the hit: the winner lunges at the loser and back
      tl.to(win, { x: (lx - wx) * 0.22, duration: 0.18, ease: 'power2.in' }, 0.6);
      tl.to(win, { x: 0, duration: 0.3, ease: 'power2.out' }, 0.78);
      const lc = lose.querySelector('circle'), lg = lose.querySelector('.glyph');
      if (k === 'test') {
        // the test finds the bug: the code block turns red
        tl.to(lc, { attr: { style: 'fill: #ff6f9c; stroke: #1a120c' }, duration: 0.2 }, 0.78);
        const b = D.text(u.g, lx, u.cy + u.r * 0.18, 'BUG', 'bug', { 'text-anchor': 'middle', style: `font: 800 ${u.r * 0.62}px var(--font-mono); fill: #fff3e3; paint-order: stroke; stroke: #1a120c; stroke-width: ${u.r * 0.14}px` });
        tl.fromTo(b, { opacity: 0, scale: 2, rotation: -14, svgOrigin: `${lx} ${u.cy}` }, { opacity: 1, scale: 1, rotation: -14, duration: 0.3, ease: 'back.out(2)' }, 0.8);
      } else if (k === 'impl') {
        // built already: the refactor arrows spin out
        tl.to(lose, { rotation: 540, scale: 0.55, opacity: 0.35, svgOrigin: `${lx} ${u.cy}`, duration: 0.9, ease: 'power2.in' }, 0.78);
      } else {
        // the refactor breaks the test: the check becomes a cross
        const s = u.r / 24;
        tl.to(lg, { opacity: 0, duration: 0.12 }, 0.78);
        tl.to(lc, { attr: { style: 'fill: #ff6f9c; stroke: #1a120c' }, duration: 0.2 }, 0.78);
        const x = D.p(lose, `M${lx - 9 * s} ${u.cy - 9 * s} L${lx + 9 * s} ${u.cy + 9 * s} M${lx + 9 * s} ${u.cy - 9 * s} L${lx - 9 * s} ${u.cy + 9 * s}`, '', { style: 'fill: none; stroke: #1a120c; stroke-linecap: round', 'stroke-width': 4.4 * s });
        tl.fromTo(x, { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0.85);
      }
      const done = m.sa >= m.need || m.sb >= m.need;
      tl.to(w ? u.nb : u.na, { attr: { style: (w ? u.nb : u.na).getAttribute('style').replace('var(--fg)', 'var(--accent)') }, duration: 0.2 }, 0.9);
      if (done) tl.to(w ? u.na : u.nb, { opacity: 0.35, duration: 0.4 }, 1.1);
      if (m.caption) m.caption.textContent = `${NAME[k]} slår ${NAME[lk]}`;
      if (m.score) tl.call(() => { m.score.textContent = `${m.sa} – ${m.sb}`; }, null, 0.9);
      return tl;
    }

    // ---------- the tournament ----------
    function start() {
      const names = ['Robo', 'Bit', 'Pixel', 'Chip'];
      for (let b = 0; G.players.size < 4; b++) add(`bot${b}`, { bot: true, name: names[b] });
      G.alive = shuffle([...G.players.values()]);
      G.counts = []; for (let n = G.alive.length; n > 1; n = Math.ceil(n / 2)) G.counts.push(n); G.counts.push(1);
      G.r = 0; G.of = G.counts.length - 1;
      round();
    }
    function round() {
      if (G.alive.length <= 1) return finish();
      G.final = G.alive.length === 2;
      const alive = shuffle(G.alive.slice());
      G.bye = null;
      if (alive.length % 2) {
        // the one who sits out: someone who has not sat out before
        const i = Math.max(0, alive.findIndex((p) => !p.byed));
        G.bye = alive.splice(i, 1)[0]; G.bye.byed = true;
      }
      G.cur = [];
      for (let i = 0; i < alive.length; i += 2) G.cur.push({ mid: ++G.mid, a: alive[i], b: alive[i + 1], sa: 0, sb: 0, need: G.final ? 2 : 1, draws: 0, pa: null, pb: null });
      ladder();
      play(G.cur);
    }
    function play(list, again = false) {
      const ms = again ? REPICK : PICK;
      G.phase = 'pick'; G.play = list;
      list.forEach((m) => { m.pa = null; m.pb = null; });
      P.lab.textContent = G.final ? 'FINALEN · BEST AV TRE' : `RUNDE ${G.r + 1} AV ${G.of} · ${list.length} ${list.length === 1 ? 'KAMP' : 'KAMPER'}`;
      grid(list);
      countdown(ms);
      send({ type: 'mc-round', r: G.r + 1, of: G.of, final: G.final ? 1 : 0, left: ms, bye: G.bye?.id || '',
        m: list.map((m) => [m.mid, m.a.id, m.b.id, m.a.name, m.b.name, m.sa, m.sb]) });
      // bots pick at their own pace
      list.forEach((m) => [m.a, m.b].forEach((p, i) => { if (p.bot) later(600 + Math.random() * 2400, () => { if (G.phase === 'pick' && G.play === list) { if (i) m.pb = pick(KINDS); else m.pa = pick(KINDS); mark(m); allIn(); } }); }));
      later(ms + 400, () => resolve(list));
    }
    // every move is in: reveal now (a short beat so the last check mark shows)
    function allIn() {
      const list = G.play;
      if (G.phase !== 'pick' || !list.every((m) => m.pa && m.pb) || G.early === list) return;
      G.early = list;
      later(600, () => resolve(list));
    }
    function resolve(list) {
      if (G.phase !== 'pick' || G.play !== list) return; // already revealed (everyone was in early)
      G.phase = 'reveal';
      clockT?.kill();
      P.clock.textContent = '';
      const res = list.map((m) => {
        m.pa ||= pick(KINDS); m.pb ||= pick(KINDS);
        let w = BEATS[m.pa] === m.pb ? 0 : BEATS[m.pb] === m.pa ? 1 : -1;
        // three draws in a row: a coin decides (so a round can't go on for ever)
        if (w < 0 && ++m.draws >= 3 && !G.final) w = Math.random() < 0.5 ? 0 : 1;
        if (w === 0) m.sa++; if (w === 1) m.sb++;
        m.done = m.sa >= m.need || m.sb >= m.need;
        if (m.done) {
          m.w = m.sa > m.sb ? m.a : m.b;
          (m.w === m.a ? m.b : m.a).out = G.r + 1;
        }
        reveal(m, w);
        return [m.mid, m.pa, m.pb, w, m.sa, m.sb, m.done ? 1 : 0];
      });
      send({ type: 'mc-result', r: G.r + 1, final: G.final ? 1 : 0, res });
      later(REVEAL, () => {
        const rest = list.filter((m) => !m.done);
        if (rest.length) return play(rest, true);
        G.alive = G.cur.map((m) => m.w).concat(G.bye ? [G.bye] : []);
        G.r++;
        later(300, round);
      });
    }
    function finish() {
      G.phase = 'done';
      const w = G.alive[0];
      w.out = 0;
      G.r = G.counts.length - 1; ladder();
      P.lab.textContent = 'VINNEREN';
      P.clock.textContent = '';
      memo = w?.name || null;
      send({ type: 'mc-end', winner: w && !w.bot ? w.id : '', name: w?.name || '', of: G.of,
        ranks: [...G.players.values()].map((p) => [p.id, p.out]) });
      // the winner, on a cleared field
      P.grid?.remove(); P.grid = null;
      const g = D.g(svg, { 'data-unit': '' });
      D.el('rect', { x: MX, y: MY, width: MW, height: MH, rx: 14, style: 'fill: rgba(18,12,8,.82)' }, g);
      D.text(g, MX + MW / 2, 420, w.name, 'wn', { 'text-anchor': 'middle', style: `font: 800 84px var(--font-display); letter-spacing: -.03em; fill: ${w.color}; paint-order: stroke; stroke: #16100b; stroke-width: 10px` });
      D.text(g, MX + MW / 2, 476, 'merget til main', 'ws', { 'text-anchor': 'middle', style: 'font: 700 28px var(--font-mono); fill: var(--fg)' });
      gsap.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.6 });
      D.milestone(1);
    }

    // ---------- steps ----------
    const stop = () => { if (G?.live && G.phase !== 'done' && G.phase !== 'idle') relaySend({ type: 'mc-end', name: '' }); };
    const reset = () => { stop(); stopTimers(); P.cue?.el.remove(); svg.innerHTML = ''; P = {}; G = null; };
    const playStep = (i, instant) => {
      const tl = gsap.timeline();
      const isLive = !instant && !ctx.deck?.instant;
      if (i === 0) {
        G = { phase: 'lobby', live: isLive, players: new Map(), mid: 0, r: 0, counts: [], play: [] };
        side();
        if (isLive) tl.call(() => relaySend({ type: 'mc-open' }), null, 0.3);
        else if (memo) { P.lastLab.textContent = 'SIST'; P.last.textContent = memo; }
        lobby();
        P.cue = startCue(ctx, { x: 1050, y: 572, w: 460, line: 'Bli med fra telefonen på <b>ved.atladeus.com</b>' });
      }
      if (i === 1) {
        P.cue?.hide();
        if (!isLive || !G || G.phase !== 'lobby') return tl;
        start();
      }
      return tl;
    };

    const s = D.stepper(ctx, { reset, play: playStep });
    return { ...s, get phase() { return G?.phase === 'done' ? 'done' : G?.phase; }, dispose() { offRelay(); stop(); stopTimers(); G = null; } };
  },
};
