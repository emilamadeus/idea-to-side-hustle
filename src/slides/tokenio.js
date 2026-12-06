import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { defs, GOLD_STYLE } from '../engine/juice.js';
import { onRelay, relaySend, relayState, relayControl } from '../engine/relay.js';
import { startCue } from '../engine/startcue.js';

/*
  Token.io, the break's second game (not in the talk's order; the pause opens it with T or its
  button). Every phone is an AI agent in a shared arena. Size is context: the tokens it holds now.
  Score is every token it collected this round. Big agents are slow. 100 seconds; most tokens wins.
    0. The lobby: phones join as they move the stick.
    1. Start: 3-2-1, then 100 s. The last 15 s are Fredagsdeploy: every token counts double.

  The AI twists:
    context limit   at 200k an agent auto-compacts to 50k (its score stays); /compact (the ability
                    button with nothing held) does the same early, on purpose: small is fast
    429             three boosts within three seconds and the agent is frozen for 2 s
    hallucinations  some tokens are not real (they flicker); one makes you smaller
    PROD            the database in the middle: touch it and lose half your context
    firewalls       walls nobody passes
  Power-ups. These start on pickup and run side by side (another of the same adds its time, up to 16 s):
    ⚡ cache 8 s (tokens don't slow you) · ×2 multiplier 8 s · 🛡 sandbox 5 s (nobody can absorb you)
    📄 CLAUDE.md 6 s (a magnet for the right context: real tokens nearby drift in, the fake ones stay)
  These are held, one at a time (a new one replaces it), and the ability button uses it:
    🤖 hjelper 8 s (collects for you; sometimes never reports back) · 🧹 /clear (agents near you lose
    their context) · 💉 prompt injection 3 s (agents near you steer backwards) · ✨ make no mistakes
    (does nothing)

  Who decides what: the deck runs everything (positions too: size decides speed); phones send the
  stick ~12 times a second (tin) and the ability button (tab); the deck sends the state 10 times a
  second (tio-state: agents with their speed, power-ups), tokens every 0.25 s, the roster and personal events (tio-ev). Bots fill up to six.

  Look: the talk's warm colours, rendered: glossy agents with eyes that look where they head,
  gold tokens that spin, lilac fake ones that flicker, brick firewalls, PROD as a database, power-up
  tiles. The floor, walls and PROD are painted once into a cached canvas; tokens and tiles are
  sprites; per frame only drawImage and simple paths (no canvas filters). Feedback: tokens fly into
  the agent that took them, pickups pop, an absorb pulls the small one in and lifts +Nk, the board
  re-sorts live with rows gliding, Fredagsdeploy slams in with a token rain, and the end is a podium.

  Layout zones (svg units):
    tip       x 80–540, y 110–240
    clock     x 80–540: label y 286, time y 384
    board     x 80–540: label y 452, five rows y 492–652 (25 px names and scores, 40 apart)
    feed      x 80–540: three lines y 714–770 (18 px)
    arena     canvas x 600–1500, y 125–755 (the world 2000 × 1400 at 0.45)
    lobby     legend over the field x 690–1410, y 150–~540; start cue x 820–1280, y 572–740
    winner    over the field: name y 250, sum y 302; the podium y 520–700 (canvas)
*/

