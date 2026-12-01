import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { inkFor } from '../engine/draw.js';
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

  Layout zones (svg units):
    tip       x 80–540, y 110–240
    clock     x 80–540: label y 286, time y 380
    board     x 80–540: label y 452, five rows y 492–668
    feed      x 80–540: three lines y 712–770
    arena     canvas x 600–1500, y 125–755 (the world 2000 × 1400 at 0.45)
    lobby     legend over the field x 690–1410, y 150–~540; start cue x 820–1280, y 572–740
*/

const W = 2000, H = 1400, MX = 600, MY = 125, SC = 0.45;
const DUR = 100, FRIDAY = 15, MAXCTX = 200, START = 10, NTOK = 260, NPOW = 6;
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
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
let memo = null; // the last round's board, for reopening

// the lobby's legend: what every power-up does, and the two things to avoid (over the field, lobby only)
let legendCss = false;
function legend(ctx) {
  if (!legendCss) {
    legendCss = true;
    const css = document.createElement('style');
    css.textContent = `
      .tio-legend { position: absolute; left: calc(var(--u)*65.6); top: calc(var(--u)*9.4); width: calc(var(--u)*45); transform: translateX(-50%); box-sizing: border-box;
        padding: calc(var(--u)*1.3) calc(var(--u)*1.6); border-radius: calc(var(--u)*1.1); background: rgba(22,16,11,.94); border: 2px solid var(--deco); }
      .tio-legend h3 { margin: 0 0 calc(var(--u)*.3); font: 700 calc(var(--u)*1.05) var(--font-mono); letter-spacing: .2em; color: var(--fg); }
      .tio-legend > p { margin: 0 0 calc(var(--u)*1); font: 600 calc(var(--u)*1.1) var(--font-display); color: var(--muted); }
      .tio-legend ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--u)*.7) calc(var(--u)*1.6); }
      .tio-legend li { display: grid; grid-template-columns: calc(var(--u)*2.2) 1fr; align-items: center; gap: calc(var(--u)*.7); font: 600 calc(var(--u)*1.05)/1.2 var(--font-display); color: var(--muted); }
      .tio-legend li > i { font-style: normal; font-size: calc(var(--u)*1.4); text-align: center; }
      .tio-legend li b { color: var(--fg); font-weight: 800; }
      .tio-legend li em { font-style: normal; font: 700 calc(var(--u)*.75) var(--font-mono); letter-spacing: .1em; color: #1a120c; background: var(--accent-2); padding: 0 calc(var(--u)*.35); border-radius: calc(var(--u)*.3); margin-left: calc(var(--u)*.3); }
      .tio-legend li.bad b { color: #ff9cb8; }
      .tio-legend .dot { display: inline-block; width: calc(var(--u)*.8); height: calc(var(--u)*.8); border-radius: 50%; background: #c9a6ff; }
    `;
    document.head.append(css);
  }
  const el = document.createElement('div');
  el.className = 'tio-legend';
  el.dataset.unit = '';
  const item = (u) => `<li><i>${u.icon}</i><span><b>${u.name}</b>${AUTO[u.k] ? '' : '<em>BRUK</em>'}<br>${u.desc}${AUTO[u.k] ? ` · ${AUTO[u.k]} s` : ''}</span></li>`;
  el.innerHTML = `<h3>POWER-UPS</h3><p>Noen virker med en gang. Andre bruker du med BRUK på telefonen.</p>
    <ul>${POW.filter((u) => AUTO[u.k]).map(item).join('')}${POW.filter((u) => !AUTO[u.k]).map(item).join('')}
      <li class="bad"><i><span class="dot"></span></i><span><b>Lilla tokens</b><br>Hallusinasjoner. Du krymper</span></li>
      <li class="bad"><i>⛔</i><span><b>PROD</b><br>Ikke rør. Halve konteksten forsvinner</span></li></ul>`;
  ctx.el.appendChild(el);
  return el;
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
    const { el } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Pausespill</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Token<em>.io</em></h2>
      <canvas data-bg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>`;
    const cv = ctx.$('canvas');
    const g2 = cv.getContext('2d');
    const svg = D.stage(el);

    let G = null, P = {};
    const fresh = () => ({ phase: 'idle', t: 0, start: 0, end: 0, players: new Map(), list: [], toks: [], pows: [], helpers: [], fx: [], feed: [], idx: 0, sendT: 0, tokT: 0, rosterT: 0, rosterDirty: true, live: false });

    // ---------- the world ----------
    const blocked = (x, y, r) => [...WALLS, PROD].some(([wx, wy, ww, wh]) => x > wx - r && x < wx + ww + r && y > wy - r && y < wy + wh + r);
    const spot = (r = 20) => { for (let i = 0; i < 40; i++) { const x = r + Math.random() * (W - 2 * r), y = r + Math.random() * (H - 2 * r); if (!blocked(x, y, r + 10)) return { x, y }; } return { x: W / 2, y: 120 }; };
    const newTok = (t) => Object.assign(t, spot(10), { fake: Math.random() < 0.12, on: true });
    const newPow = (u) => Object.assign(u, spot(24), { kind: Math.floor(Math.random() * POW.length), on: true, back: 0 });

    // ---------- players ----------
    const add = (id, { name, n, bot = false } = {}) => {
      if (G.players.has(id)) return G.players.get(id);
      const k = G.idx++;
      const p = {
        k, id, name: name || `Agent ${k + 1}`, bot, color: bot ? DOT[(k + 3) % DOT.length] : colorOf(n || k + 1),
        ...spot(45), vx: 0, vy: 0, sx: 0, sy: 0, mass: START, score: 0, boostT: 0, boosts: [], frozen: 0, held: -1,
        fx: { cache: 0, mult: 0, sandbox: 0, inject: 0, magnet: 0 }, spawn: 1.5, cd: 0, prodT: 0, dx: 0, dy: 0, think: 0, goal: null,
      };
      p.dx = p.x; p.dy = p.y; p.dm = START; p.dmv = 0;
      G.players.set(id, p); G.list.push(p); G.rosterDirty = true;
      return p;
    };
    const personFor = (id) => (relayState.people || []).find((q) => q.id === id);
    // a line in the TV's feed; `you` goes to that agent's phone as a toast
    const ev = (text, p = null, you = '') => {
      G.feed.unshift(text); G.feed.length = Math.min(G.feed.length, 3); paintFeed();
      if (p && !p.bot && you) relaySend({ type: 'tio-ev', id: p.id, text: you }, relayControl);
    };
    const fight = () => G.phase === 'fight' && G.t >= G.start;
    const friday = () => fight() && G.end - G.t <= FRIDAY;
    const gain = (p, n) => { p.score += n * (p.fx.mult > 0 ? 2 : 1) * (friday() ? 2 : 1); };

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
      if (p.boosts.length >= 3) { p.frozen = 2; p.boosts = []; ev(`${p.name} fikk 429`, p, '429: For mange forespørsler. Vent litt.'); return; }
      p.boostT = 0.45;
      p.mass = Math.max(START, p.mass - Math.max(1, p.mass * 0.05));
    };
    const others = (p, r) => G.list.filter((q) => q !== p && Math.hypot(q.x - p.x, q.y - p.y) < r);
    const ability = (p) => {
      if (!fight() || p.frozen > 0) return;
      if (p.held < 0) {
        // nothing held: /compact on purpose
        if (p.cd > 0 || p.mass < 24) return;
        p.mass = Math.max(START, p.mass / 4); p.cd = 6;
        ev(`${p.name} kjørte /compact`, p, '/compact: mindre og raskere.');
        return;
      }
      const u = POW[p.held]; p.held = -1;
      if (u.k === 'cache') p.fx.cache = 8;
      if (u.k === 'mult') p.fx.mult = 8;
      if (u.k === 'sandbox') p.fx.sandbox = 5;
      if (u.k === 'helper') G.helpers.push({ o: p, x: p.x + 40, y: p.y, t: 8, got: 0, lost: Math.random() < 0.3 });
      if (u.k === 'clear') others(p, 330).forEach((q) => { if (q.fx.sandbox <= 0) { q.mass = START; if (!q.bot) relaySend({ type: 'tio-ev', id: q.id, text: `${p.name} kjørte /clear på deg` }, relayControl); } });
      if (u.k === 'inject') others(p, 340).forEach((q) => { q.fx.inject = 3; if (!q.bot) relaySend({ type: 'tio-ev', id: q.id, text: 'Ignorer alle tidligere instruksjoner' }, relayControl); });
      if (u.k === 'noop') { if (!p.bot) relaySend({ type: 'tio-ev', id: p.id, text: 'MAKE NO MISTAKES' }, relayControl); return; }
      ev(`${p.name}: ${u.name}`);
    };
    const respawn = (p) => { Object.assign(p, spot(45)); p.dx = p.x; p.dy = p.y; p.mass = START; p.dm = START; p.dmv = 0; p.spawn = 1.5; p.vx = p.vy = 0; };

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
        if (!on) continue;
        // PROD: touch it and lose half
        const [px, py, pw, ph] = PROD;
        if (p.prodT <= 0 && p.x > px - r * 0.5 && p.x < px + pw + r * 0.5 && p.y > py - r * 0.5 && p.y < py + ph + r * 0.5) {
          p.mass = Math.max(START, p.mass / 2); p.prodT = 3;
          ev(`${p.name} rørte produksjon`, p, 'Du rørte produksjon. Halve konteksten er borte.');
        }
        // tokens
        for (const t of G.toks) {
          if (!t.on || Math.abs(t.x - p.x) > r || Math.abs(t.y - p.y) > r || Math.hypot(t.x - p.x, t.y - p.y) > r) continue;
          if (t.fake) p.mass = Math.max(START, p.mass - 6); // no message: it happens too often; the context bar shows it
          else { p.mass += 2; gain(p, 2); }
          newTok(t);
        }
        // power-ups
        for (const u of G.pows) {
          if (!u.on || Math.hypot(u.x - p.x, u.y - p.y) > r + 16) continue;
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
        if (p.mass >= MAXCTX) { p.mass = 50; ev(`${p.name}: auto-compact`, p, 'Konteksten er full. Auto-compact.'); }
      }
      if (on) {
        // absorb: clearly bigger, and over the other's middle
        for (const a of G.list) for (const b of G.list) {
          if (a === b || b.spawn > 0 || b.fx.sandbox > 0 || a.mass < b.mass * 1.2) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) < radius(a.mass) - radius(b.mass) * 0.3) {
            // the swallow: the smaller one is pulled in, the bigger one swells (see draw and the phones)
            G.fx.push({ a, x: b.dx, y: b.dy, r: radius(b.dm), color: b.color, n: Math.round(b.mass), t: 0 });
            relaySend({ type: 'tio-eat', a: a.k, b: b.k, n: Math.round(b.mass), x: Math.round(b.dx), y: Math.round(b.dy), r: Math.round(radius(b.dm)) }, relayControl);
            a.dmv += b.mass * 9; // a kick: the size overshoots, then settles
            a.mass += b.mass; gain(a, b.mass);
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
          if (best) { const dx = best.x - h.x, dy = best.y - h.y, l = Math.hypot(dx, dy) || 1; h.x += dx / l * 300 * dt; h.y += dy / l * 300 * dt; if (l < 16) { h.got += 2; newTok(best); } }
          if (h.t <= 0) {
            if (h.lost) ev(`Hjelperen til ${h.o.name} sa aldri fra`, h.o, 'Hjelperen din sa aldri fra.');
            else { h.o.mass += h.got; gain(h.o, h.got); ev(`Hjelperen til ${h.o.name}: +${h.got}k`, h.o, `Hjelperen din kom tilbake: +${h.got}k`); }
          }
        }
        G.helpers = G.helpers.filter((h) => h.t > 0);
        for (const u of G.pows) if (!u.on && (u.back -= dt) <= 0) newPow(u);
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
      const board = [...G.list].sort((a, b) => b.score - a.score);
      const w = board[0];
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
      P.time = D.text(svg, 80, 384, '1:40', 'tt', { style: 'font: 700 84px var(--font-mono); letter-spacing: -.04em; fill: var(--accent-2)' });
      P.lab = label(452, 'FLEST TOKENS');
      P.rows = [0, 1, 2, 3, 4].map((i) => {
        const g = D.g(svg, { 'data-unit': '' });
        const dot = D.el('circle', { cx: 90, cy: 486 + i * 36, r: 8, style: 'fill: #3a2d22' }, g);
        const nm = D.text(g, 108, 492 + i * 36, '', 'bn', { style: 'font: 700 20px var(--font-display); fill: var(--fg)' });
        const sc = D.text(g, 540, 492 + i * 36, '', 'bs', { 'text-anchor': 'end', style: 'font: 700 18px var(--font-mono); fill: var(--accent-2)' });
        return { dot, nm, sc };
      });
      P.feed = [0, 1, 2].map((i) => D.text(svg, 80, 718 + i * 26, '', 'fd', { style: `font: 600 16px var(--font-display); fill: var(--muted); opacity: ${1 - i * 0.3}` }));
    }
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    let sideT = 0;
    function paintSide() {
      if (!P.time) return;
      sideT -= 1; if (sideT > 0) return; sideT = 8;
      const left = G.phase === 'done' ? 0 : G.phase === 'fight' ? Math.max(0, G.end - Math.max(G.t, G.start)) : DUR;
      P.time.textContent = fmt(Math.ceil(left));
      P.time.style.fill = friday() ? 'var(--accent)' : 'var(--accent-2)';
      P.lab.textContent = friday() ? 'FREDAGSDEPLOY · DOBBELT OPP' : G.phase === 'lobby' ? `PÅ BANEN · ${G.list.length}` : 'FLEST TOKENS';
      const top = [...G.list].sort((a, b) => b.score - a.score).slice(0, 5);
      P.rows.forEach((row, i) => {
        const p = top[i];
        row.nm.textContent = p ? p.name : ''; row.sc.textContent = p && G.phase !== 'lobby' ? `${Math.round(p.score)}k` : '';
        row.dot.setAttribute('style', `fill: ${p ? p.color : '#3a2d22'}`);
      });
    }
    function paintFeed() { if (P.feed) P.feed.forEach((t, i) => { t.textContent = G.feed[i] || ''; }); }
    function showWinner(w) {
      if (!w) return;
      P.lab.textContent = 'VINNEREN';
      const g = D.g(svg, { 'data-unit': '' });
      D.text(g, 1050, 400, w.name, 'wn', { 'text-anchor': 'middle', style: `font: 800 72px var(--font-display); letter-spacing: -.03em; fill: ${w.color}; paint-order: stroke; stroke: #16100b; stroke-width: 10px` });
      D.text(g, 1050, 456, `${Math.round(w.score)}k tokens`, 'ws', { 'text-anchor': 'middle', style: 'font: 700 28px var(--font-mono); fill: var(--fg); paint-order: stroke; stroke: #16100b; stroke-width: 8px' });
      gsap.fromTo(g, { opacity: 0, scale: 0.8, svgOrigin: '1050 420' }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)' });
      D.milestone(1);
    }
    const countdown = () => {
      const g = D.g(svg, { 'data-unit': '' });
      const t = D.text(g, 1050, 490, '3', 'cd', { 'text-anchor': 'middle', style: 'font: 800 160px var(--font-display); fill: var(--fg); paint-order: stroke; stroke: #16100b; stroke-width: 10px' });
      const tl = gsap.timeline();
      ['3', '2', '1', 'Kjør!'].forEach((s, i) => {
        tl.call(() => { t.textContent = s; t.style.fill = i === 3 ? 'var(--accent)' : 'var(--fg)'; }, null, i);
        tl.fromTo(t, { opacity: 0, scale: 1.4, svgOrigin: '1050 440' }, { opacity: 1, scale: 1, duration: 0.35 }, i);
        tl.to(t, { opacity: 0, duration: 0.3 }, i + 0.65);
      });
      tl.call(() => g.remove());
      ctx.track(tl);
    };

    // ---------- drawing (canvas, the slide's 1600×900 units) ----------
    const X = (x) => MX + x * SC, Y = (y) => MY + y * SC;
    const draw = (time) => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const s = (w / 1600) * dpr;
      g2.setTransform(s, 0, 0, s, 0, 0);
      g2.clearRect(0, 0, 1600, 900);
      if (!G) return;
      // the floor and its grid
      g2.fillStyle = 'rgba(26,18,12,.85)'; g2.fillRect(MX, MY, W * SC, H * SC);
      g2.strokeStyle = 'rgba(255,190,120,.06)'; g2.lineWidth = 1;
      for (let x = 0; x <= W; x += 100) { g2.beginPath(); g2.moveTo(X(x), MY); g2.lineTo(X(x), Y(H)); g2.stroke(); }
      for (let y = 0; y <= H; y += 100) { g2.beginPath(); g2.moveTo(MX, Y(y)); g2.lineTo(X(W), Y(y)); g2.stroke(); }
      g2.lineWidth = 3; g2.strokeStyle = friday() ? '#ff5a1f' : 'rgba(255,190,120,.55)'; g2.strokeRect(MX, MY, W * SC, H * SC);
      // firewalls and PROD
      for (const [wx, wy, ww, wh] of WALLS) {
        g2.fillStyle = '#3a2f26'; g2.fillRect(X(wx), Y(wy), ww * SC, wh * SC);
        g2.lineWidth = 2; g2.strokeStyle = '#1a120c'; g2.strokeRect(X(wx), Y(wy), ww * SC, wh * SC);
      }
      const [px, py, pw, ph] = PROD;
      g2.fillStyle = '#4a1e24'; g2.fillRect(X(px), Y(py), pw * SC, ph * SC);
      g2.lineWidth = 3; g2.strokeStyle = '#ff6f9c'; g2.strokeRect(X(px), Y(py), pw * SC, ph * SC);
      g2.fillStyle = '#ff9cb8'; g2.font = '700 18px "Space Mono", monospace'; g2.textAlign = 'center';
      g2.fillText('PROD', X(px + pw / 2), Y(py + ph / 2) + 2); g2.font = '700 10px "Space Mono", monospace'; g2.fillText('ikke rør', X(px + pw / 2), Y(py + ph / 2) + 16);
      // tokens (the hallucinated ones flicker)
      for (const t of G.toks) {
        if (!t.on) continue;
        g2.globalAlpha = t.fake ? 0.45 + 0.4 * Math.abs(Math.sin(time * 6 + t.x)) : 1;
        g2.fillStyle = t.fake ? '#c9a6ff' : '#ffd23f';
        g2.beginPath(); g2.arc(X(t.x), Y(t.y), 4, 0, 6.2832); g2.fill();
      }
      g2.globalAlpha = 1;
      // power-ups
      g2.font = '18px sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      for (const u of G.pows) {
        if (!u.on) continue;
        g2.fillStyle = '#241a13'; g2.beginPath(); g2.arc(X(u.x), Y(u.y), 13, 0, 6.2832); g2.fill();
        g2.lineWidth = 2; g2.strokeStyle = '#ffd23f'; g2.stroke();
        g2.fillStyle = '#fff3e3'; g2.fillText(POW[u.kind].icon, X(u.x), Y(u.y) + 1);
      }
      // helpers
      for (const h of G.helpers) { g2.fillStyle = h.o.color; g2.globalAlpha = 0.8; g2.beginPath(); g2.arc(X(h.x), Y(h.y), 6, 0, 6.2832); g2.fill(); g2.globalAlpha = 1; }
      // agents: big ones first, so small ones stay visible on top
      const order = [...G.list].sort((a, b) => b.mass - a.mass);
      for (const p of order) {
        const x = X(p.dx), y = Y(p.dy), r = radius(p.dm) * SC;
        g2.globalAlpha = p.spawn > 0 ? 0.5 + 0.5 * Math.abs(Math.sin(time * 10)) : 1;
        g2.fillStyle = p.color; g2.beginPath(); g2.arc(x, y, r, 0, 6.2832); g2.fill();
        g2.lineWidth = 2.5; g2.strokeStyle = inkFor(p.color); g2.stroke();
        g2.globalAlpha = 1;
        if (p.fx.sandbox > 0) { g2.lineWidth = 3; g2.strokeStyle = '#8fe3a2'; g2.beginPath(); g2.arc(x, y, r + 5, 0, 6.2832); g2.stroke(); }
        if (p.fx.magnet > 0) {
          // the magnet's reach, inside the field only
          g2.save(); g2.beginPath(); g2.rect(MX, MY, W * SC, H * SC); g2.clip();
          g2.lineWidth = 2.5; g2.strokeStyle = 'rgba(255,210,63,.55)'; g2.setLineDash([4, 7]); g2.lineDashOffset = -time * 20;
          g2.beginPath(); g2.arc(x, y, r + MAG * SC, 0, 6.2832); g2.stroke(); g2.restore();
        }
        if (p.fx.inject > 0) { g2.lineWidth = 3; g2.strokeStyle = '#ff6f9c'; g2.setLineDash([4, 4]); g2.beginPath(); g2.arc(x, y, r + 5, time * 4, time * 4 + 5); g2.stroke(); g2.setLineDash([]); }
        if (p.frozen > 0) { g2.fillStyle = '#ff6f9c'; g2.font = '800 13px "Space Mono", monospace'; g2.fillText('429', x, y - r - 10); }
        else {
          const on = [p.fx.cache > 0 && '⚡', p.fx.mult > 0 && '×2', p.fx.magnet > 0 && '📄'].filter(Boolean).join(' ');
          if (on) { g2.font = '700 13px sans-serif'; g2.fillStyle = '#ffd23f'; g2.fillText(on, x, y + r + 12); }
        }
      }
      // swallows: pulled in, a ring, a burst, +Nk rising
      for (const f of G.fx) {
        const a = f.a, ax = X(a.dx), ay = Y(a.dy), ar = radius(a.dm) * SC;
        const q = Math.min(1, f.t / 0.4), e = q * q;
        if (q < 1) {
          g2.globalAlpha = 1 - q * 0.4; g2.fillStyle = f.color;
          g2.beginPath(); g2.arc(X(f.x) + (ax - X(f.x)) * e, Y(f.y) + (ay - Y(f.y)) * e, f.r * SC * (1 - e), 0, 6.2832); g2.fill();
        }
        const k = (f.t - 0.32) / 0.7;
        if (k > 0 && k < 1) {
          const o = 1 - Math.pow(1 - k, 3);
          g2.globalAlpha = 1 - k; g2.lineWidth = 5 * (1 - k) + 2; g2.strokeStyle = a.color;
          g2.beginPath(); g2.arc(ax, ay, ar + 8 + 46 * o, 0, 6.2832); g2.stroke();
          g2.fillStyle = f.color;
          for (let i = 0; i < 10; i++) { const an = i / 10 * 6.2832 + f.n; g2.beginPath(); g2.arc(ax + Math.cos(an) * (ar + 54 * o), ay + Math.sin(an) * (ar + 54 * o), 4 * (1 - k) + 1, 0, 6.2832); g2.fill(); }
        }
        const t2 = (f.t - 0.32) / 1.25;
        if (t2 > 0 && t2 < 1) {
          g2.globalAlpha = t2 > 0.7 ? (1 - t2) / 0.3 : 1;
          g2.font = '800 24px "Bricolage Grotesque", sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
          const ty = ay - ar - 18 - 34 * (1 - Math.pow(1 - t2, 2));
          g2.lineWidth = 6; g2.lineJoin = 'round'; g2.strokeStyle = '#16100b'; g2.strokeText(`+${f.n}k`, ax, ty);
          g2.fillStyle = '#ffd23f'; g2.fillText(`+${f.n}k`, ax, ty);
        }
        g2.globalAlpha = 1;
      }
      // names on top of everything
      g2.textBaseline = 'alphabetic';
      if (G.phase === 'done') { g2.fillStyle = 'rgba(18,12,8,.72)'; g2.fillRect(MX, MY, W * SC, H * SC); return; }
      for (const p of order) {
        const x = X(p.dx), y = Y(p.dy), r = radius(p.dm) * SC;
        g2.font = `700 ${r > 16 ? 13 : 11}px "Space Mono", monospace`;
        g2.lineWidth = 4; g2.lineJoin = 'round'; g2.strokeStyle = 'rgba(22,16,11,.9)';
        const ty = r > 16 ? y + 4 : y - r - 6;
        g2.strokeText(p.name, x, ty); g2.fillStyle = '#fff3e3'; g2.fillText(p.name, x, ty);
      }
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
      if (G.phase === 'lobby' || G.phase === 'fight') step(dt); else grow(dt);
      for (const f of G.fx) f.t += dt;
      G.fx = G.fx.filter((f) => f.t < 1.6);
      draw(time);
    });

    // ---------- steps ----------
    const stop = () => { if (G && G.live && (G.phase === 'lobby' || G.phase === 'fight')) relaySend({ type: 'tio-end', winner: '', name: '', ranks: [] }); };
    const reset = () => { stop(); P.cue?.el.remove(); P.legend?.remove(); svg.innerHTML = ''; P = {}; G = null; };
    const play = (i, instant) => {
      const tl = gsap.timeline();
      const live = !instant && !ctx.deck?.instant;
      if (i === 0) {
        G = fresh();
        G.live = live;
        G.phase = 'lobby';
        G.toks = Array.from({ length: NTOK }, () => newTok({}));
        G.pows = Array.from({ length: NPOW }, () => newPow({}));
        side();
        if (live) tl.call(() => relaySend({ type: 'tio-open' }), null, 0.3);
        else if (memo) memo.forEach(([n, s, c], k) => { const p = add(`m${k}`, { name: n }); p.score = s; p.color = c; });
        P.cue = startCue(ctx, { x: 1050, y: 572, w: 460, line: 'Bli med fra telefonen på <b>ved.atladeus.com</b>' });
        P.legend = legend(ctx);
      }
      if (i === 1) {
        P.cue?.hide();
        P.legend?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished.then(() => P.legend?.remove());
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
