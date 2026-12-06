import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { onRelay, relaySend, relayState, relayControl } from '../engine/relay.js';
import { startCue } from '../engine/startcue.js';
import { defs, lit, burst, slam, goldText, glow, floor, rand } from '../engine/juice.js';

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

  The show on the TV:
    a pick       the player's slot on their card pops to a lit check (who just acted)
    the reveal   every card flips its two moves over with weight (a wind-up, a drop, a squash), the
                 two moves clash in the middle (a spark, the card jolts), the winning move does its
                 thing to the losing one, and a loser who is out gets a pink UTE stamp slammed on
    standing     the strip under the field holds every player: a knocked-out chip shakes, is struck
                 through and dims, so you always see who is still in
    advance      the cards drop away, each winner lifts off as a token and glides to their seat in
                 the next round's card, and the next cards build under them
    the bracket  the left column's ladder (16 → 8 → 4 → 2 → 1): the fill runs on to the next round
    the champion the field clears, a spotlight comes on, a podium rises (3rd, 2nd, then 1st), a crown
                 slams onto the winner, their name lands in gold, confetti

  Layout zones (svg units):
    tip       x 80–540, y 110–240
    rules     x 80–540, y 258–458 (a triangle: each move points at the one it beats; the phones' shape)
    status    x 80–540: label y 494, clock ring y 516–604 with its line beside it, ladder y 618–664,
              last winner y 700–728 (lobby)
    start cue over the field, x 820–1280, y 572–740 (lobby only)
    matches   x 600–1500, y 125–640 (a grid of match cards; the final is one big card)
    standing  x 600–1500, y 668–764 (the strip of everyone in the tournament)
    champion  the whole field x 600–1500, y 125–776: gold name at the top, podium at the bottom
*/

const PICK = 8000, REPICK = 6000, REVEAL = 3400, MAXCARDS = 16; // ms: first pick, a replay after a draw, the reveal
const MX = 600, MY = 125, MW = 900, MH = 515;
const SY = 668; // the standing strip
const INK = '#1a120c', PINK = '#ff6f9c';
const KINDS = ['impl', 'test', 'refac'];
const NAME = { impl: 'Implement', test: 'Test', refac: 'Refactor' };
const COLOR = { impl: '#ffd23f', test: '#8fe3a2', refac: '#c9a6ff' };
const BEATS = { impl: 'refac', test: 'impl', refac: 'test' };
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const MEDAL = ['#ffd23f', '#d7dbe6', '#e08a4c'];
const colorOf = (n) => DOT[((n || 1) - 1 + DOT.length * 100) % DOT.length];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const initial = (s) => (String(s || '?').trim()[0] || '?').toUpperCase();
// a colour pulled toward black (k > 0) or white (k < 0), as a hex (lit() takes hex)
const shade = (hex, k) => { const a = parseInt(hex.slice(1), 16), t = k > 0 ? 0 : 255, m = Math.abs(k);
  const c = (sh) => Math.round(((a >> sh) & 255) * (1 - m) + t * m); return `#${[16, 8, 0].map((sh) => c(sh).toString(16).padStart(2, '0')).join('')}`; };
const so = (x, y) => `${x} ${y}`;
let memo = null; // the last tournament's winner, for a reopened lobby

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
    glow(svg, { cx: 1050, cy: 420 });
    let G = null, P = {}, timers = [], litC = {};
    const L = (c) => (litC[c] ||= lit(svg, c));
    const K = () => defs(svg);
    const later = (ms, fn) => { const t = gsap.delayedCall(ms / 1000, fn); timers.push(t); return t; };
    const keep = (t) => { timers.push(t); return t; };
    const stopTimers = () => { timers.forEach((t) => t.kill()); timers = []; };
    // a burst that is only drawn when its moment comes (one built ahead shows its ring from the start)
    // (drawn in a layer of its own on top, so the flying pieces never count as part of a card)
    const boom = (tl, parent, x, y, at, opts) => tl.call(() => {
      if (!parent.isConnected) return;
      if (!P.fx?.isConnected) P.fx = D.g(svg, { 'data-bg': '', 'pointer-events': 'none' });
      svg.appendChild(P.fx);
      burst(keep(gsap.timeline()), P.fx, x, y, 0, { party: true, ...opts }); // the game: confetti is fine here
    }, null, at);
    const live = () => G?.live;
    const send = (m) => { if (live()) relaySend(m, relayControl); };

    // ---------- drawn pieces ----------
    // a move as a glossy disc: a slab under it, a lit face, the glyph, a highlight
    function icon(parent, cx, cy, r, k) {
      const g = D.g(parent, { 'data-unit': '' });
      D.el('circle', { cx, cy: cy + r * 0.13, r, style: `fill: ${shade(COLOR[k], 0.55)}` }, g);
      g.face = D.el('circle', { cx, cy, r, style: `fill: ${L(COLOR[k])}; stroke: ${INK}`, 'stroke-width': Math.max(2.5, r * 0.09) }, g);
      const s = r / 24, ink = `fill: none; stroke: ${INK}; stroke-linecap: round; stroke-linejoin: round`;
      const gl = D.g(g, { class: 'glyph' });
      if (k === 'impl') {
        D.p(gl, `M${cx - 6 * s} ${cy - 9 * s} L${cx - 14 * s} ${cy} L${cx - 6 * s} ${cy + 9 * s} M${cx + 6 * s} ${cy - 9 * s} L${cx + 14 * s} ${cy} L${cx + 6 * s} ${cy + 9 * s} M${cx + 3 * s} ${cy - 12 * s} L${cx - 3 * s} ${cy + 12 * s}`, '', { style: ink, 'stroke-width': 3.4 * s });
      } else if (k === 'test') {
        D.p(gl, `M${cx - 11 * s} ${cy + 1 * s} L${cx - 3 * s} ${cy + 9 * s} L${cx + 12 * s} ${cy - 9 * s}`, '', { style: ink, 'stroke-width': 4.4 * s });
      } else {
        D.p(gl, `M${cx + 11 * s} ${cy - 4 * s} A ${12 * s} ${12 * s} 0 0 0 ${cx - 11 * s} ${cy - 2 * s} M${cx - 11 * s} ${cy + 4 * s} A ${12 * s} ${12 * s} 0 0 0 ${cx + 11 * s} ${cy + 2 * s}`, '', { style: ink, 'stroke-width': 3.6 * s });
        D.p(gl, `M${cx + 11 * s} ${cy - 11 * s} L${cx + 11 * s} ${cy - 3 * s} L${cx + 3 * s} ${cy - 3 * s} M${cx - 11 * s} ${cy + 11 * s} L${cx - 11 * s} ${cy + 3 * s} L${cx - 3 * s} ${cy + 3 * s}`, '', { style: ink, 'stroke-width': 3.6 * s });
      }
      g.glyph = gl;
      D.el('circle', { cx, cy, r: r - 1.5, style: `fill: ${K().ball}; pointer-events: none` }, g);
      return g;
    }
    // a lit plate: a darker slab under it, the warm face, a rim, a sheen on the top half
    function plate(parent, x, y, w, h, { rx = 14, rim = 'var(--deco)', rimW = 2.5, depth = 6, slab = '#0c0805', face } = {}) {
      const g = D.g(parent, { 'data-unit': '' });
      D.el('rect', { x, y: y + depth, width: w, height: h, rx, style: `fill: ${slab}` }, g);
      g.face = D.el('rect', { x, y, width: w, height: h, rx, style: `fill: ${face || K().face}; stroke: ${rim}`, 'stroke-width': rimW }, g);
      D.el('rect', { x: x + 6, y: y + 4, width: w - 12, height: Math.min(h * 0.42, 70), rx: Math.max(4, rx - 6), style: `fill: ${K().sheen}; pointer-events: none` }, g);
      return g;
    }
    // a player's avatar: a glossy ball in their colour with their initial
    function avatar(parent, cx, cy, r, p) {
      const g = D.g(parent);
      D.el('circle', { cx, cy: cy + r * 0.12, r, style: `fill: ${shade(p.color, 0.55)}` }, g);
      D.el('circle', { cx, cy, r, style: `fill: ${L(p.color)}; stroke: ${INK}`, 'stroke-width': Math.max(2, r * 0.1) }, g);
      D.text(g, cx, cy + r * 0.36, initial(p.name), 'av', { 'text-anchor': 'middle', style: `font: 900 ${Math.round(r * 1.05)}px var(--font-display); fill: ${INK}` });
      D.el('circle', { cx, cy, r: r - 1, style: `fill: ${K().ball}; pointer-events: none` }, g);
      return g;
    }

    // ---------- the left column ----------
    const label = (y, s, fill = 'var(--muted)') => D.text(svg, 80, y, s, 'tl', { style: `font: 700 16px var(--font-mono); letter-spacing: .16em; fill: ${fill}` });
    const RC = { x: 118, y: 560, r: 34 }; // the clock ring
    function side() {
      rules();
      P.lab = label(494, 'PÅ BANEN · 0');
      // the clock: a draining ring with the seconds in it, and what is happening beside it
      P.clockG = D.g(svg, { opacity: 0, 'data-unit': '' });
      D.el('circle', { cx: RC.x, cy: RC.y + 4, r: RC.r + 7, style: 'fill: #0c0805' }, P.clockG);
      D.el('circle', { cx: RC.x, cy: RC.y, r: RC.r + 7, style: `fill: ${K().face}; stroke: var(--deco)`, 'stroke-width': 2 }, P.clockG);
      D.el('circle', { cx: RC.x, cy: RC.y, r: RC.r, style: 'fill: none; stroke: rgba(255,190,120,.16)', 'stroke-width': 6 }, P.clockG);
      const C = 2 * Math.PI * RC.r;
      P.ring = D.el('circle', { cx: RC.x, cy: RC.y, r: RC.r, transform: `rotate(-90 ${RC.x} ${RC.y})`, style: `fill: none; stroke: var(--accent-2); stroke-linecap: round; stroke-dasharray: ${C}; stroke-dashoffset: 0`, 'stroke-width': 6 }, P.clockG);
      P.ringC = C;
      P.clock = D.text(P.clockG, RC.x, RC.y + 13, '', 'ck', { 'text-anchor': 'middle', style: 'font: 700 36px var(--font-mono); letter-spacing: -.04em; fill: var(--fg)' });
      P.sub = D.text(svg, 176, 569, '', 'sub', { style: 'font: 800 24px var(--font-display); fill: var(--fg)' });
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
      KINDS.forEach((k, i) => {
        const [x, y] = P0[k];
        const ic = icon(g, x, y, R, k);
        // a slow bob, each in turn, so the rules feel alive
        keep(gsap.to(ic, { y: -4, duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.45 }));
        D.text(g, x, k === 'impl' ? y - R - 10 : y + R + 24, NAME[k], 'rn', { 'text-anchor': 'middle', style: 'font: 800 18px var(--font-display); fill: var(--fg)' });
      });
    }
    // the bracket as a ladder of rounds: done rounds lit yellow, the current one orange and breathing,
    // a fill that runs on from one to the next when a round is over
    const LX = (i) => 96 + i * 66, LY = 641;
    function ladder(animate = false) {
      P.ladT?.kill(); P.ladT = null;
      P.ladder.innerHTML = '';
      const n = G.counts.length;
      if (!n) return;
      const g = D.g(P.ladder, { 'data-unit': '' });
      const cur = Math.min(G.r, n - 1);
      D.p(g, `M${LX(0)} ${LY} H${LX(n - 1)}`, '', { style: 'fill: none; stroke: #3a2a1d; stroke-linecap: round', 'stroke-width': 8 });
      const fill = D.p(g, `M${LX(0)} ${LY} H${LX(cur)}`, '', { style: 'fill: none; stroke: var(--accent-2); stroke-linecap: round', 'stroke-width': 8 });
      const nodes = G.counts.map((c, i) => {
        const on = i === G.r && G.phase !== 'done', done = i < G.r || (G.phase === 'done' && i === n - 1), last = i === n - 1;
        const x = LX(i), r = on ? 22 : 18;
        const ng = D.g(g);
        D.el('circle', { cx: x, cy: LY + 3, r, style: 'fill: #0c0805' }, ng);
        D.el('circle', { cx: x, cy: LY, r, style: `fill: ${on ? L('#ff5a1f') : done ? L('#ffd23f') : '#2a1f17'}; stroke: ${on || done ? INK : 'var(--deco)'}`, 'stroke-width': 2.5 }, ng);
        D.el('circle', { cx: x, cy: LY, r: r - 1, style: `fill: ${K().ball}; pointer-events: none` }, ng);
        D.text(ng, x, LY + 6, last ? '1' : String(c), 'lad', { 'text-anchor': 'middle', style: `font: 700 ${c > 9 ? 15 : 17}px var(--font-mono); fill: ${on || done ? INK : 'var(--fg)'}` });
        if (on) P.ladT = gsap.fromTo(ng, { scale: 1, svgOrigin: so(x, LY) }, { scale: 1.08, svgOrigin: so(x, LY), duration: 0.7, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: animate ? 1.2 : 0 });
        return ng;
      });
      if (animate && G.r > 0) {
        // the fill runs on from the last round to this one, and the new node pops
        keep(gsap.fromTo(fill, { attr: { d: `M${LX(0)} ${LY} H${LX(G.r - 1)}` } }, { attr: { d: `M${LX(0)} ${LY} H${LX(cur)}` }, duration: 0.7, ease: 'power2.inOut' }));
        keep(gsap.fromTo(nodes[cur], { scale: 0.4, svgOrigin: so(LX(cur), LY) }, { scale: 1, svgOrigin: so(LX(cur), LY), duration: 0.6, delay: 0.55, ease: 'back.out(3)' }));
        // a ring of light goes out from the node it lands on
        const ring = D.el('circle', { cx: LX(cur), cy: LY, r: 22, 'data-bg': '', style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 4, opacity: 0 }, svg);
        keep(gsap.fromTo(ring, { opacity: 0.95, attr: { r: 20 } }, { opacity: 0, attr: { r: 54 }, duration: 0.7, delay: 0.6, ease: 'power2.out', immediateRender: false, onComplete: () => ring.remove() }));
      }
    }
    // the clock: the seconds tick with a little pop; the last three go pink, swell and send a ring out
    let clockT = null;
    function countdown(ms) {
      clockT?.kill();
      const o = { s: ms / 1000 };
      let shown = -1;
      gsap.to(P.clockG, { opacity: 1, duration: 0.3 });
      P.sub.textContent = 'Velg på telefonen';
      gsap.fromTo(P.sub, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.35 });
      const C = P.ringC;
      const tickTo = (n) => {
        P.clock.textContent = String(n);
        const hot = n <= 3 && n > 0;
        P.clock.style.fill = hot ? PINK : 'var(--fg)';
        P.ring.style.stroke = hot ? PINK : 'var(--accent-2)';
        gsap.fromTo(P.clock, { scale: hot ? 1.6 : 1.3, svgOrigin: so(RC.x, RC.y) }, { scale: 1, svgOrigin: so(RC.x, RC.y), duration: hot ? 0.5 : 0.4, ease: 'back.out(3)' });
        if (hot) {
          const ring = D.el('circle', { cx: RC.x, cy: RC.y, r: RC.r, 'data-bg': '', style: `fill: none; stroke: ${PINK}`, 'stroke-width': 4 }, svg);
          gsap.fromTo(ring, { attr: { r: RC.r }, opacity: 0.9 }, { attr: { r: RC.r + 34 }, opacity: 0, duration: 0.7, ease: 'power2.out', onComplete: () => ring.remove() });
        }
      };
      clockT = gsap.to(o, { s: 0, duration: ms / 1000, ease: 'none', onUpdate: () => {
        const n = Math.ceil(o.s);
        if (n !== shown) { shown = n; tickTo(n); }
        P.ring.style.strokeDashoffset = String(C * (1 - o.s / (ms / 1000)));
      } });
      timers.push(clockT);
    }
    function clockOff(sub = '') {
      clockT?.kill();
      gsap.to(P.clockG, { opacity: 0, duration: 0.25 });
      P.sub.textContent = sub;
      if (sub) gsap.fromTo(P.sub, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.35 });
    }

    // ---------- players ----------
    const personFor = (id) => (relayState.people || []).find((q) => q.id === id);
    const add = (id, { bot = false, name } = {}) => {
      if (G.players.has(id)) return;
      const q = personFor(id);
      const p = { id, bot, name: name || q?.name || `Gjest ${G.players.size + 1}`, color: bot ? DOT[(G.players.size + 3) % DOT.length] : colorOf(q?.n || G.players.size + 1), out: -1 };
      G.players.set(id, p);
      if (G.phase === 'lobby') lobby(id);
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

    // ---------- the lobby: the names that joined, each popping in ----------
    function lobby(fresh) {
      P.lab.textContent = `PÅ BANEN · ${G.players.size}`;
      if (fresh) gsap.fromTo(P.lab, { scale: 1.15, svgOrigin: '80 494' }, { scale: 1, svgOrigin: '80 494', duration: 0.4, ease: 'back.out(3)' });
      P.grid?.remove();
      P.grid = D.g(svg);
      const list = [...G.players.values()].slice(0, 28), cols = 4, cw = (MW - 3 * 16) / 4, ch = 46;
      list.forEach((p, i) => {
        const x = MX + (i % cols) * (cw + 16), y = MY + Math.floor(i / cols) * (ch + 14);
        const g = plate(P.grid, x, y, cw, ch, { rx: 23, rim: p.color, rimW: 2.5, depth: 5, slab: shade(p.color, 0.72) });
        avatar(g, x + 24, y + ch / 2, 14, p);
        D.text(g, x + 48, y + ch / 2 + 7, p.name.slice(0, 15), 'pn', { style: 'font: 700 19px var(--font-display); fill: var(--fg)' });
        if (p.id === fresh) {
          const cx = x + cw / 2, cy = y + ch / 2;
          gsap.fromTo(g, { scale: 0.3, opacity: 0, svgOrigin: so(cx, cy) }, { scale: 1, opacity: 1, svgOrigin: so(cx, cy), duration: 0.6, ease: 'elastic.out(1, 0.55)' });
          burst(gsap.timeline(), P.grid, cx, cy, 0, { n: 10, coins: 0, spread: 110 });
        }
      });
    }

    // ---------- the standing strip: everyone, the knocked-out struck through ----------
    function standing() {
      P.strip?.remove();
      P.strip = D.g(svg);
      const list = [...G.players.values()];
      P.stripLab = D.text(P.strip, MX, SY + 10, '', 'stl', { style: 'font: 700 15px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      stripLabel(list.length, list.length);
      const rows = list.length > 10 ? 2 : 1, per = Math.ceil(list.length / rows), gap = 10;
      const w = Math.min(176, (MW - (per - 1) * gap) / per), h = rows > 1 ? 30 : 38, slim = w < 92;
      const y0 = SY + 24;
      const total = per * w + (per - 1) * gap, x0 = MX + (MW - total) / 2;
      P.chips = new Map();
      list.forEach((p, i) => {
        const row = Math.floor(i / per), col = i % per;
        const x = x0 + col * (w + gap), y = y0 + row * (h + 8);
        const g = plate(P.strip, x, y, w, h, { rx: h / 2, rim: p.color, rimW: 2, depth: 4, slab: shade(p.color, 0.78) });
        const ar = h / 2 - 5;
        avatar(g, slim ? x + w / 2 : x + h / 2, y + h / 2, ar, p);
        if (!slim) D.text(g, x + h + 4, y + h / 2 + 6, p.name.slice(0, Math.max(4, Math.floor((w - h - 10) / 9.5))), 'sn', { style: `font: 700 ${rows > 1 ? 15 : 17}px var(--font-display); fill: var(--fg)` });
        const strike = D.p(g, `M${x + 6} ${y + h / 2} H${x + w - 6}`, '', { style: `fill: none; stroke: ${PINK}; stroke-linecap: round`, 'stroke-width': 3.5, opacity: 0 });
        P.chips.set(p.id, { g, strike, x, y, w, h });
      });
    }
    function stripLabel(alive, of) {
      if (!P.stripLab) return;
      const bye = G.bye && G.phase !== 'done' ? ` · ${G.bye.name.slice(0, 14).toUpperCase()} STÅR OVER` : '';
      P.stripLab.textContent = `IGJEN · ${alive} AV ${of}${bye}`;
    }
    // knocked out: the chip jolts, a pink line strikes through it, it dims
    function knockChip(p, at, tl) {
      const c = P.chips?.get(p.id);
      if (!c) return;
      const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      tl.fromTo(c.g, { scale: 1.18, svgOrigin: so(cx, cy) }, { scale: 1, svgOrigin: so(cx, cy), duration: 0.45, ease: 'back.out(3)', immediateRender: false }, at);
      tl.to(c.g, { x: 5, duration: 0.05, repeat: 5, yoyo: true, ease: 'sine.inOut' }, at);
      tl.set(c.g, { x: 0 }, at + 0.3);
      tl.fromTo(c.strike, { opacity: 1, attr: { d: `M${c.x + 6} ${cy} H${c.x + 6}` } }, { opacity: 1, attr: { d: `M${c.x + 6} ${cy} H${c.x + c.w - 6}` }, duration: 0.25, ease: 'power2.out', immediateRender: false }, at + 0.05);
      tl.call(() => { c.g.face.style.stroke = '#5a4535'; }, null, at + 0.35);
      tl.to(c.g, { opacity: 0.4, duration: 0.5 }, at + 0.35);
    }
    function cheerChip(p, at, tl) {
      const c = P.chips?.get(p.id);
      if (!c) return;
      const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      tl.fromTo(c.g, { scale: 1, svgOrigin: so(cx, cy) }, { scale: 1.12, svgOrigin: so(cx, cy), duration: 0.16, yoyo: true, repeat: 1, ease: 'power2.out' }, at);
    }

    // ---------- the matches on the TV ----------
    // where each card goes: a grid centred in the field (the final is one big card)
    function cells(n) {
      if (G.final) return [{ x: 640, y: 140, w: 820, h: 440, final: true }];
      const shown = Math.min(n, MAXCARDS);
      const cols = shown <= 4 ? 2 : shown <= 9 ? 3 : 4, rows = Math.ceil(shown / cols), used = Math.min(cols, shown);
      const cw = (MW - (cols - 1) * 16) / cols, ch = Math.min(shown <= 4 ? 210 : 150, (MH - (rows - 1) * 16) / rows);
      const ox = MX + (MW - (used * cw + (used - 1) * 16)) / 2, oy = MY + (MH - (rows * ch + (rows - 1) * 16)) / 2;
      return Array.from({ length: shown }, (_, i) => ({ x: ox + (i % cols) * (cw + 16), y: oy + Math.floor(i / cols) * (ch + 16), w: cw, h: ch }));
    }
    // the seat positions inside a card
    function geo(c) {
      if (c.final) return { ax: c.x + c.w * 0.25, bx: c.x + c.w * 0.75, cy: c.y + 190, r: 64, ny: c.y + 312, fs: 40, chars: 14 };
      const r = Math.min(38, c.h * 0.2), fs = Math.max(15, Math.min(26, c.h * 0.13));
      return { ax: c.x + c.w * 0.25, bx: c.x + c.w * 0.75, cy: c.y + c.h * 0.42, r, ny: c.y + c.h * 0.84, fs, chars: Math.max(5, Math.floor((c.w / 2 - 12) / (fs * 0.52))) };
    }
    function grid(list, enter = true) {
      P.grid?.remove();
      P.grid = D.g(svg);
      const cs = cells(list.length);
      list.slice(0, cs.length).forEach((m, i) => {
        if (cs[i].final) finalCard(m, cs[i]); else card(m, cs[i]);
        if (enter) {
          const c = cs[i], cx = c.x + c.w / 2, cy = c.y + c.h / 2;
          gsap.fromTo(m.ui.g, { opacity: 0, scale: 0.86, y: 18, svgOrigin: so(cx, cy) }, { opacity: 1, scale: 1, y: 0, svgOrigin: so(cx, cy), duration: 0.55, delay: i * 0.05, ease: 'back.out(1.8)' });
        }
      });
    }
    function card(m, c) {
      const g = plate(P.grid, c.x, c.y, c.w, c.h, { rx: 14 });
      const u = geo(c);
      const na = D.text(g, u.ax, u.ny, m.a.name.slice(0, u.chars), 'na', { 'text-anchor': 'middle', style: `font: 700 ${u.fs}px var(--font-display); fill: var(--fg)` });
      const nb = D.text(g, u.bx, u.ny, m.b.name.slice(0, u.chars), 'nb', { 'text-anchor': 'middle', style: `font: 700 ${u.fs}px var(--font-display); fill: var(--fg)` });
      D.text(g, c.x + c.w / 2, u.cy + 6, 'VS', 'vs', { 'text-anchor': 'middle', style: 'font: 700 15px var(--font-mono); letter-spacing: .08em; fill: var(--muted)' });
      m.ui = { g, c, ...u, na, nb, slots: [slot(g, u.ax, u.cy, u.r), slot(g, u.bx, u.cy, u.r)] };
      mark(m, true);
    }
    // before the reveal: the back of the card, a dark disc with a dashed ring; a lit check when picked
    function slot(g, cx, cy, r) {
      const s = D.g(g);
      D.el('circle', { cx, cy: cy + r * 0.13, r, style: 'fill: #0a0604' }, s);
      const face = D.el('circle', { cx, cy, r, style: 'fill: #1b130d; stroke: #6f5848', 'stroke-width': 2.5, 'stroke-dasharray': '5 5' }, s);
      const q = D.text(s, cx, cy + r * 0.33, '?', 'q', { 'text-anchor': 'middle', style: `font: 700 ${r}px var(--font-mono); fill: #6f5848` });
      D.el('circle', { cx, cy, r: r - 1, style: `fill: ${K().ball}; pointer-events: none` }, s);
      return { s, face, q, r, cx, cy, on: false };
    }
    function mark(m, quiet = false) {
      if (!m.ui) return;
      [m.pa, m.pb].forEach((k, i) => {
        const sl = m.ui.slots[i];
        if (!sl) return;
        const on = !!k;
        sl.face.setAttribute('style', on ? `fill: ${L('#5a3d1e')}; stroke: var(--accent-2)` : 'fill: #1b130d; stroke: #6f5848');
        if (on) sl.face.removeAttribute('stroke-dasharray'); else sl.face.setAttribute('stroke-dasharray', '5 5');
        sl.q.textContent = on ? '✓' : '?';
        sl.q.setAttribute('style', `font: 700 ${sl.r}px var(--font-mono); fill: ${on ? 'var(--accent-2)' : '#6f5848'}`);
        // they just picked: the slot pops, a ring goes out
        if (on && !sl.on && !quiet) {
          gsap.fromTo(sl.s, { scale: 1.35, svgOrigin: so(sl.cx, sl.cy) }, { scale: 1, svgOrigin: so(sl.cx, sl.cy), duration: 0.55, ease: 'elastic.out(1, 0.45)' });
          const ring = D.el('circle', { cx: sl.cx, cy: sl.cy, r: sl.r, 'data-bg': '', style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 3 }, m.ui.g);
          gsap.fromTo(ring, { attr: { r: sl.r }, opacity: 0.9 }, { attr: { r: sl.r * 1.9 }, opacity: 0, duration: 0.6, ease: 'power2.out', onComplete: () => ring.remove() });
        }
        sl.on = on;
      });
      // the left column counts the picks as they come in
      if (!quiet && G.phase === 'pick' && G.play.includes(m)) {
        const n = G.play.reduce((a, x) => a + (x.pa ? 1 : 0) + (x.pb ? 1 : 0), 0);
        P.sub.textContent = `${n} av ${G.play.length * 2} har valgt`;
        gsap.fromTo(P.sub, { scale: 1.12, svgOrigin: '176 560' }, { scale: 1, svgOrigin: '176 560', duration: 0.35, ease: 'back.out(3)' });
      }
    }
    function finalCard(m, c) {
      const g = plate(P.grid, c.x, c.y, c.w, c.h, { rx: 22, rim: 'var(--accent)', rimW: 3.5, depth: 10, slab: '#5a1e06' });
      const u = geo(c);
      D.text(g, c.x + c.w / 2, c.y + 56, 'FINALEN · BEST AV TRE', 'fh', { 'text-anchor': 'middle', style: 'font: 700 18px var(--font-mono); letter-spacing: .16em; fill: var(--accent)' });
      const na = D.text(g, u.ax, u.ny, m.a.name.slice(0, u.chars), 'na', { 'text-anchor': 'middle', style: `font: 800 ${u.fs}px var(--font-display); fill: var(--fg)` });
      const nb = D.text(g, u.bx, u.ny, m.b.name.slice(0, u.chars), 'nb', { 'text-anchor': 'middle', style: `font: 800 ${u.fs}px var(--font-display); fill: var(--fg)` });
      // the score between the moves, and two pips under each name (two wins take it)
      m.score = D.text(g, c.x + c.w / 2, u.cy + 16, `${m.sa} – ${m.sb}`, 'sc', { 'text-anchor': 'middle', style: 'font: 700 48px var(--font-mono); fill: var(--fg)' });
      m.pips = [0, 1].map((side) => [0, 1].map((j) => {
        const x = (side ? u.bx : u.ax) - 14 + j * 28;
        return D.el('circle', { cx: x, cy: u.ny + 34, r: 9, style: `fill: ${(side ? m.sb : m.sa) > j ? L('#ffd23f') : '#2a1f17'}; stroke: ${INK}`, 'stroke-width': 2 }, g);
      }));
      m.caption = D.text(g, c.x + c.w / 2, c.y + c.h - 26, '', 'cap', { 'text-anchor': 'middle', style: 'font: 700 24px var(--font-display); fill: var(--accent-2)' });
      m.ui = { g, c, ...u, na, nb, slots: [slot(g, u.ax, u.cy, u.r), slot(g, u.bx, u.cy, u.r)] };
      mark(m, true);
    }

    // a pink stamp, tilted, as when a knockout is filed
    function stamp(parent, x, y, size, str = 'UTE') {
      const outer = D.g(parent, { 'data-unit': '' });
      const g = D.g(outer, { transform: `rotate(-12 ${x} ${y})` });
      const w = str.length * size * 0.72 + size * 0.9, h = size * 1.35;
      D.el('rect', { x: x - w / 2, y: y - h / 2 + size * 0.12, width: w, height: h, rx: size * 0.22, style: `fill: ${shade(PINK, 0.6)}` }, g);
      D.el('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: size * 0.22, style: `fill: ${L(PINK)}; stroke: ${INK}`, 'stroke-width': Math.max(2.5, size * 0.12) }, g);
      D.text(g, x, y + size * 0.36, str, 'ute', { 'text-anchor': 'middle', style: `font: 900 ${size}px var(--font-display); letter-spacing: .04em; fill: ${INK}` });
      return outer;
    }

    // the reveal: the backs flip over with weight, the moves clash, the winner's move does its thing
    function reveal(m, w, big) {
      const u = m.ui;
      if (!u) return gsap.timeline();
      const tl = keep(gsap.timeline());
      const ia = icon(u.g, u.ax, u.cy, u.r, m.pa), ib = icon(u.g, u.bx, u.cy, u.r, m.pb);
      const R = u.r, mid = (u.ax + u.bx) / 2, gap = u.bx - u.ax;
      // wind-up: the backs shrink a touch and tremble, then narrow to an edge
      u.slots.forEach((sl, i) => {
        tl.to(sl.s, { scale: 0.86, svgOrigin: so(sl.cx, sl.cy), duration: 0.18, ease: 'power2.in' }, i * 0.06);
        tl.to(sl.s, { rotation: i ? 6 : -6, svgOrigin: so(sl.cx, sl.cy), duration: 0.05, repeat: 3, yoyo: true }, 0.12 + i * 0.06);
        tl.to(sl.s, { scaleX: 0, scaleY: 0.92, rotation: 0, svgOrigin: so(sl.cx, sl.cy), duration: 0.14, ease: 'power2.in' }, 0.34 + i * 0.08);
        tl.set(sl.s, { opacity: 0 }, 0.48 + i * 0.08);
      });
      // …and the move opens from the edge, dropping into place, squashing on landing
      [ia, ib].forEach((ic, i) => {
        const cx = i ? u.bx : u.ax, t0 = 0.48 + i * 0.08;
        gsap.set(ic, { opacity: 0 });
        tl.set(ic, { opacity: 1 }, t0);
        tl.fromTo(ic, { scaleX: 0, scaleY: 1.12, y: -R * 0.5, svgOrigin: so(cx, u.cy) }, { scaleX: 1.1, scaleY: 1.06, y: 0, svgOrigin: so(cx, u.cy), duration: 0.2, ease: 'power3.in', immediateRender: false }, t0);
        tl.to(ic, { scaleX: 1.16, scaleY: 0.8, svgOrigin: so(cx, u.cy), duration: 0.07, ease: 'power2.out' }, t0 + 0.2);
        tl.to(ic, { scaleX: 1, scaleY: 1, svgOrigin: so(cx, u.cy), duration: 0.55, ease: 'elastic.out(1.1, 0.4)' }, t0 + 0.27);
      });
      // the clash: both lunge at the middle, a spark, the card jolts
      const hit = 1.0, lunge = gap * 0.2;
      tl.to(ia, { x: lunge, duration: 0.16, ease: 'power3.in' }, hit - 0.16);
      tl.to(ib, { x: -lunge, duration: 0.16, ease: 'power3.in' }, hit - 0.16);
      boom(tl, u.g, mid, u.cy, hit, { n: big ? 22 : 8, coins: 0, spread: big ? 260 : Math.max(60, R * 3.2), ring: '#fff3e3' });
      tl.to(u.g, { x: big ? 8 : 4, duration: 0.04, repeat: 5, yoyo: true, ease: 'sine.inOut' }, hit);
      tl.set(u.g, { x: 0 }, hit + 0.24);
      if (big) tl.call(() => D.milestone(0.6), null, hit);
      if (w < 0) {
        // a draw: both bounce back, wobble, and the word pops
        [ia, ib].forEach((ic, i) => {
          tl.to(ic, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.45)' }, hit);
          tl.to(ic, { rotation: i ? 12 : -12, svgOrigin: so(i ? u.bx : u.ax, u.cy), duration: 0.09, yoyo: true, repeat: 3 }, hit + 0.1);
        });
        // the final has its score in the middle (it makes way); a match card has room under the moves
        const ty = m.score ? u.cy + 16 : u.cy + R + 18;
        const t = D.text(u.g, mid, ty, 'UAVGJORT', 'dr', { 'text-anchor': 'middle', style: `font: 800 ${m.score ? 30 : Math.max(13, R * 0.55)}px var(--font-mono); letter-spacing: .12em; fill: var(--accent-2)` });
        if (m.score) tl.to(m.score, { opacity: 0, duration: 0.1 }, hit);
        tl.fromTo(t, { opacity: 0, scale: 0.3, svgOrigin: so(mid, ty) }, { opacity: 1, scale: 1, svgOrigin: so(mid, ty), duration: 0.5, ease: 'back.out(3)' }, hit + 0.1);
        if (m.caption) tl.call(() => { m.caption.textContent = 'Uavgjort. Ny runde.'; }, null, hit + 0.2);
        return tl;
      }
      const win = w ? ib : ia, lose = w ? ia : ib, wx = w ? u.bx : u.ax, lx = w ? u.ax : u.bx, k = w ? m.pb : m.pa, lk = w ? m.pa : m.pb;
      const dir = Math.sign(lx - wx);
      // the winner drives through, the loser is knocked back and tips
      tl.to(win, { x: dir * gap * 0.28, duration: 0.12, ease: 'power2.out' }, hit);
      tl.to(win, { x: 0, duration: 0.5, ease: 'back.out(2)' }, hit + 0.12);
      tl.to(lose, { x: dir * R * 0.5, rotation: dir * 16, svgOrigin: so(lx, u.cy), duration: 0.14, ease: 'power2.out' }, hit);
      tl.to(lose, { x: 0, rotation: 0, svgOrigin: so(lx, u.cy), duration: 0.6, ease: 'elastic.out(1, 0.5)' }, hit + 0.14);
      const fx = hit + 0.22;
      if (k === 'test') {
        // the test finds the bug: the code block turns red and a BUG tag lands on it
        tl.call(() => { lose.face.style.fill = L(PINK); }, null, fx);
        tl.set(lose.glyph, { opacity: 0.25 }, fx);
        const b = D.text(lose, lx, u.cy + R * 0.2, 'BUG', 'bug', { 'text-anchor': 'middle', style: `font: 800 ${R * 0.62}px var(--font-mono); fill: #fff3e3; paint-order: stroke; stroke: ${INK}; stroke-width: ${R * 0.14}px`, opacity: 0 });
        tl.fromTo(b, { opacity: 0, scale: 2.6, rotation: -14, svgOrigin: so(lx, u.cy) }, { opacity: 1, scale: 1, rotation: -14, svgOrigin: so(lx, u.cy), duration: 0.28, ease: 'power4.in', immediateRender: false }, fx);
        tl.to(b, { scale: 1.12, svgOrigin: so(lx, u.cy), duration: 0.07, yoyo: true, repeat: 1 }, fx + 0.28);
      } else if (k === 'impl') {
        // built already: the refactor arrows spin out
        tl.to(lose, { rotation: 540, scale: 0.55, opacity: 0.4, svgOrigin: so(lx, u.cy), duration: 0.9, ease: 'power2.in' }, fx + 0.5);
      } else {
        // the refactor breaks the test: the check becomes a cross
        const s = R / 24;
        tl.to(lose.glyph, { opacity: 0, duration: 0.1 }, fx);
        tl.call(() => { lose.face.style.fill = L(PINK); }, null, fx);
        const x = D.p(lose, `M${lx - 9 * s} ${u.cy - 9 * s} L${lx + 9 * s} ${u.cy + 9 * s} M${lx + 9 * s} ${u.cy - 9 * s} L${lx - 9 * s} ${u.cy + 9 * s}`, '', { style: `fill: none; stroke: ${INK}; stroke-linecap: round`, 'stroke-width': 4.4 * s, opacity: 0 });
        tl.fromTo(x, { opacity: 0, scale: 1.8, svgOrigin: so(lx, u.cy) }, { opacity: 1, scale: 1, svgOrigin: so(lx, u.cy), duration: 0.22, ease: 'power3.in', immediateRender: false }, fx + 0.05);
      }
      // the winner lights up: a gold ring breathes out, the name turns orange
      const halo = D.el('circle', { cx: wx, cy: u.cy, r: R + 6, 'data-bg': '', style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 4, opacity: 0 }, u.g);
      tl.fromTo(halo, { opacity: 1, attr: { r: R + 4 } }, { opacity: 0, attr: { r: R * 2 }, duration: 0.8, ease: 'power2.out', immediateRender: false }, hit + 0.3);
      const wn = w ? u.nb : u.na, ln = w ? u.na : u.nb;
      tl.call(() => { wn.style.fill = 'var(--accent)'; }, null, hit + 0.3);
      tl.fromTo(wn, { scale: 1.25, svgOrigin: so(wx, u.ny) }, { scale: 1, svgOrigin: so(wx, u.ny), duration: 0.45, ease: 'back.out(3)', immediateRender: false }, hit + 0.3);
      const done = m.sa >= m.need || m.sb >= m.need;
      if (m.score) {
        tl.call(() => {
          m.score.textContent = `${m.sa} – ${m.sb}`;
          m.pips?.forEach((row, side) => row.forEach((pp, j) => { pp.style.fill = (side ? m.sb : m.sa) > j ? L('#ffd23f') : '#2a1f17'; }));
        }, null, hit + 0.35);
        tl.fromTo(m.score, { scale: 1.5, svgOrigin: so(mid, u.cy) }, { scale: 1, svgOrigin: so(mid, u.cy), duration: 0.5, ease: 'back.out(3)', immediateRender: false }, hit + 0.35);
      }
      if (m.caption) tl.call(() => { m.caption.textContent = `${NAME[k]} slår ${NAME[lk]}`; }, null, hit + 0.35);
      if (done) {
        // the knockout: the loser's name dims and a pink UTE stamp slams down on top of their move
        tl.to(ln, { opacity: 0.35, duration: 0.4 }, hit + 0.9);
        // (on a match card it lands above the move; the final's big move has room beside it, on the outside)
        const size = m.score ? 34 : Math.max(14, R * 0.62);
        const sx = m.score ? lx + dir * (R + size * 1.25) : lx, sy = m.score ? u.cy - R * 0.55 : u.cy - R - size * 0.4 - 4;
        const st = stamp(u.g, sx, sy, size);
        gsap.set(st, { opacity: 0 });
        const sh = slam(tl, st, sx, sy, hit + 0.75, { shake: u.g, milestone: big ? 1 : 0, burst: false });
        boom(tl, u.g, sx, sy, sh, { n: big ? 24 : 8, coins: 0, spread: big ? 240 : 90, colors: [PINK, '#fff3e3', '#ff5a1f'], ring: PINK });
        knockChip(w ? m.a : m.b, hit + 1.2, tl);
        cheerChip(w ? m.b : m.a, hit + 1.2, tl);
      }
      return tl;
    }

    // ---------- the tournament ----------
    function start() {
      const names = ['Robo', 'Bit', 'Pixel', 'Chip'];
      for (let b = 0; G.players.size < 4; b++) add(`bot${b}`, { bot: true, name: names[b] });
      G.alive = shuffle([...G.players.values()]);
      G.counts = []; for (let n = G.alive.length; n > 1; n = Math.ceil(n / 2)) G.counts.push(n); G.counts.push(1);
      G.r = 0; G.of = G.counts.length - 1;
      // the lobby's names make way for the strip of everyone
      const old = P.grid; P.grid = null;
      if (old) gsap.to(old, { opacity: 0, y: -16, duration: 0.35, onComplete: () => old.remove() });
      pairUp();
      standing();
      gsap.fromTo(P.strip, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, delay: 0.2 });
      later(380, () => { ladder(); play(G.cur); });
    }
    // the next round's pairs (one sits out when the count is odd)
    function pairUp() {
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
    }
    function play(list, again = false) {
      const ms = again ? REPICK : PICK;
      G.phase = 'pick'; G.play = list;
      list.forEach((m) => { m.pa = null; m.pb = null; });
      P.lab.textContent = G.final ? 'FINALEN · BEST AV TRE' : `RUNDE ${G.r + 1} AV ${G.of} · ${list.length} ${list.length === 1 ? 'KAMP' : 'KAMPER'}`;
      gsap.fromTo(P.lab, { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.4 });
      grid(list);
      stripLabel([...G.players.values()].filter((p) => p.out < 0).length, G.players.size);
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
      clockOff('Avsløring');
      let outs = 0;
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
          outs++;
        }
        reveal(m, w, G.final || list.length === 1);
        return [m.mid, m.pa, m.pb, w, m.sa, m.sb, m.done ? 1 : 0];
      });
      send({ type: 'mc-result', r: G.r + 1, final: G.final ? 1 : 0, res });
      const alive = [...G.players.values()].filter((p) => p.out < 0).length;
      later(2300, () => {
        clockOff(outs ? `${outs} ute` : 'Uavgjort');
        stripLabel(alive, G.players.size);
        if (P.stripLab) gsap.fromTo(P.stripLab, { opacity: 0.2 }, { opacity: 1, duration: 0.4 });
      });
      later(REVEAL, () => {
        const rest = list.filter((m) => !m.done);
        if (rest.length) return play(rest, true);
        G.alive = G.cur.map((m) => m.w).concat(G.bye ? [G.bye] : []);
        G.r++;
        if (G.alive.length <= 1) return finish();
        advance();
      });
    }
    // the bracket moves on: the cards drop away, winners lift off as tokens and glide to their seats
    // in the next round's cards, and the new cards build under them
    function advance() {
      const old = G.cur, oldGrid = P.grid, bye = G.bye;
      const from = new Map();
      old.forEach((m) => { if (m.ui && m.w) from.set(m.w.id, { x: m.w === m.a ? m.ui.ax : m.ui.bx, y: m.ui.cy, r: m.ui.r }); });
      if (bye) { const c = P.chips?.get(bye.id); if (c) from.set(bye.id, { x: c.x + c.w / 2, y: c.y + c.h / 2, r: c.h / 2 - 5 }); }
      pairUp();
      const cs = cells(G.cur.length);
      const tl = keep(gsap.timeline());
      // 1. the old cards drop and fade, one after another
      old.forEach((m, i) => { if (m.ui) tl.to(m.ui.g, { opacity: 0, y: 26, scale: 0.94, svgOrigin: so(m.ui.c.x + m.ui.c.w / 2, m.ui.c.y + m.ui.c.h / 2), duration: 0.35, ease: 'power2.in' }, 0.25 + i * 0.03); });
      tl.call(() => oldGrid?.remove(), null, 0.9);
      // 2. tokens: each winner (and the one who sat out) rises, glides to the new seat, lands
      // (a flying overlay: a token lifts out of its seat or chip and lands in another, so it touches
      // what it leaves and where it lands by design; not part of the layout)
      const layer = D.g(svg, { 'data-bg': '', 'data-picture': '' });
      const B = 20; // tokens are drawn at this radius and scaled to each end
      G.cur.forEach((m, i) => {
        if (!cs[i]) return;
        const u = geo(cs[i]);
        [[m.a, u.ax], [m.b, u.bx]].forEach(([p, tx]) => {
          const f = from.get(p.id) || { x: tx, y: u.cy, r: u.r };
          const tok = avatar(layer, 0, 0, B, p);
          gsap.set(tok, { x: f.x, y: f.y, scale: f.r / B, opacity: 0 });
          tl.to(tok, { opacity: 1, duration: 0.15 }, 0.05);
          tl.to(tok, { y: f.y - 30, scale: (f.r / B) * 1.2, duration: 0.35, ease: 'power2.out' }, 0.05);
          tl.to(tok, { x: tx, duration: 0.8, ease: 'power3.inOut' }, 0.45);
          tl.to(tok, { y: u.cy - 34, scale: (u.r / B) * 1.15, duration: 0.5, ease: 'power2.inOut' }, 0.45);
          tl.to(tok, { y: u.cy, scale: u.r / B, duration: 0.28, ease: 'power3.in' }, 0.95);
          tl.to(tok, { scaleX: (u.r / B) * 1.16, scaleY: (u.r / B) * 0.84, duration: 0.06 }, 1.23);
          tl.to(tok, { scaleX: u.r / B, scaleY: u.r / B, duration: 0.3, ease: 'back.out(3)' }, 1.29);
        });
      });
      // 3. the bracket's fill runs on and the new cards build under the landed tokens
      tl.call(() => ladder(true), null, 0.3);
      tl.call(() => play(G.cur), null, 1.25);
      tl.to(layer, { opacity: 0, duration: 0.35, onComplete: () => layer.remove() }, 1.55);
    }
    function finish() {
      G.phase = 'done';
      const w = G.alive[0];
      w.out = 0;
      G.r = G.counts.length - 1; ladder(true);
      P.lab.textContent = 'VINNEREN';
      clockOff('');
      memo = w?.name || null;
      send({ type: 'mc-end', winner: w && !w.bot ? w.id : '', name: w?.name || '', of: G.of,
        ranks: [...G.players.values()].map((p) => [p.id, p.out]) });
      champion(w);
    }
    // the payoff: the field clears, a spotlight, the podium rises 3 → 2 → 1, a crown, the gold name
    function champion(w) {
      const tl = keep(gsap.timeline());
      const oldGrid = P.grid, strip = P.strip; P.grid = null; P.strip = null;
      if (oldGrid) tl.to(oldGrid, { opacity: 0, y: 30, duration: 0.45, ease: 'power2.in', onComplete: () => oldGrid.remove() }, 0);
      if (strip) tl.to(strip, { opacity: 0, y: 20, duration: 0.4, onComplete: () => strip.remove() }, 0.1);
      const all = [...G.players.values()];
      const second = all.find((p) => p.out === G.of);
      const thirds = G.of > 1 ? all.filter((p) => p.out === G.of - 1) : [];
      const k = K(), CX = 1050, BASE = 772;
      const dfs = svg.querySelector('defs');
      const g = D.g(svg);
      // the spotlight: a cone from above, a pool of light on the floor
      const sg = D.el('linearGradient', { id: `mc-spot-${Date.now()}`, x1: 0, y1: 0, x2: 0, y2: 1 }, dfs);
      D.el('stop', { offset: 0, 'stop-color': '#fff3d0', 'stop-opacity': 0.42 }, sg);
      D.el('stop', { offset: 1, 'stop-color': '#ffd23f', 'stop-opacity': 0.05 }, sg);
      const spot = D.g(g, { 'data-bg': '', opacity: 0 });
      D.p(spot, `M${CX - 36} 0 L${CX + 36} 0 L${CX + 210} ${BASE} L${CX - 210} ${BASE} Z`, '', { style: `fill: url(#${sg.id}); stroke: none` });
      D.el('ellipse', { cx: CX, cy: BASE, rx: 330, ry: 34, style: `fill: ${k.flash}` }, spot);
      tl.to(spot, { opacity: 1, duration: 0.7, ease: 'power2.out' }, 0.35);
      tl.to(spot, { opacity: 0.78, duration: 1.6, yoyo: true, repeat: -1, ease: 'sine.inOut' }, 1.1);
      floor(g, CX, BASE + 6, 320);
      // the podium: three lit blocks that rise out of the floor
      const clip = D.el('clipPath', { id: `mc-clip-${Date.now()}` }, dfs);
      D.el('rect', { x: 600, y: 0, width: 900, height: BASE + 2 }, clip);
      const pod = D.g(g, { 'clip-path': `url(#${clip.id})` });
      const spots = [
        { p: second, place: 2, x: 770, w: 172, top: 616 },
        { p: w, place: 1, x: 964, w: 172, top: 556 },
        { p: thirds[0], extra: thirds[1], place: 3, x: 1158, w: 172, top: 656 },
      ];
      let crownAt = null;
      [2, 0, 1].forEach((j, n) => {
        const s = spots[j];
        if (!s.p) return;
        const bg = D.g(pod, { 'data-unit': '' });
        const col = MEDAL[s.place - 1], ax = s.x + s.w / 2, ay = s.top - 50, ar = s.place === 1 ? 38 : 30;
        D.el('rect', { x: s.x, y: s.top, width: s.w, height: BASE - s.top + 20, rx: 10, style: `fill: ${L(col)}; stroke: ${INK}`, 'stroke-width': 3 }, bg);
        D.el('rect', { x: s.x + s.w * 0.1, y: s.top + 8, width: s.w * 0.16, height: BASE - s.top - 8, rx: 6, style: 'fill: #fff; opacity: .22' }, bg);
        D.el('rect', { x: s.x - 6, y: s.top - 8, width: s.w + 12, height: 14, rx: 7, style: `fill: ${L(shade(col, -0.3))}; stroke: ${INK}`, 'stroke-width': 3 }, bg);
        const nm = s.extra ? `${s.p.name.slice(0, 7)} · ${s.extra.name.slice(0, 7)}` : s.p.name.slice(0, 14);
        const fs = Math.min(24, Math.floor((s.w - 20) / (nm.length * 0.56)));
        const nt = D.text(bg, ax, s.top + 44, nm, 'pdn', { 'text-anchor': 'middle', style: `font: 800 ${fs}px var(--font-display); fill: ${INK}` });
        // the estimate runs short for wide names: measure and shrink to fit the step
        try { const m = nt.getComputedTextLength(); if (m > s.w - 20) nt.style.fontSize = `${Math.floor(fs * (s.w - 20) / m)}px`; } catch {}
        if (BASE - s.top > 100) D.text(bg, ax, s.top + 100, String(s.place), 'pdp', { 'text-anchor': 'middle', style: `font: 900 46px var(--font-display); fill: ${INK}; opacity: .5` });
        const av = avatar(bg, ax, ay, ar, s.p);
        const at = 0.7 + n * 0.55;
        tl.fromTo(bg, { y: BASE - s.top + 130 }, { y: 0, duration: s.place === 1 ? 0.85 : 0.6, ease: s.place === 1 ? 'back.out(1.5)' : 'back.out(1.2)' }, at);
        tl.fromTo(av, { scale: 0.5, svgOrigin: so(ax, ay) }, { scale: 1, svgOrigin: so(ax, ay), duration: 0.6, ease: 'elastic.out(1, 0.5)', immediateRender: false }, at + 0.4);
        if (s.place === 1) crownAt = { x: ax, y: ay - ar + 4, t: at + 1.0 };
        else tl.call(() => D.milestone(0.4), null, at + 0.45);
      });
      // the crown slams onto the winner
      if (crownAt) {
        const { x, y } = crownAt;
        const cr = D.g(g, { 'data-unit': '', 'data-overlap-ok': '' }); // it sits on the winner's head
        D.p(cr, `M${x - 34} ${y + 2} L${x - 40} ${y - 36} L${x - 18} ${y - 16} L${x} ${y - 44} L${x + 18} ${y - 16} L${x + 40} ${y - 36} L${x + 34} ${y + 2} Z`, '', { style: `fill: ${k.gold}; stroke: ${INK}; stroke-linejoin: round`, 'stroke-width': 3.5 });
        [[-40, -36], [0, -44], [40, -36]].forEach(([dx, dy]) => D.el('circle', { cx: x + dx, cy: y + dy, r: 5.5, style: `fill: ${PINK}; stroke: ${INK}`, 'stroke-width': 2.5 }, cr));
        D.el('rect', { x: x - 30, y: y - 9, width: 60, height: 7, rx: 3, style: 'fill: #fff; opacity: .4' }, cr);
        gsap.set(cr, { opacity: 0 });
        boom(tl, g, x, y - 18, slam(tl, cr, x, y - 18, crownAt.t, { from: 3, milestone: 1, burst: false }), { n: 30, coins: 6, spread: 260, party: true });
      }
      // the name in gold, landing hard, and the subtitle
      const t2 = (crownAt?.t || 1.8) + 0.6;
      const nm = goldText(g, CX, 262, w.name.slice(0, 16), w.name.length > 11 ? 70 : 88, { 'text-anchor': 'middle' });
      gsap.set(nm, { opacity: 0 });
      boom(tl, g, CX, 236, slam(tl, nm, CX, 236, t2, { from: 2.2, shake: g, milestone: 1.5, burst: false }), { n: 40, coins: 8, spread: 420, party: true });
      const sub = D.text(g, CX, 318, 'merget til main', 'ws', { 'text-anchor': 'middle', style: 'font: 700 26px var(--font-mono); letter-spacing: .08em; fill: var(--fg)', opacity: 0 });
      tl.fromTo(sub, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, immediateRender: false }, t2 + 0.6);
      // confetti rain over the whole field
      const rain = D.g(g, { 'data-bg': '' });
      const r = rand(11), CONF = ['#ff5a1f', '#ffd23f', '#fff3e3', PINK, '#ff9a3d', '#8fe3a2', '#c9a6ff'];
      for (let i = 0; i < 70; i++) {
        const x = 610 + r() * 880, c = D.el('rect', { x: -7, y: -4, width: 14, height: 8, rx: 2, style: `fill: ${CONF[i % CONF.length]}` }, rain);
        gsap.set(c, { x, y: -20, opacity: 0 });
        const d = 2.4 + r() * 1.8, at = t2 + 0.1 + r() * 1.6;
        tl.set(c, { opacity: 1 }, at);
        tl.to(c, { y: 800, x: x + (r() - 0.5) * 160, rotation: (r() - 0.5) * 900, duration: d, ease: 'power1.in' }, at);
        tl.to(c, { opacity: 0, duration: 0.4 }, at + d - 0.4);
      }
    }

    // ---------- steps ----------
    const stop = () => { if (G?.live && G.phase !== 'done' && G.phase !== 'idle') relaySend({ type: 'mc-end', name: '' }); };
    const reset = () => { stop(); stopTimers(); P.ladT?.kill(); P.cue?.el.remove(); svg.innerHTML = ''; delete svg.__k; litC = {}; P = {}; G = null; };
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
    return { ...s, get phase() { return G?.phase === 'done' ? 'done' : G?.phase; }, dispose() { offRelay(); stop(); stopTimers(); P.ladT?.kill(); G = null; } };
  },
};