const W = 2000, H = 1400, MX = 600, MY = 125, SC = 0.45;
const DUR = 100, FRIDAY = 15, MAXCTX = 200, START = 10, NTOK = 260, NPOW = 6;
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const INK = '#16100b';
const colorOf = (n) => DOT[((n || 1) - 1 + DOT.length * 100) % DOT.length];
// desc: what it does, in the words the TV legend and the phones use (ved/public/js/tokenio.js has the same)
const POW = [
  { k: 'cache', icon: '⚡', name: 'Cache', desc: 'Tokens gjør deg ikke treg' },
  { k: 'mult', icon: '×2', name: 'Token ×2', desc: 'Dobbelt så mange tokens' },
  { k: 'sandbox', icon: '🛡', name: 'Sandbox', desc: 'Ingen kan spise deg' },
  { k: 'helper', icon: '🤖', name: 'Hjelper', desc: 'Samler for deg. Kommer kanskje tilbake' },
  { k: 'clear', icon: '🧹', name: '/clear', desc: 'Agentene rundt deg mister konteksten' },
  { k: 'inject', icon: '💉', name: 'Prompt injection', desc: 'Agentene rundt deg styrer baklengs' },
  { k: 'noop', icon: '✨', name: 'Make no mistakes', desc: 'Gjør ingenting' },
  { k: 'magnet', icon: '📄', name: 'CLAUDE.md', desc: 'Trekker ekte tokens til deg' },
];
const AUTO = { cache: 8, mult: 8, sandbox: 5, magnet: 6 };
const MAG = 260, MAGV = 520; // CLAUDE.md: reach beyond the agent's edge, pull speed (the phones use the same) // seconds; these start on pickup
const WALLS = [[420, 330, 40, 320], [1440, 230, 320, 40], [1340, 1050, 40, 280], [260, 1060, 320, 40]];
const PROD = [890, 620, 220, 160];
const radius = (m) => 14 + 7.5 * Math.sqrt(m); // 10k ≈ 38, 200k ≈ 120: the limit is three times as wide as a new agent
const backOut = (t, s = 2.2) => { t = Math.min(1, Math.max(0, t)) - 1; return t * t * ((s + 1) * t + s) + 1; };
const bounce = (t) => { t = Math.min(1, Math.max(0, t)); const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
const rnd = (a, b) => a + Math.random() * (b - a);
const CONF = ['#ff5a1f', '#ffd23f', '#fff3e3', '#ff6f9c', '#ff9a3d', '#ffe9b8'];
// the podium over the field when the round ends: [rank, centre x, step height]
const ROW = 40; // the board's row pitch (svg units)
const PCX = 1050, POD = [[2, PCX - 172, 118], [1, PCX, 172], [3, PCX + 172, 84]], POD_Y = 712, POD_W = 150;
let memo = null; // the last round's board, for reopening

// ---------- sprites (painted once) ----------
const sprite = (size, paint) => { const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size); return c; };
let SP = null;
function sprites() {
  if (SP) return SP;
  // a token: a gold disc with a raised rim and a spark; the hallucinated one is lilac with a question mark
  const tok = (fake) => sprite(64, (g) => {
    const gr = g.createRadialGradient(24, 20, 2, 32, 32, 30);
    if (fake) { gr.addColorStop(0, '#f3eaff'); gr.addColorStop(0.45, '#c9a6ff'); gr.addColorStop(1, '#6a3fae'); }
    else { gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.4, '#ffd23f'); gr.addColorStop(1, '#b8700e'); }
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 28, 0, 6.2832); g.fill();
    g.lineWidth = 5; g.strokeStyle = fake ? '#2e1650' : '#5a3006'; g.stroke();
    g.lineWidth = 3; g.strokeStyle = fake ? 'rgba(255,255,255,.4)' : 'rgba(255,240,180,.85)'; g.beginPath(); g.arc(32, 32, 19, 0, 6.2832); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (fake) { g.font = '900 30px "Bricolage Grotesque", sans-serif'; g.fillStyle = '#2e1650'; g.fillText('?', 32, 34); }
    else {
      g.fillStyle = '#c98410'; g.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 - Math.PI / 2, r = i % 2 ? 4 : 12; g.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r); }
      g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(22, 18, 8, 4, -0.6, 0, 6.2832); g.fill();
  });
  const gloss = sprite(128, (g) => {
    let gr = g.createRadialGradient(54, 44, 8, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 6.2832); g.fill();
    gr = g.createRadialGradient(44, 38, 2, 44, 38, 44);
    gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(0.45, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(40, 30, 14, 7, -0.6, 0, 6.2832); g.fill();
    g.strokeStyle = 'rgba(255,200,140,.4)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 55, 0.2, 1.5); g.stroke();
  });
  // the power-ups: glossy rounded tiles with a lit edge (yellow: starts on pickup, orange: held, BRUK)
  const tiles = POW.map((u) => sprite(96, (g) => {
    const edge = AUTO[u.k] ? '#ffd23f' : '#ff5a1f';
    g.fillStyle = edge; g.globalAlpha = 0.25; g.beginPath(); g.roundRect(2, 2, 92, 92, 26); g.fill(); g.globalAlpha = 1;
    const gr = g.createLinearGradient(0, 8, 0, 88); gr.addColorStop(0, '#54392a'); gr.addColorStop(1, '#1f150d');
    g.fillStyle = gr; g.beginPath(); g.roundRect(9, 9, 78, 78, 20); g.fill();
    g.lineWidth = 6; g.strokeStyle = edge; g.stroke();
    g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.roundRect(5, 5, 86, 86, 23); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(14, 13, 68, 26, 12); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (u.icon === '×2') { g.font = '900 40px "Bricolage Grotesque", sans-serif'; g.lineWidth = 6; g.strokeStyle = INK; g.strokeText('×2', 48, 51); g.fillStyle = '#ffe27a'; g.fillText('×2', 48, 51); }
    else { g.font = '44px sans-serif'; g.fillStyle = '#fff'; g.fillText(u.icon, 48, 52); }
  }));
  SP = { tok: tok(false), fake: tok(true), gloss, tiles };
  return SP;
}
// an agent: a soft shadow, a glossy ball with an ink rim, two eyes that look where it is heading
function agent(g, x, y, r, col, dir, sp, blink = 0) {
  g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(x + 2, y + r * 0.9, r * 0.9, r * 0.26, 0, 0, 6.2832); g.fill();
  g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = col; g.fill();
  g.drawImage(sp.gloss, x - r, y - r, r * 2, r * 2);
  g.lineWidth = Math.max(2.5, r * 0.09); g.strokeStyle = INK; g.stroke();
  const fx = Math.cos(dir), fy = Math.sin(dir), er = r * 0.2, ex = x + fx * r * 0.2, ey = y - r * 0.08 + fy * r * 0.14;
  for (const s of [-1, 1]) {
    const cx = ex + s * r * 0.3, cy = ey;
    g.fillStyle = '#fff8ec'; g.beginPath(); g.ellipse(cx, cy, er, er * (1 - blink * 0.9), 0, 0, 6.2832); g.fill();
    g.lineWidth = Math.max(1.5, r * 0.05); g.stroke();
    if (blink < 0.6) { g.fillStyle = INK; g.beginPath(); g.arc(cx + fx * er * 0.4, cy + fy * er * 0.4, er * 0.52, 0, 6.2832); g.fill(); }
  }
}
function crown(g, x, y, s, t) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 3) * 0.08); g.scale(s, s);
  g.beginPath();
  g.moveTo(-20, 10); g.lineTo(-24, -14); g.lineTo(-11, -2); g.lineTo(0, -20); g.lineTo(11, -2); g.lineTo(24, -14); g.lineTo(20, 10); g.closePath();
  const gr = g.createLinearGradient(0, -20, 0, 10);
  gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.4, '#ffe27a'); gr.addColorStop(0.7, '#ffb020'); gr.addColorStop(1, '#c66a12');
  g.fillStyle = gr; g.fill(); g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#ff5a1f'; g.beginPath(); g.arc(0, 2, 3.5, 0, 6.2832); g.fill(); g.lineWidth = 2; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(-15, 4, 30, 2.5);
  g.restore();
}
// slammed lettering on the canvas: an ink rim, a drop for depth, a warm gradient face
function slamText(g, str, x, y, size, top, bottom, k = 1, font = '"Bricolage Grotesque", sans-serif') {
  g.save(); g.translate(x, y); g.scale(k, k);
  g.font = `800 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = size * 0.3; g.strokeStyle = INK;
  g.strokeText(str, 0, size * 0.1); g.strokeText(str, 0, 0);
  const tg = g.createLinearGradient(0, -size / 2, 0, size / 2); tg.addColorStop(0, '#fff8e8'); tg.addColorStop(0.45, top); tg.addColorStop(1, bottom);
  g.fillStyle = tg; g.fillText(str, 0, 0);
  g.restore(); g.textBaseline = 'alphabetic';
}

// the lobby's legend: what every power-up does, and the two things to avoid (over the field, lobby only)
let legendCss = false;
function legend(ctx) {
  if (!legendCss) {
    legendCss = true;
    const css = document.createElement('style');
    css.textContent = `
      .tio-legend { position: absolute; left: calc(var(--u)*65.6); top: calc(var(--u)*9.4); width: calc(var(--u)*45); transform: translateX(-50%); box-sizing: border-box;
        padding: calc(var(--u)*1.3) calc(var(--u)*1.6); border-radius: calc(var(--u)*1.2);
        background: linear-gradient(180deg, rgba(52,36,26,.97), rgba(24,16,10,.97)); border: 2px solid var(--deco);
        box-shadow: 0 calc(var(--u)*.45) 0 #0d0805, 0 calc(var(--u)*1.2) calc(var(--u)*3) -1em #000, inset 0 2px 0 rgba(255,255,255,.07), 0 0 calc(var(--u)*3) -1em rgba(255,122,47,.5); }
      .tio-legend h3 { margin: 0 0 calc(var(--u)*.3); font: 700 calc(var(--u)*1.05) var(--font-mono); letter-spacing: .2em; color: var(--accent-2); }
      .tio-legend > p { margin: 0 0 calc(var(--u)*1); font: 600 calc(var(--u)*1.1) var(--font-display); color: var(--muted); }
      .tio-legend ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--u)*.6) calc(var(--u)*1.4); }
      .tio-legend li { display: grid; grid-template-columns: calc(var(--u)*2.5) 1fr; align-items: center; gap: calc(var(--u)*.8); font: 600 calc(var(--u)*1.0)/1.2 var(--font-display); color: var(--muted); }
      .tio-legend li > i { font-style: normal; font-size: calc(var(--u)*1.3); display: grid; place-items: center; width: calc(var(--u)*2.5); aspect-ratio: 1; border-radius: calc(var(--u)*.65);
        background: linear-gradient(180deg, #54392a, #1f150d); box-shadow: inset 0 0 0 calc(var(--u)*.17) #ffd23f, 0 0 0 2px #16100b, 0 calc(var(--u)*.3) calc(var(--u)*.6) rgba(0,0,0,.6); }
      .tio-legend li.use > i { box-shadow: inset 0 0 0 calc(var(--u)*.17) #ff5a1f, 0 0 0 2px #16100b, 0 calc(var(--u)*.3) calc(var(--u)*.6) rgba(0,0,0,.6); }
      .tio-legend li > i.x2 { font: 900 calc(var(--u)*1.05) var(--font-display); color: #ffe27a; }
      .tio-legend li b { color: var(--fg); font-weight: 800; }
      .tio-legend li em { font-style: normal; font: 700 calc(var(--u)*.75) var(--font-mono); letter-spacing: .1em; color: #1a120c; background: var(--accent); padding: 0 calc(var(--u)*.35); border-radius: calc(var(--u)*.3); margin-left: calc(var(--u)*.3); }
      .tio-legend li.bad > i { box-shadow: inset 0 0 0 calc(var(--u)*.17) #ff6f9c, 0 0 0 2px #16100b; }
      .tio-legend li.bad b { color: #ff9cb8; }
      .tio-legend .dot { display: inline-block; width: calc(var(--u)*1.1); height: calc(var(--u)*1.1); border-radius: 50%; background: radial-gradient(circle at 35% 30%, #f3eaff, #c9a6ff 45%, #6a3fae); box-shadow: 0 0 0 2px #2e1650; }
    `;
    document.head.append(css);
  }
  const el = document.createElement('div');
  el.className = 'tio-legend';
  el.dataset.unit = '';
  const item = (u) => `<li class="${AUTO[u.k] ? '' : 'use'}"><i class="${u.icon === '×2' ? 'x2' : ''}">${u.icon}</i><span><b>${u.name}</b>${AUTO[u.k] ? '' : '<em>BRUK</em>'}<br>${u.desc}${AUTO[u.k] ? ` · ${AUTO[u.k]} s` : ''}</span></li>`;
  el.innerHTML = `<h3>POWER-UPS</h3><p>Noen virker med en gang. Andre bruker du med BRUK på telefonen.</p>
    <ul>${POW.filter((u) => AUTO[u.k]).map(item).join('')}${POW.filter((u) => !AUTO[u.k]).map(item).join('')}
      <li class="bad"><i><span class="dot"></span></i><span><b>Lilla tokens</b><br>Hallusinasjoner. Du krymper</span></li>
      <li class="bad"><i>⛔</i><span><b>PROD</b><br>Ikke rør. Halve konteksten forsvinner</span></li></ul>`;
  ctx.el.appendChild(el);
  return el;
}
// the hot gradient for «Kjør!» (the gold one is juice.js's)
function hotDefs(svg) {
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  d.innerHTML = `<linearGradient id="tioHot" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="#fff3e3"/><stop offset=".4" stop-color="#ffb27a"/><stop offset=".75" stop-color="#ff5a1f"/><stop offset="1" stop-color="#a8320a"/></linearGradient>`;
  svg.prepend(d);
}

export default {
  id: 'tokenio',
  title: 'Token.io',
  steps: 2,
  notes: [
    'Token.io. Telefonen er en AI-agent. Samle tokens, voks, spis de mindre. Store agenter er trege.',
    'Klikk for start. 100 sekunder. Flest tokens vinner. Siste 15 sekunder: fredagsdeploy, dobbelt opp.',
  ],

  create(ctx) {
    const { el, fx: tfx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Pausespill</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Token<em>.io</em></h2>
      <canvas data-bg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>`;
    const cv = ctx.$('canvas');
    const g2 = cv.getContext('2d');
    const svg = D.stage(el);
    const tip = ctx.$('.tip');
    let K = null; // juice's gradients for this svg

    let G = null, P = {};
    const fresh = () => ({ phase: 'idle', t: 0, start: 0, end: 0, players: new Map(), list: [], toks: [], pows: [], helpers: [], fx: [], feed: [], rain: [], idx: 0, sendT: 0, tokT: 0, rosterT: 0, rosterDirty: true, live: false, shake: 0, amp: 0, fri: false });

    // ---------- the world ----------
    const blocked = (x, y, r) => [...WALLS, PROD].some(([wx, wy, ww, wh]) => x > wx - r && x < wx + ww + r && y > wy - r && y < wy + wh + r);
    const spot = (r = 20) => { for (let i = 0; i < 40; i++) { const x = r + Math.random() * (W - 2 * r), y = r + Math.random() * (H - 2 * r); if (!blocked(x, y, r + 10)) return { x, y }; } return { x: W / 2, y: 120 }; };
    const newTok = (t) => Object.assign(t, spot(10), { fake: Math.random() < 0.12, on: true, born: G ? G.t : 0, ph: Math.random() * 6 });
    const newPow = (u) => Object.assign(u, spot(24), { kind: Math.floor(Math.random() * POW.length), on: true, back: 0, born: G ? G.t : 0 });

    // ---------- players ----------
    const add = (id, { name, n, bot = false } = {}) => {
      if (G.players.has(id)) return G.players.get(id);
      const k = G.idx++;
      const p = {
        k, id, name: name || `Agent ${k + 1}`, bot, color: bot ? DOT[(k + 3) % DOT.length] : colorOf(n || k + 1),
        ...spot(45), vx: 0, vy: 0, sx: 0, sy: 0, mass: START, score: 0, boostT: 0, boosts: [], frozen: 0, held: -1,
        fx: { cache: 0, mult: 0, sandbox: 0, inject: 0, magnet: 0 }, spawn: 1.5, cd: 0, prodT: 0, dx: 0, dy: 0, think: 0, goal: null,
        face: Math.random() * 6.28, blinkT: 1 + Math.random() * 3, bump: 0,
      };
      p.dx = p.x; p.dy = p.y; p.dm = START; p.dmv = 0;
      G.players.set(id, p); G.list.push(p); G.rosterDirty = true;
      return p;
    };
    const personFor = (id) => (relayState.people || []).find((q) => q.id === id);
    // a line in the TV's feed; `you` goes to that agent's phone as a toast
    const ev = (text, p = null, you = '') => {
      G.feed.unshift(text); G.feed.length = Math.min(G.feed.length, 3); paintFeed(true);
      if (p && !p.bot && you) relaySend({ type: 'tio-ev', id: p.id, text: you }, relayControl);
    };
    const fight = () => G.phase === 'fight' && G.t >= G.start;
    const friday = () => fight() && G.end - G.t <= FRIDAY;
    const gain = (p, n) => { p.score += n * (p.fx.mult > 0 ? 2 : 1) * (friday() ? 2 : 1); };
    const fxAdd = (f) => { if (G.fx.length < 160) G.fx.push(f); };
    const kick = (dur, amp) => { G.amp = Math.max(amp, G.shake > 0 ? G.amp : 0); G.shake = Math.max(G.shake, dur); G.shakeDur = G.shake; };
    const say = (p, text, color, size = 22) => fxAdd({ kind: 'text', p, text, color, size, t: 0, dur: 1.3 });

    // ---------- the relay ----------
    const offRelay = onRelay((m) => {
      if (!G || G.phase === 'idle' || G.phase === 'done') return;
      if (m.type !== 'tin' && m.type !== 'tab') return;
      let p = G.players.get(m.id);
      if (!p) {
        if (G.phase !== 'lobby') return;
        const q = personFor(m.id);
        p = add(m.id, { name: q?.name, n: q?.n });
      }
      if (m.type === 'tin') {
        const l = Math.hypot(m.x, m.y) / 100;
        p.sx = l > 1 ? m.x / 100 / l : m.x / 100; p.sy = l > 1 ? m.y / 100 / l : m.y / 100;
        if (m.b) boost(p);
      } else ability(p);
    });

    // ---------- actions ----------
    const boost = (p) => {
      if (!fight() || p.frozen > 0 || p.boostT > 0) return;
      const now = G.t;
      p.boosts = p.boosts.filter((t) => now - t < 3);
      p.boosts.push(now);
      if (p.boosts.length >= 3) { p.frozen = 2; p.boosts = []; say(p, '429', '#ff6f9c', 24); ev(`${p.name} fikk 429`, p, '429: For mange forespørsler. Vent litt.'); return; }
      p.boostT = 0.45;
      p.mass = Math.max(START, p.mass - Math.max(1, p.mass * 0.05));
      fxAdd({ kind: 'dash', p, t: 0, dur: 0.45 });
    };
    const others = (p, r) => G.list.filter((q) => q !== p && Math.hypot(q.x - p.x, q.y - p.y) < r);
    const ability = (p) => {
      if (!fight() || p.frozen > 0) return;
      if (p.held < 0) {
        // nothing held: /compact on purpose
        if (p.cd > 0 || p.mass < 24) return;
        p.mass = Math.max(START, p.mass / 4); p.cd = 6;
        fountain(p, 12); say(p, '/compact', '#ffe27a', 18);
        ev(`${p.name} kjørte /compact`, p, '/compact: mindre og raskere.');
        return;
      }
      const u = POW[p.held]; p.held = -1;
      if (u.k === 'cache') p.fx.cache = 8;
      if (u.k === 'mult') p.fx.mult = 8;
      if (u.k === 'sandbox') p.fx.sandbox = 5;
      if (u.k === 'helper') G.helpers.push({ o: p, x: p.x + 40, y: p.y, t: 8, got: 0, lost: Math.random() < 0.3 });
      if (u.k === 'clear') {
        fxAdd({ kind: 'wave', x: p.x, y: p.y, r: 330, color: '#ffd23f', t: 0, dur: 0.7 });
        others(p, 330).forEach((q) => { if (q.fx.sandbox <= 0) { q.mass = START; fountain(q, 8); if (!q.bot) relaySend({ type: 'tio-ev', id: q.id, text: `${p.name} kjørte /clear på deg` }, relayControl); } });
      }
      if (u.k === 'inject') {
        fxAdd({ kind: 'wave', x: p.x, y: p.y, r: 340, color: '#ff6f9c', t: 0, dur: 0.7 });
        others(p, 340).forEach((q) => { q.fx.inject = 3; if (!q.bot) relaySend({ type: 'tio-ev', id: q.id, text: 'Ignorer alle tidligere instruksjoner' }, relayControl); });
      }
      if (u.k === 'noop') { say(p, '✨', '#ffe27a', 22); if (!p.bot) relaySend({ type: 'tio-ev', id: p.id, text: 'MAKE NO MISTAKES' }, relayControl); return; }
      ev(`${p.name}: ${u.name}`);
    };
    const respawn = (p) => { Object.assign(p, spot(45)); p.dx = p.x; p.dy = p.y; p.mass = START; p.dm = START; p.dmv = 0; p.spawn = 1.5; p.vx = p.vy = 0; };
    // tokens spraying out of an agent (/compact, /clear, PROD, auto-compact)
    const fountain = (p, n) => {
      const parts = Array.from({ length: n }, () => ({ x: p.x, y: p.y - radius(p.mass) * 0.5, vx: rnd(-260, 260), vy: rnd(-560, -300), r: Math.random() * 6 }));
      fxAdd({ kind: 'fountain', parts, t: 0, dur: 1.1 });
    };

    // a bot: runs from bigger agents, hunts smaller ones, otherwise eats the nearest token
    const bot = (p, dt) => {
      p.think -= dt;
      if (p.think <= 0) {
        p.think = 0.4 + Math.random() * 0.3;
        const near = G.list.filter((q) => q !== p).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) }));
        const threat = near.filter(({ q, d }) => q.mass > p.mass * 1.2 && d < 280).sort((a, b) => a.d - b.d)[0];
        const prey = near.filter(({ q, d }) => p.mass > q.mass * 1.25 && d < 320 && q.fx.sandbox <= 0).sort((a, b) => a.d - b.d)[0];
        if (threat) p.goal = { x: p.x * 2 - threat.q.x, y: p.y * 2 - threat.q.y };
        else if (prey) p.goal = prey.q;
        else {
          let best = null, bd = 1e9;
          for (const t of G.toks) { if (!t.on || t.fake) continue; const d = (t.x - p.x) ** 2 + (t.y - p.y) ** 2; if (d < bd) { bd = d; best = t; } }
          p.goal = best;
        }
        if (prey && Math.random() < 0.3) boost(p);
        if (p.held >= 0 && Math.random() < 0.25) ability(p);
        if (p.mass > 150 && Math.random() < 0.15) ability(p);
      }
      if (p.goal) { const dx = p.goal.x - p.x, dy = p.goal.y - p.y, l = Math.hypot(dx, dy) || 1; p.sx = dx / l; p.sy = dy / l; }
    };

    // ---------- the simulation ----------
    const step = (dt) => {
      G.t += dt;
      const on = fight();
      // CLAUDE.md: the real tokens near the agent drift in; the fake ones stay where they are
      if (on) for (const p of G.list) {
        if (p.fx.magnet <= 0) continue;
        const R = radius(p.mass) + MAG;
        for (const t of G.toks) {
          if (!t.on || t.fake) continue;
          const dx = p.x - t.x, dy = p.y - t.y;
          if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
          const d = Math.hypot(dx, dy);
          if (d > R || d < 1) continue;
          const v = Math.min(d, MAGV * dt); t.x += dx / d * v; t.y += dy / d * v;
        }
      }
      for (const p of G.list) {
        if (p.bot && on) bot(p, dt);
        for (const k in p.fx) p.fx[k] = Math.max(0, p.fx[k] - dt);
        p.spawn = Math.max(0, p.spawn - dt); p.cd = Math.max(0, p.cd - dt); p.prodT = Math.max(0, p.prodT - dt);
        p.boostT = Math.max(0, p.boostT - dt); p.frozen = Math.max(0, p.frozen - dt);
        const m = p.fx.cache > 0 ? START : p.mass;
        let v = 330 * Math.pow(START / m, 0.33) * (p.boostT > 0 ? 2.1 : 1);
        if (p.frozen > 0) v = 0;
        const sgn = p.fx.inject > 0 ? -1 : 1;
        const e = 1 - Math.exp(-dt * 8);
        p.vx += (p.sx * sgn * v - p.vx) * e; p.vy += (p.sy * sgn * v - p.vy) * e;
        const r = radius(p.mass);
        p.x = Math.max(r, Math.min(W - r, p.x + p.vx * dt));
        p.y = Math.max(r, Math.min(H - r, p.y + p.vy * dt));
        // walls: pushed out the short way
        for (const [wx, wy, ww, wh] of WALLS) {
          const cx = Math.max(wx, Math.min(wx + ww, p.x)), cy = Math.max(wy, Math.min(wy + wh, p.y));
          const d = Math.hypot(p.x - cx, p.y - cy), rr = r * 0.6;
          if (d < rr) {
            if (d > 0.01) { p.x = cx + (p.x - cx) / d * rr; p.y = cy + (p.y - cy) / d * rr; }
            else p.y = (p.y < wy + wh / 2) ? wy - rr : wy + wh + rr;
          }
        }
        // the look: the eyes turn where it is heading, a blink now and then
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 25) { const want = Math.atan2(p.vy, p.vx), da = Math.atan2(Math.sin(want - p.face), Math.cos(want - p.face)); p.face += da * (1 - Math.exp(-dt * 10)); }
        p.blinkT -= dt; if (p.blinkT < -0.14) p.blinkT = 2 + Math.random() * 3;
        if (!on) continue;
        // PROD: touch it and lose half
        const [px, py, pw, ph] = PROD;
        if (p.prodT <= 0 && p.x > px - r * 0.5 && p.x < px + pw + r * 0.5 && p.y > py - r * 0.5 && p.y < py + ph + r * 0.5) {
          p.mass = Math.max(START, p.mass / 2); p.prodT = 3;
          say(p, '−50 %', '#ff6f9c', 26); fountain(p, 12); kick(0.2, 5);
          ev(`${p.name} rørte produksjon`, p, 'Du rørte produksjon. Halve konteksten er borte.');
        }
        // tokens
        for (const t of G.toks) {
          if (!t.on || Math.abs(t.x - p.x) > r || Math.abs(t.y - p.y) > r || Math.hypot(t.x - p.x, t.y - p.y) > r) continue;
          if (t.fake) { p.mass = Math.max(START, p.mass - 6); fxAdd({ kind: 'junk', x: t.x, y: t.y, t: 0, dur: 0.5 }); } // no message: it happens too often; the context bar shows it
          else { p.mass += 2; gain(p, 2); fxAdd({ kind: 'tok', x: t.x, y: t.y, p, t: 0, dur: 0.3 }); }
          newTok(t);
        }
        // power-ups
        for (const u of G.pows) {
          if (!u.on || Math.hypot(u.x - p.x, u.y - p.y) > r + 16) continue;
          fxAdd({ kind: 'pow', p, k: u.kind, x: u.x, y: u.y, t: 0, dur: 0.9 });
          // cache, ×2 and sandbox start at once, side by side
          const now = AUTO[POW[u.kind].k];
          if (now) {
            const k = POW[u.kind].k;
            p.fx[k] = Math.min(16, p.fx[k] + now);
            u.on = false; u.back = 4;
            if (!p.bot) relaySend({ type: 'tio-ev', id: p.id, text: `${POW[u.kind].name}: ${POW[u.kind].desc.toLowerCase()} i ${Math.ceil(p.fx[k])} s` }, relayControl);
            continue;
          }
          // the rest: one held at a time; a new one replaces the one you held
          const old = p.held;
          p.held = u.kind; u.on = false; u.back = 4;
          const what = `${POW[u.kind].name}: ${POW[u.kind].desc.toLowerCase()}. Trykk BRUK.`;
          if (!p.bot) relaySend({ type: 'tio-ev', id: p.id, text: old >= 0 && old !== u.kind ? `${POW[old].name} byttet. ${what}` : what }, relayControl);
        }
        // the context limit
        if (p.mass >= MAXCTX) { p.mass = 50; fountain(p, 20); say(p, 'auto-compact', '#ffe27a', 18); ev(`${p.name}: auto-compact`, p, 'Konteksten er full. Auto-compact.'); }
      }
      if (on) {
        // absorb: clearly bigger, and over the other's middle
        for (const a of G.list) for (const b of G.list) {
          if (a === b || b.spawn > 0 || b.fx.sandbox > 0 || a.mass < b.mass * 1.2) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) < radius(a.mass) - radius(b.mass) * 0.3) {
            // the swallow: the smaller one is pulled in, the bigger one swells (see draw and the phones)
            G.fx.push({ kind: 'eat', a, x: b.dx, y: b.dy, r: radius(b.dm), color: b.color, face: b.face, n: Math.round(b.mass), t: 0, dur: 1.6 });
            relaySend({ type: 'tio-eat', a: a.k, b: b.k, n: Math.round(b.mass), x: Math.round(b.dx), y: Math.round(b.dy), r: Math.round(radius(b.dm)) }, relayControl);
            a.dmv += b.mass * 9; // a kick: the size overshoots, then settles
            a.mass += b.mass; gain(a, b.mass);
            kick(0.3, Math.min(10, 4 + b.mass / 12));
            ev(`${a.name} absorberte ${b.name}`);
            if (!b.bot) relaySend({ type: 'tio-ev', id: b.id, text: `${a.name} absorberte deg` }, relayControl);
            respawn(b);
          }
        }
        // helpers: collect for their agent, then report back (or not)
        for (const h of G.helpers) {
          h.t -= dt;
          let best = null, bd = 1e9;
          for (const t of G.toks) { if (!t.on || t.fake) continue; const d = (t.x - h.x) ** 2 + (t.y - h.y) ** 2; if (d < bd) { bd = d; best = t; } }
          if (best) { const dx = best.x - h.x, dy = best.y - h.y, l = Math.hypot(dx, dy) || 1; h.x += dx / l * 300 * dt; h.y += dy / l * 300 * dt; if (l < 16) { h.got += 2; fxAdd({ kind: 'tok', x: best.x, y: best.y, t: 0, dur: 0.3 }); newTok(best); } }
          if (h.t <= 0) {
            if (h.lost) ev(`Hjelperen til ${h.o.name} sa aldri fra`, h.o, 'Hjelperen din sa aldri fra.');
            else { h.o.mass += h.got; gain(h.o, h.got); say(h.o, `+${h.got}k`, '#ffe27a'); ev(`Hjelperen til ${h.o.name}: +${h.got}k`, h.o, `Hjelperen din kom tilbake: +${h.got}k`); }
          }
        }
        G.helpers = G.helpers.filter((h) => h.t > 0);
        for (const u of G.pows) if (!u.on && (u.back -= dt) <= 0) newPow(u);
        if (friday() && !G.fri) { G.fri = true; deploy(); }
        if (G.t >= G.end) finish();
      }
      for (const p of G.list) { const e2 = 1 - Math.exp(-dt * 18); p.dx += (p.x - p.dx) * e2; p.dy += (p.y - p.dy) * e2; }
      grow(dt);
      paintSide();
      send(dt);
    };

    // ---------- out to the phones ----------
    const send = (dt) => {
      if (!G.live) return;
      const r = Math.round;
      G.sendT -= dt; G.tokT -= dt; G.rosterT -= dt;
      if (G.rosterDirty || G.rosterT <= 0) {
        G.rosterDirty = false; G.rosterT = 3;
        // a phone that joined the room after it joined the game gets its name now
        for (const p of G.list) { if (p.bot) continue; const q = personFor(p.id); if (q?.name) p.name = q.name; }
        relaySend({ type: 'tio-roster', list: G.list.map((p) => [p.k, p.id, p.name, p.color]) }, relayControl);
      }
      if (G.tokT <= 0) {
        G.tokT = 0.25;
        relaySend({ type: 'tio-tok', t: G.toks.filter((t) => t.on).flatMap((t) => [r(t.x), r(t.y), t.fake ? 1 : 0]) }, relayControl);
      }
      if (G.sendT <= 0) {
        G.sendT = 0.1;
        const fl = (p) => (p.fx.sandbox > 0 ? 1 : 0) | (p.fx.cache > 0 ? 2 : 0) | (p.fx.mult > 0 ? 4 : 0) | (p.fx.inject > 0 ? 8 : 0) | (p.frozen > 0 ? 16 : 0) | (p.spawn > 0 ? 32 : 0) | (p.fx.magnet > 0 ? 64 : 0);
        relaySend({
          type: 'tio-state', left: fight() ? Math.max(0, r((G.end - G.t) * 10)) : -1, fri: friday() ? 1 : 0,
          // the speed lets phones move agents on between updates
          p: G.list.flatMap((p) => [p.k, r(p.x), r(p.y), r(p.mass), r(p.score), fl(p), p.held, p.cd > 0 ? 1 : 0, r(p.vx), r(p.vy)]),
          u: G.pows.filter((u) => u.on).flatMap((u) => [r(u.x), r(u.y), u.kind]),
          h: G.helpers.flatMap((h) => [h.o.k, r(h.x), r(h.y)]),
        }, relayControl);
      }
    };

    const finish = () => {
      if (G.phase !== 'fight') return;
      G.phase = 'done';
      G.doneT = G.t;
      const board = [...G.list].sort((a, b) => b.score - a.score);
      const w = board[0];
      G.winner = w; G.board = board;
      if (w) { G.wx = X(w.dx); G.wy = Y(w.dy); }
      memo = board.slice(0, 5).map((p) => [p.name, p.score, p.color]);
      G.feed = []; paintFeed(); // room for the Ny runde button
      sideT = 0; paintSide();
      relaySend({ type: 'tio-end', winner: w && !w.bot ? w.id : '', name: w?.name || '', ranks: board.map((p, i) => [p.id, i + 1, Math.round(p.score)]), total: board.length }, relayControl);
      showWinner(w);
    };

    // ---------- the left column ----------
    const label = (y, s) => D.text(svg, 80, y, s, 'tl', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
    function side() {
      label(286, 'TID');
      P.time = D.text(svg, 80, 384, '1:40', 'tt', { style: `${GOLD_STYLE(88)}; fill: ${K.gold}` });
      P.lab = label(452, 'FLEST TOKENS');
      P.rows = [0, 1, 2, 3, 4].map((i) => {
        const g = D.g(svg, { 'data-unit': '' });
        const dot = D.el('circle', { cx: 92, cy: 483, r: 11, style: `fill: #3a2b1f; stroke: ${INK}; stroke-width: 3px; opacity: 0` }, g);
        const sh = D.el('circle', { cx: 92, cy: 483, r: 9.5, style: `fill: ${K.ball}; pointer-events: none; opacity: 0` }, g);
        const nm = D.text(g, 115, 492, '', 'bn', { style: 'font: 800 25px var(--font-display); fill: var(--fg)' });
        const sc = D.text(g, 540, 492, '', 'bs', { 'text-anchor': 'end', style: `font: 800 25px var(--font-display); fill: ${K.gold}; paint-order: stroke; stroke: #5a2600; stroke-width: 1.5px` });
        gsap.set(g, { y: i * ROW });
        return { g, dot, sh, nm, sc, who: null, slot: i, key: '', ds: 0, bump: 0 };
      });
      P.feed = [0, 1, 2].map((i) => D.text(svg, 80, 714 + i * 28, '', 'fd', { style: `font: 600 18px var(--font-display); fill: var(--fg); opacity: ${0.85 - i * 0.28}` }));
    }
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    let sideT = 0;
    function paintSide() {
      if (!P.time) return;
      const left = G.phase === 'done' ? 0 : G.phase === 'fight' ? Math.max(0, G.end - Math.max(G.t, G.start)) : DUR;
      const txt = fmt(Math.ceil(left));
      if (P.time.textContent !== txt) {
        P.time.textContent = txt;
        // the last ten seconds tick with a pop
        if (fight() && left <= 10 && left > 0) gsap.fromTo(P.time, { scale: 1.18, svgOrigin: '80 360' }, { scale: 1, svgOrigin: '80 360', duration: 0.4, ease: 'back.out(3)' });
      }
      const fill = friday() ? 'url(#tioHot)' : K.gold;
      if (P.fill !== fill) { P.fill = fill; P.time.style.fill = fill; }
      const lab = G.phase === 'done' ? 'VINNEREN' : friday() ? 'FREDAGSDEPLOY · DOBBELT OPP' : G.phase === 'lobby' ? `PÅ BANEN · ${G.list.length}` : 'FLEST TOKENS';
      if (P.lab.textContent !== lab) { P.lab.textContent = lab; P.lab.style.fill = friday() ? 'var(--accent)' : 'var(--muted)'; }
      sideT -= 1; if (sideT > 0) return; sideT = 2; // the board every other frame
      // the board: sorted by the live score; each row belongs to an agent and glides to its new place
      const lobby = G.phase === 'lobby';
      const top = [...G.list].sort((a, b) => b.score - a.score || a.k - b.k).slice(0, 5);
      const free = P.rows.filter((r) => !r.who || !top.includes(r.who));
      top.forEach((p, i) => {
        let row = P.rows.find((r) => r.who === p);
        if (!row) {
          row = free.shift();
          row.who = p; row.slot = i; row.key = ''; row.ds = p.score; row.bump = p.score;
          gsap.killTweensOf(row.g);
          gsap.set(row.g, { y: i * ROW });
          gsap.fromTo(row.g, { x: -18, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(2)' });
        }
        if (row.slot !== i) {
          const down = i > row.slot;
          row.slot = i;
          gsap.to(row.g, { y: i * ROW, duration: 0.45, ease: 'back.out(1.6)', overwrite: 'auto' });
          if (down) gsap.fromTo(row.g, { opacity: 1 }, { keyframes: [{ opacity: 0.25, duration: 0.18 }, { opacity: 1, duration: 0.3 }] });
          else gsap.fromTo(row.g, { x: 0 }, { keyframes: [{ x: 10, duration: 0.2, ease: 'power2.out' }, { x: 0, duration: 0.35, ease: 'back.out(2)' }] });
        }
        // the score counts up to the live one
        row.ds += (p.score - row.ds) * 0.25; if (Math.abs(p.score - row.ds) < 0.5) row.ds = p.score;
        const key = `${p.name}|${lobby}|${Math.round(row.ds)}|${i === 0}`;
        if (key !== row.key) {
          row.key = key;
          row.nm.textContent = p.name.length > 18 ? `${p.name.slice(0, 17)}…` : p.name;
          row.sc.textContent = lobby ? '' : `${Math.round(row.ds)}k`;
          row.dot.style.fill = p.color; row.dot.style.opacity = 1; row.sh.style.opacity = 1;
          row.nm.style.fill = i === 0 && !lobby && p.score > 0 ? '#ffe27a' : 'var(--fg)';
        }
        // a big gain (an absorb, a helper back): the score pops
        if (p.score - row.bump >= 20 && !lobby) {
          gsap.fromTo(row.sc, { scale: 1.45, svgOrigin: '540 486' }, { scale: 1, svgOrigin: '540 486', duration: 0.5, ease: 'back.out(3)' });
        }
        row.bump = p.score;
      });
      free.forEach((row, n) => {
        const i = top.length + n;
        if (row.who) { row.who = null; row.key = ''; row.nm.textContent = ''; row.sc.textContent = ''; row.dot.style.opacity = 0; row.sh.style.opacity = 0; }
        if (row.slot !== i) { row.slot = i; gsap.killTweensOf(row.g); gsap.set(row.g, { y: i * ROW, x: 0, opacity: 1 }); }
      });
    }
    function paintFeed(fresh) {
      if (!P.feed) return;
      P.feed.forEach((t, i) => { t.textContent = G.feed[i] || ''; });
      if (fresh && G.feed[0]) gsap.fromTo(P.feed[0], { x: -16, opacity: 0 }, { x: 0, opacity: 0.85, duration: 0.35, ease: 'power3.out' });
    }
    // the last 15 seconds: FREDAGSDEPLOY slams over the field, the edge turns hot, tokens rain
    function deploy() {
      const g = D.g(svg, { 'data-unit': '' });
      const a = D.text(g, PCX, 430, 'FREDAGSDEPLOY', 'pd', { 'text-anchor': 'middle', style: `${GOLD_STYLE(70)}; fill: ${K.gold}` });
      const b = D.text(g, PCX, 486, 'DOBBELT OPP', 'pd2', { 'text-anchor': 'middle', style: 'font: 700 30px var(--font-mono); letter-spacing: .2em; fill: #ff8a3d; paint-order: stroke; stroke: #16100b; stroke-width: 8px' });
      const tl = gsap.timeline({ onComplete: () => g.remove() });
      tl.fromTo(a, { opacity: 0, scale: 2.6, rotation: -8, svgOrigin: `${PCX} 410` }, { opacity: 1, scale: 1, rotation: 0, svgOrigin: `${PCX} 410`, duration: 0.42, ease: 'power4.in' });
      tl.to(a, { scale: 1.06, svgOrigin: `${PCX} 410`, duration: 0.08, yoyo: true, repeat: 1 }, 0.42);
      tl.fromTo(b, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(2)' }, 0.5);
      tl.to(g, { opacity: 0, y: -20, duration: 0.4, ease: 'power2.in' }, 2.2);
      tl.call(() => { kick(0.35, 8); D.milestone(0.8); }, null, 0.42);
      ctx.track(tl);
      for (let i = 0; i < 60; i++) G.rain.push(tokDrop());
    }
    const tokDrop = () => ({ x: rnd(MX + 10, MX + W * SC - 10), y: MY - rnd(10, 220), vy: rnd(160, 320), r: Math.random() * 6, vr: rnd(3, 8), s: rnd(8, 13) });
    function showWinner(w) {
      if (!w) return;
      const g = D.g(svg, { 'data-unit': '' });
      const sz = w.name.length > 10 ? 56 : 72;
      const nm = D.text(g, PCX, 250, w.name, 'wn', { 'text-anchor': 'middle', style: `${GOLD_STYLE(sz)}; fill: ${K.gold}` });
      const sc = D.text(g, PCX, 302, '0k tokens', 'ws', { 'text-anchor': 'middle', style: 'font: 700 28px var(--font-mono); fill: var(--fg); paint-order: stroke; stroke: #16100b; stroke-width: 8px' });
      // the name slams in as the winner lands on the podium; the sum counts up after it
      gsap.fromTo(nm, { opacity: 0, scale: 2.4, rotation: -6, svgOrigin: `${PCX} 230` }, { opacity: 1, scale: 1, rotation: 0, svgOrigin: `${PCX} 230`, duration: 0.42, delay: 0.62, ease: 'power4.in' });
      gsap.to(nm, { scale: 1.06, svgOrigin: `${PCX} 230`, duration: 0.08, delay: 1.04, yoyo: true, repeat: 1, ease: 'power1.out' });
      gsap.fromTo(sc, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, delay: 1.1, ease: 'back.out(2)' });
      const o = { v: 0 };
      gsap.to(o, { v: Math.round(w.score), duration: 1.6, delay: 1.1, ease: 'power2.out', onUpdate: () => { sc.textContent = `${Math.round(o.v)}k tokens`; } });
    }
    const countdown = () => {
      const g = D.g(svg, { 'data-unit': '' });
      const ring = D.el('circle', { cx: PCX, cy: 440, r: 80, style: 'fill: none; stroke: #ffe27a; stroke-width: 8px; opacity: 0' }, g);
      const t = D.text(g, PCX, 505, '3', 'cd', { 'text-anchor': 'middle', style: `${GOLD_STYLE(190)}; fill: ${K.gold}` });
      const tl = gsap.timeline();
      ['3', '2', '1', 'Kjør!'].forEach((s, i) => {
        const last = i === 3;
        tl.call(() => {
          t.textContent = s;
          t.style.fill = last ? 'url(#tioHot)' : K.gold;
          t.style.fontSize = last ? '150px' : '190px';
          if (last && G) { kick(0.3, 8); D.milestone(0.6); }
        }, null, i);
        tl.fromTo(t, { opacity: 0, scale: 2.4, rotation: last ? -10 : 8, svgOrigin: `${PCX} 440` }, { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.4)' }, i);
        tl.fromTo(ring, { attr: { r: 90 }, opacity: 0.9 }, { attr: { r: 320 }, opacity: 0, duration: 0.7, ease: 'power2.out' }, i + 0.05);
        tl.to(t, { opacity: 0, scale: last ? 1.5 : 0.6, duration: 0.25, ease: 'power2.in' }, i + (last ? 0.8 : 0.72));
      });
      tl.call(() => g.remove());
      ctx.track(tl);
      gsap.set(t, { opacity: 0 });
    };

    // ---------- drawing (canvas, the slide's 1600×900 units) ----------
    const X = (x) => MX + x * SC, Y = (y) => MY + y * SC;
    const FW = W * SC, FH = H * SC;
    // the floor, the firewalls and PROD: painted once per canvas size
    let bg = null, bgKey = '';
    const paintBg = (k) => {
      const c = document.createElement('canvas'); c.width = Math.ceil(1600 * k); c.height = Math.ceil(900 * k);
      const g = c.getContext('2d'); g.scale(k, k);
      // a warm pool of light under the field and a glow round its edge
      let gr = g.createRadialGradient(MX + FW / 2, MY + FH / 2, 100, MX + FW / 2, MY + FH / 2, FW * 0.8);
      gr.addColorStop(0, 'rgba(255,122,47,.24)'); gr.addColorStop(0.6, 'rgba(194,65,12,.07)'); gr.addColorStop(1, 'rgba(194,65,12,0)');
      g.fillStyle = gr; g.fillRect(MX - 200, MY - 200, FW + 400, FH + 400);
      for (const [w, a] of [[34, 0.05], [22, 0.08], [14, 0.12]]) { g.lineWidth = w; g.strokeStyle = `rgba(255,122,47,${a})`; g.beginPath(); g.roundRect(MX, MY, FW, FH, 14); g.stroke(); }
      g.save(); g.beginPath(); g.roundRect(MX, MY, FW, FH, 14); g.clip();
      gr = g.createRadialGradient(MX + FW / 2, MY + FH * 0.35, 30, MX + FW / 2, MY + FH / 2, FW * 0.65);
      gr.addColorStop(0, '#3e2a1b'); gr.addColorStop(0.5, '#24180f'); gr.addColorStop(1, '#120c07');
      g.fillStyle = gr; g.fillRect(MX, MY, FW, FH);
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,190,120,.09)';
      for (let x = 100; x < W; x += 100) { g.beginPath(); g.moveTo(X(x), MY); g.lineTo(X(x), MY + FH); g.stroke(); }
      for (let y = 100; y < H; y += 100) { g.beginPath(); g.moveTo(MX, Y(y)); g.lineTo(MX + FW, Y(y)); g.stroke(); }
      gr = g.createLinearGradient(0, MY, 0, MY + FH); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.75, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.4)');
      g.fillStyle = gr; g.fillRect(MX, MY, FW, FH);
      // the firewalls: brick blocks with a hot top edge
      for (const [wx, wy, ww, wh] of WALLS) {
        const x = X(wx), y = Y(wy), w = ww * SC, h = wh * SC;
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(x + 3, y + 6, w, h, 5); g.fill();
        const lg = g.createLinearGradient(x, y, x + w, y + h); lg.addColorStop(0, '#a8461c'); lg.addColorStop(1, '#5a200c');
        g.fillStyle = lg; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill();
        // mortar: brick courses along the long side
        g.save(); g.beginPath(); g.roundRect(x, y, w, h, 5); g.clip();
        g.strokeStyle = 'rgba(22,16,11,.55)'; g.lineWidth = 2;
        const hor = w > h, cs = 9, bl = 22;
        for (let i = 1; i * cs < (hor ? h : w); i++) { g.beginPath(); if (hor) { g.moveTo(x, y + i * cs); g.lineTo(x + w, y + i * cs); } else { g.moveTo(x + i * cs, y); g.lineTo(x + i * cs, y + h); } g.stroke(); }
        for (let i = 0; i * cs < (hor ? h : w); i++) for (let j = (i % 2) * bl / 2; j < (hor ? w : h); j += bl) {
          g.beginPath(); if (hor) { g.moveTo(x + j, y + i * cs); g.lineTo(x + j, y + (i + 1) * cs); } else { g.moveTo(x + i * cs, y + j); g.lineTo(x + (i + 1) * cs, y + j); } g.stroke();
        }
        g.restore();
        g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.roundRect(x, y, w, h, 5); g.stroke();
        g.fillStyle = 'rgba(255,220,170,.35)'; g.beginPath(); g.roundRect(x + 3, y + 2, Math.max(2, w - 6), 3, 2); g.fill();
        g.strokeStyle = 'rgba(255,122,47,.45)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, h + 6, 7); g.stroke();
      }
      // PROD: a pink glow, a dark slab, a database drawn on it, the label
      const [px, py, pw, ph] = PROD, x = X(px), y = Y(py), w = pw * SC, h = ph * SC;
      gr = g.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, w * 0.95);
      gr.addColorStop(0, 'rgba(255,111,156,.32)'); gr.addColorStop(1, 'rgba(255,111,156,0)');
      g.fillStyle = gr; g.fillRect(x - w, y - h, w * 3, h * 3);
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(x + 3, y + 7, w, h, 8); g.fill();
      let lg = g.createLinearGradient(0, y, 0, y + h); lg.addColorStop(0, '#5a2030'); lg.addColorStop(1, '#2a0e16');
      g.fillStyle = lg; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill();
      g.lineWidth = 3; g.strokeStyle = '#ff6f9c'; g.stroke();
      g.lineWidth = 2; g.strokeStyle = INK; g.beginPath(); g.roundRect(x - 2.5, y - 2.5, w + 5, h + 5, 10); g.stroke();
      // the database: three stacked discs
      const dx = x + w / 2, dw = 26, dh = 7, top = y + 13;
      lg = g.createLinearGradient(dx - dw, 0, dx + dw, 0); lg.addColorStop(0, '#ffb3cb'); lg.addColorStop(0.5, '#ff6f9c'); lg.addColorStop(1, '#b03a62');
      for (let i = 2; i >= 0; i--) {
        const cy = top + i * 9;
        g.fillStyle = lg; g.beginPath(); g.ellipse(dx, cy + 4, dw, dh, 0, 0, Math.PI); g.lineTo(dx - dw, cy); g.ellipse(dx, cy, dw, dh, 0, Math.PI, 0, true); g.closePath(); g.fill();
        g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      }
      g.fillStyle = '#ffd0de'; g.beginPath(); g.ellipse(dx, top, dw, dh, 0, 0, 6.2832); g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 19px "Space Mono", monospace'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = INK;
      g.strokeText('PROD', dx, y + h - 22); g.fillStyle = '#ffd0de'; g.fillText('PROD', dx, y + h - 22);
      g.font = '700 11px "Space Mono", monospace'; g.fillStyle = '#ff9cb8'; g.fillText('ikke rør', dx, y + h - 8);
      g.restore();
      return c;
    };
    let fontsReady = false;
    document.fonts?.ready.then(() => { fontsReady = true; bgKey = ''; SP = null; });
    const cr = 7; // a token's radius on the TV
    const draw = (time) => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const s = (w / 1600) * dpr;
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.clearRect(0, 0, cv.width, cv.height);
      if (!G || !w) return;
      const sp = sprites();
      const key = `${cv.width}|${fontsReady}`;
      if (key !== bgKey) { bg = paintBg(s); bgKey = key; }
      const sk = G.shake > 0 ? G.amp * (G.shake / (G.shakeDur || 0.3)) : 0;
      const ox = sk ? (Math.random() * 2 - 1) * sk : 0, oy = sk ? (Math.random() * 2 - 1) * sk : 0;
      g2.globalAlpha = P.on ?? 1;
      g2.drawImage(bg, ox * s, oy * s);
      g2.setTransform(s, 0, 0, s, ox * s, oy * s);
      const fri = friday();
      // the field's lit edge: warm, and hot and pulsing on Fredagsdeploy
      g2.beginPath(); g2.roundRect(MX, MY, FW, FH, 14);
      g2.lineWidth = fri ? 12 + 4 * Math.sin(time * 8) : 9; g2.strokeStyle = fri ? 'rgba(255,90,31,.35)' : 'rgba(255,190,120,.16)'; g2.stroke();
      g2.lineWidth = 4; g2.strokeStyle = fri ? '#ff5a1f' : 'rgba(255,190,120,.6)'; g2.stroke();
      g2.lineWidth = 1.5 * 1.4; g2.strokeStyle = fri ? 'rgba(255,243,227,.85)' : 'rgba(255,243,227,.35)'; g2.stroke();
      g2.save(); g2.beginPath(); g2.rect(MX, MY, FW, FH); g2.clip();
      // tokens: they spin; the hallucinated ones flicker; new ones grow in
      for (const t of G.toks) {
        if (!t.on) continue;
        const sx = 0.3 + 0.7 * Math.abs(Math.cos(time * 2.2 + t.ph));
        const rr = cr * backOut((G.t - (t.born || 0)) / 0.35, 2.5);
        g2.globalAlpha = t.fake ? 0.5 + 0.45 * Math.abs(Math.sin(time * 6 + t.x)) : 1;
        g2.drawImage(t.fake ? sp.fake : sp.tok, X(t.x) - rr * sx, Y(t.y) - rr, rr * 2 * sx, rr * 2);
      }
      g2.globalAlpha = 1;
      // power-ups: bobbing tiles with a pulsing halo
      for (const u of G.pows) {
        if (!u.on) continue;
        const x = X(u.x), y = Y(u.y) + Math.sin(time * 3 + u.x) * 3, e = backOut((G.t - (u.born || 0)) / 0.5, 3), z = 17 * e;
        const ph = (time * 0.9 + u.x * 0.01) % 1;
        g2.beginPath(); g2.arc(x, y, 16 + ph * 16, 0, 6.2832); g2.lineWidth = 3; g2.strokeStyle = AUTO[POW[u.kind].k] ? `rgba(255,210,63,${0.6 * (1 - ph)})` : `rgba(255,90,31,${0.6 * (1 - ph)})`; g2.stroke();
        g2.drawImage(sp.tiles[u.kind], x - z, y - z, z * 2, z * 2);
      }
      // helpers: a small agent in their owner's colour, running after tokens
      for (const hh of G.helpers) { g2.save(); g2.translate(X(hh.x), Y(hh.y)); agent(g2, 0, 0, 8, hh.o.color, 0, sp); g2.restore(); }
      // agents: big ones first, so small ones stay visible on top
      const order = [...G.list].sort((a, b) => b.mass - a.mass);
      const done = G.phase === 'done';
      for (const p of order) {
        if (done && p === G.winner) continue;
        const x = X(p.dx), y = Y(p.dy), r = radius(p.dm) * SC;
        if (p.fx.magnet > 0) {
          g2.lineWidth = 3; g2.strokeStyle = 'rgba(255,210,63,.6)'; g2.setLineDash([6, 9]); g2.lineDashOffset = -time * 30;
          g2.beginPath(); g2.arc(x, y, r + MAG * SC, 0, 6.2832); g2.stroke(); g2.setLineDash([]);
        }
        const born = backOut((1.5 - p.spawn) / 0.45, 2.6);
        g2.globalAlpha = p.spawn > 0 ? 0.6 + 0.4 * Math.abs(Math.sin(time * 10)) : 1;
        const bob = p.frozen > 0 ? Math.sin(time * 40) * 2 : 0;
        const st = p.boostT > 0 ? 1 + p.boostT * 0.35 : 1;
        g2.save(); g2.translate(x + bob, y); g2.rotate(p.boostT > 0 ? p.face : 0); g2.scale(born * st, born / st); g2.rotate(p.boostT > 0 ? -p.face : 0);
        agent(g2, 0, 0, r, p.color, p.face, sp, p.blinkT < 0 ? 1 : p.frozen > 0 ? 0.7 : 0);
        g2.restore();
        g2.globalAlpha = 1;
        if (p.fx.sandbox > 0) {
          g2.beginPath(); g2.arc(x, y, r + 8, 0, 6.2832); g2.fillStyle = 'rgba(143,227,162,.12)'; g2.fill();
          g2.lineWidth = 4; g2.strokeStyle = '#8fe3a2'; g2.stroke();
          g2.lineWidth = 2; g2.strokeStyle = 'rgba(255,255,255,.6)'; g2.beginPath(); g2.arc(x, y, r + 8, 3.6, 4.6); g2.stroke();
        }
        if (p.fx.inject > 0) { g2.lineWidth = 4; g2.strokeStyle = '#ff6f9c'; g2.setLineDash([6, 6]); g2.beginPath(); g2.arc(x, y, r + 7, time * 4, time * 4 + 5); g2.stroke(); g2.setLineDash([]); }
        if (done) continue;
        if (p.frozen > 0) {
          g2.font = '800 15px "Space Mono", monospace'; g2.textAlign = 'center'; g2.lineWidth = 5; g2.lineJoin = 'round'; g2.strokeStyle = INK;
          g2.strokeText('429', x, y - r - 12); g2.fillStyle = '#ff6f9c'; g2.fillText('429', x, y - r - 12);
        } else {
          const on = [p.fx.cache > 0 && 0, p.fx.mult > 0 && 1, p.fx.magnet > 0 && 7].filter((v) => v !== false);
          on.forEach((k, i) => g2.drawImage(sp.tiles[k], x - on.length * 11 + i * 22, y - r - 30, 22, 22));
        }
      }
      // effects
      for (const f of G.fx) {
        const q = f.t / f.dur;
        if (f.kind === 'tok') {
          // the token flies into the agent with a sparkle
          const p = f.p, tx = p ? X(p.dx) : X(f.x), ty = p ? Y(p.dy) : Y(f.y), e = q * q;
          const x = X(f.x) + (tx - X(f.x)) * e, y = Y(f.y) + (ty - Y(f.y)) * e - Math.sin(q * Math.PI) * 14;
          g2.globalAlpha = 1 - q * 0.5;
          const z = cr * (1 - q * 0.5);
          g2.drawImage(sp.tok, x - z, y - z, z * 2, z * 2);
          g2.beginPath(); g2.arc(X(f.x), Y(f.y), 5 + q * 14, 0, 6.2832); g2.lineWidth = 2.5; g2.strokeStyle = `rgba(255,226,122,${1 - q})`; g2.stroke();
        }
        if (f.kind === 'junk') { g2.globalAlpha = 1 - q; g2.fillStyle = '#c9a6ff'; for (let i = 0; i < 5; i++) { const a = i * 1.256; g2.beginPath(); g2.arc(X(f.x) + Math.cos(a) * q * 20, Y(f.y) + Math.sin(a) * q * 20 - q * 10, 4 * (1 - q) + 1, 0, 6.2832); g2.fill(); } }
        if (f.kind === 'pow') {
          const p = f.p, x = X(p.dx), y = Y(p.dy) - radius(p.dm) * SC - 30 - q * 30, z = 15 * (1 + backOut(q / 0.4, 3) * 0.5);
          g2.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
          g2.drawImage(sp.tiles[f.k], x - z, y - z, z * 2, z * 2);
          g2.beginPath(); g2.arc(X(f.x), Y(f.y), 14 + q * 50, 0, 6.2832); g2.lineWidth = 5 * (1 - q) + 1; g2.strokeStyle = AUTO[POW[f.k].k] ? '#ffd23f' : '#ff5a1f'; g2.stroke();
        }
        if (f.kind === 'dash') {
          const p = f.p, x = X(p.dx), y = Y(p.dy), r = radius(p.dm) * SC;
          g2.globalAlpha = (1 - q) * 0.7; g2.lineCap = 'round'; g2.lineWidth = 3; g2.strokeStyle = '#fff3c4';
          for (let i = -1; i <= 1; i++) {
            const a = p.face + Math.PI + i * 0.35;
            g2.beginPath(); g2.moveTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4)); g2.lineTo(x + Math.cos(a) * (r + 18 + q * 14), y + Math.sin(a) * (r + 18 + q * 14)); g2.stroke();
          }
        }
        if (f.kind === 'wave') {
          const e = 1 - (1 - q) ** 3;
          g2.globalAlpha = 1 - q; g2.beginPath(); g2.arc(X(f.x), Y(f.y), f.r * SC * e, 0, 6.2832);
          g2.fillStyle = f.color + '22'; g2.fill(); g2.lineWidth = 6 * (1 - q) + 2; g2.strokeStyle = f.color; g2.stroke();
        }
        if (f.kind === 'fountain') {
          g2.globalAlpha = Math.min(1, (1 - q) * 3);
          for (const c of f.parts) {
            const t = f.t, x = X(c.x + c.vx * t), y = Y(c.y + c.vy * t + 900 * t * t);
            const sx = 0.3 + 0.7 * Math.abs(Math.cos(c.r + t * 10));
            g2.drawImage(sp.tok, x - cr * sx, y - cr, cr * 2 * sx, cr * 2);
          }
        }
        if (f.kind === 'text') {
          // above the agent, and above PROD when the agent stands on it
          const p = f.p, pr = radius(p.dm) * SC, [spx, spy, spw, sph] = PROD;
          const x = Math.max(MX + 70, Math.min(MX + FW - 70, X(p.dx))); // never clipped by the field's edge
          const onProd = x > X(spx) - pr - 50 && x < X(spx + spw) + pr + 50 && Y(p.dy) > Y(spy) - pr - 30 && Y(p.dy) < Y(spy + sph) + pr;
          const y0 = Math.max(MY + 40, Math.min(Y(p.dy) - pr - 30, onProd ? Y(spy) - 30 : 9999));
          const e = backOut(Math.min(1, f.t / 0.3), 3), y = y0 - q * 34;
          g2.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
          g2.save(); g2.translate(x, y); g2.scale(e, e);
          g2.font = `800 ${f.size}px "Bricolage Grotesque", sans-serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle';
          g2.lineWidth = f.size * 0.3; g2.lineJoin = 'round'; g2.strokeStyle = INK; g2.strokeText(f.text, 0, 0);
          g2.fillStyle = f.color; g2.fillText(f.text, 0, 0);
          g2.restore(); g2.textBaseline = 'alphabetic';
        }
        if (f.kind === 'eat') {
          // the swallow: pulled in, a ring, a burst of tokens, +Nk rising
          const a = f.a, ax = X(a.dx), ay = Y(a.dy), ar = radius(a.dm) * SC;
          const qq = Math.min(1, f.t / 0.4), e = qq * qq;
          if (qq < 1) {
            g2.globalAlpha = 1 - qq * 0.4;
            g2.save(); g2.translate(X(f.x) + (ax - X(f.x)) * e, Y(f.y) + (ay - Y(f.y)) * e); g2.rotate(qq * 4);
            agent(g2, 0, 0, Math.max(1, f.r * SC * (1 - e)), f.color, f.face, sp, 1); g2.restore();
          }
          const k = (f.t - 0.32) / 0.7;
          if (k > 0 && k < 1) {
            const o = 1 - Math.pow(1 - k, 3);
            g2.globalAlpha = 1 - k; g2.lineWidth = 7 * (1 - k) + 2; g2.strokeStyle = '#ffe27a';
            g2.beginPath(); g2.arc(ax, ay, ar + 8 + 56 * o, 0, 6.2832); g2.stroke();
            g2.globalAlpha = 1 - k * k;
            for (let i = 0; i < 12; i++) {
              const an = i / 12 * 6.2832 + f.n, d = ar + 64 * o, z = cr * (1.1 - k * 0.5), sx = 0.3 + 0.7 * Math.abs(Math.cos(time * 8 + i));
              g2.drawImage(sp.tok, ax + Math.cos(an) * d - z * sx, ay + Math.sin(an) * d - z, z * 2 * sx, z * 2);
            }
          }
          const t2 = (f.t - 0.32) / 1.25;
          if (t2 > 0 && t2 < 1) {
            g2.globalAlpha = t2 > 0.7 ? (1 - t2) / 0.3 : 1;
            slamText(g2, `+${f.n}k`, ax, ay - ar - 22 - 38 * (1 - Math.pow(1 - t2, 2)), 26, '#ffe27a', '#ffb020', backOut(Math.min(1, t2 / 0.25), 3));
          }
        }
        g2.globalAlpha = 1;
      }
      // names under every agent, on top of everything
      g2.textBaseline = 'alphabetic'; g2.textAlign = 'center';
      if (!done) for (const p of order) {
        const x = X(p.dx), y = Y(p.dy), r = radius(p.dm) * SC;
        g2.font = `700 ${r > 22 ? 16 : 14}px "Space Mono", monospace`;
        g2.lineWidth = 5; g2.lineJoin = 'round'; g2.strokeStyle = 'rgba(22,16,11,.92)';
        const ty = y + r + 18;
        g2.strokeText(p.name, x, ty); g2.fillStyle = '#fff3e3'; g2.fillText(p.name, x, ty);
      }
      if (done) podium(time, sp);
      // token rain (Fredagsdeploy, the result)
      for (const c of G.rain) {
        const sx = 0.3 + 0.7 * Math.abs(Math.cos(c.r));
        g2.drawImage(sp.tok, c.x - c.s * sx, c.y - c.s, c.s * 2 * sx, c.s * 2);
      }
      g2.restore();
      g2.globalAlpha = 1;
    };
    // the result: the field dims, three steps rise, the winner flies up onto the top one and lands
    // with a squash, a crown drops on; second and third drop onto their steps
    const podium = (time, sp) => {
      const wt = G.t - G.doneT, b = G.board || [], w = G.winner;
      g2.fillStyle = `rgba(16,10,6,${0.74 * Math.min(1, wt / 0.5)})`; g2.fillRect(MX, MY, FW, FH);
      const sl = Math.min(1, Math.max(0, (wt - 0.9) / 0.5));
      if (sl > 0) {
        // a spotlight cone onto the top step, and slow rays behind the winner
        g2.globalCompositeOperation = 'lighter';
        const top = POD_Y - POD[1][2];
        const lg = g2.createLinearGradient(0, MY, 0, top);
        lg.addColorStop(0, 'rgba(255,226,150,0)'); lg.addColorStop(1, `rgba(255,226,150,${0.2 * sl})`);
        g2.fillStyle = lg; g2.beginPath(); g2.moveTo(PCX - 30, MY); g2.lineTo(PCX + 30, MY); g2.lineTo(PCX + 130, top); g2.lineTo(PCX - 130, top); g2.closePath(); g2.fill();
        g2.globalCompositeOperation = 'source-over';
        const by = top - 44;
        for (let i = 0; i < 12; i++) {
          const a = time * 0.3 + i * 0.5236;
          g2.fillStyle = `rgba(255,226,122,${0.06 * sl})`; g2.beginPath(); g2.moveTo(PCX, by);
          g2.arc(PCX, by, 230, a, a + 0.18); g2.closePath(); g2.fill();
        }
      }
      for (const [rank, x, hgt] of POD) {
        const p = b[rank - 1];
        if (!p) continue;
        const d = rank === 1 ? 0.24 : rank === 2 ? 0.12 : 0;
        const e = backOut((wt - 0.25 - d) / 0.5, 1.8);
        if (e <= 0) continue;
        const hh = hgt * e, x0 = x - POD_W / 2, y0 = POD_Y - hh;
        g2.fillStyle = 'rgba(0,0,0,.45)'; g2.beginPath(); g2.ellipse(x, POD_Y + 4, POD_W * 0.62, 10, 0, 0, 6.2832); g2.fill();
        const lg = g2.createLinearGradient(0, y0, 0, POD_Y);
        if (rank === 1) { lg.addColorStop(0, '#ffe9a8'); lg.addColorStop(0.2, '#ffc23a'); lg.addColorStop(1, '#a8560c'); }
        else { lg.addColorStop(0, '#ffcaa0'); lg.addColorStop(0.2, '#ff8a3d'); lg.addColorStop(1, '#7a2a08'); }
        g2.fillStyle = lg; g2.beginPath(); g2.roundRect(x0, y0, POD_W, hh, [10, 10, 2, 2]); g2.fill();
        g2.lineWidth = 3.5; g2.strokeStyle = INK; g2.stroke();
        g2.fillStyle = 'rgba(255,255,255,.45)'; g2.fillRect(x0 + 8, y0 + 5, POD_W - 16, 4);
        g2.fillStyle = 'rgba(255,255,255,.14)'; g2.fillRect(x0 + 10, y0 + 12, 12, Math.max(0, hh - 20));
        if (hh > 44) slamText(g2, String(rank), x, y0 + (rank === 1 ? 74 : 30), rank === 1 ? 50 : 34, '#fff3c4', rank === 1 ? '#c66a12' : '#a8320a');
        if (hh > 70 && rank > 1) {
          g2.font = '700 15px "Space Mono", monospace'; g2.textAlign = 'center'; g2.fillStyle = 'rgba(22,16,11,.85)';
          g2.fillText(`${Math.round(p.score)}k`, x, y0 + 72);
        }
      }
      // second and third drop onto their steps
      for (const [rank, x, hgt] of POD) {
        const p = b[rank - 1];
        if (!p || rank === 1 || wt < 0.9 + (rank - 2) * 0.15) continue;
        const e = bounce((wt - 0.9 - (rank - 2) * 0.15) / 0.6), r = 30;
        const y = POD_Y - hgt - r - (1 - e) * 170;
        agent(g2, x, y, r, p.color, Math.PI / 2, sp);
        g2.font = '700 16px "Space Mono", monospace'; g2.textAlign = 'center'; g2.lineWidth = 5; g2.lineJoin = 'round'; g2.strokeStyle = 'rgba(22,16,11,.92)';
        g2.strokeText(p.name, x, y - r - 12); g2.fillStyle = '#fff3e3'; g2.fillText(p.name, x, y - r - 12);
      }
      if (!w) return;
      // the winner: from where it stood onto the top step, a squash on landing, a crown
      const R = 42, tx = PCX, ty = POD_Y - POD[1][2] - R, fly = Math.min(1, Math.max(0, (wt - 0.35) / 0.65));
      const fe = fly < 1 ? 1 - Math.pow(1 - fly, 3) : 1;
      const x = G.wx + (tx - G.wx) * fe, y = G.wy + (ty - G.wy) * fe - Math.sin(fly * Math.PI) * 120;
      const land = wt - 1.0, q = land > 0 ? Math.max(0, 1 - land * 2.6) : 0;
      const sxq = 1 + 0.3 * q * Math.cos((1 - q) * 14), syq = 1 / sxq;
      const r = radius(w.dm) * SC + (R - radius(w.dm) * SC) * fe;
      if (land > 0) {
        g2.globalCompositeOperation = 'lighter';
        const sg = g2.createRadialGradient(x, y, r, x, y, r + 100);
        sg.addColorStop(0, 'rgba(255,210,63,.35)'); sg.addColorStop(1, 'rgba(255,210,63,0)');
        g2.fillStyle = sg; g2.beginPath(); g2.arc(x, y, r + 100, 0, 6.2832); g2.fill();
        g2.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 2; i++) {
          const ph = ((time * 0.8 + i * 0.5) % 1);
          g2.beginPath(); g2.arc(x, y, r + 8 + ph * 50, 0, 6.2832); g2.lineWidth = 4; g2.strokeStyle = `rgba(255,210,63,${1 - ph})`; g2.stroke();
        }
      }
      g2.save(); g2.translate(x, y + (land > 0 ? r * (1 - syq) : 0)); g2.scale(sxq, syq);
      agent(g2, 0, 0, r, w.color, land > 0 ? Math.PI / 2 + Math.sin(time * 1.5) * 0.6 : w.face, sp);
      g2.restore();
      if (land > 0.1) crown(g2, x, y - r - 24 - (1 - backOut((land - 0.1) / 0.55, 2)) * 90, 1.5, time);
    };
    // the drawn size follows the real one on a spring (it overshoots a little when you grow)
    const grow = (dt) => {
      for (const p of G.list) {
        p.dmv += ((p.mass - p.dm) * 140 - p.dmv * 11) * dt;
        p.dm = Math.max(1, p.dm + p.dmv * dt);
      }
    };
    let last = null;
    ctx.tick((time) => {
      if (!G) { draw(time); return; }
      const dt = last == null ? 0 : Math.min(0.05, time - last); last = time;
      if (G.phase === 'lobby' || G.phase === 'fight') step(dt); else { G.t += dt; grow(dt); }
      if (G.phase === 'done' && !G.landed && G.t - G.doneT >= 1.0) {
        // the landing: a shake, a burst of tokens out of the top step, then a rain
        G.landed = true; kick(0.35, 9); D.milestone(1);
        const ty = POD_Y - POD[1][2];
        fxAdd({ kind: 'fountain', parts: Array.from({ length: 22 }, () => ({ x: (PCX - MX) / SC, y: (ty - MY) / SC, vx: rnd(-420, 420), vy: rnd(-760, -380), r: Math.random() * 6 })), t: 0, dur: 1.4 });
        for (let i = 0; i < 60; i++) G.rain.push(tokDrop());
        G.confT = 1.8;
      }
      for (const f of G.fx) f.t += dt;
      G.fx = G.fx.filter((f) => f.t < (f.dur || 1.6));
      G.shake = Math.max(0, G.shake - dt);
      for (const c of G.rain) { c.y += c.vy * dt; c.vy += 300 * dt; c.r += c.vr * dt; }
      G.rain = G.rain.filter((c) => c.y < MY + FH + 20);
      if (G.confT > 0) { G.confT -= dt; if (Math.random() < 0.45) G.rain.push(tokDrop()); }
      draw(time);
    });

    // ---------- steps ----------
    const stop = () => { if (G && G.live && (G.phase === 'lobby' || G.phase === 'fight')) relaySend({ type: 'tio-end', winner: '', name: '', ranks: [] }); };
    const reset = () => {
      stop(); P.cue?.el.remove(); P.legend?.remove(); svg.innerHTML = '';
      delete svg.__k; K = defs(svg); hotDefs(svg);
      P = {}; G = null;
    };
    const play = (i, instant) => {
      const tl = gsap.timeline();
      const live = !instant && !ctx.deck?.instant;
      if (!K || !svg.querySelector('#tioHot')) { delete svg.__k; K = defs(svg); hotDefs(svg); }
      if (i === 0) {
        tl.add(tfx.rise(tip, { stagger: 0.015 }), 0);
        G = fresh();
        G.live = live;
        G.phase = 'lobby';
        G.toks = Array.from({ length: NTOK }, () => newTok({}));
        G.toks.forEach((t) => { t.born = Math.random() * 0.8; }); // the tokens pop in over the first moment
        G.pows = Array.from({ length: NPOW }, () => newPow({}));
        G.pows.forEach((u, k) => { u.born = 0.5 + k * 0.1; });
        P.on = 0;
        tl.to(P, { on: 1, duration: 0.8, ease: 'power2.out' }, 0.1);
        side();
        tl.fromTo([P.time, P.lab], { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: 'power3.out' }, 0.35);
        if (live) tl.call(() => relaySend({ type: 'tio-open' }), null, 0.3);
        else if (memo) memo.forEach(([n, s, c], k) => { const p = add(`m${k}`, { name: n }); p.score = s; p.color = c; });
        P.cue = startCue(ctx, { x: 1050, y: 572, w: 460, line: 'Bli med fra telefonen på <b>ved.atladeus.com</b>' });
        P.legend = legend(ctx);
        P.legend.animate([{ opacity: 0, transform: 'translate(-50%, 14px) scale(.96)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }], { duration: 600, delay: 300, fill: 'backwards', easing: 'cubic-bezier(.2,1.4,.4,1)' });
      }
      if (i === 1) {
        P.cue?.hide();
        P.legend?.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, -10px) scale(.97)' }], { duration: 300, fill: 'forwards' }).finished.then(() => P.legend?.remove());
        if (!live || !G) return tl;
        // fewer than six agents: bots make up the field
        const names = ['Robo', 'Bit', 'Pixel', 'Chip', 'Byte', 'Kode'];
        for (let b = 0; G.list.length < 6; b++) add(`bot${b}`, { name: names[b % names.length], bot: true });
        G.start = G.t + 3; G.end = G.start + DUR;
        G.phase = 'fight';
        relaySend({ type: 'tio-go', delay: 3000, dur: DUR * 1000 });
        countdown();
      }
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    return { ...s, get phase() { return G?.phase; }, dispose() { offRelay(); stop(); G = null; } };
  },
};
