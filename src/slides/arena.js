import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { defs, GOLD_STYLE } from '../engine/juice.js';
import { onRelay, relaySend, relayState, relayControl } from '../engine/relay.js';
import { startCue } from '../engine/startcue.js';

/*
  The arena (Bak kulissene, after the game): every phone is a controller. A joystick to move,
  a button to shoot, three lives. Last one standing wins. The TV shows the whole arena; each phone
  shows the whole arena too, with its own dot labelled Du.
    0. The arena opens. Phones join as dots and can move (no shooting yet).
    1. Start: 3-2-1, then the fight. After 8 s the ring closes in; outside it you lose lives.
       The last one left is named on the left. The presenter can click on at any moment.

  Who decides what:
    phones   their own position and facing (so steering is instant on the phone), and when they fire
    deck     everything else: bullets, hits, lives, the ring, who is out, the winner; and bots when
             fewer than three phones play (six bots with none, so the slide always works)
    relay    passes positions in and the state (~12 a second) out. See ved/src/worker.js.

  Look: a lit stage floor in the talk's warm colours with an orange neon rim and chasing bulbs,
  glossy balls with ink outlines, glowing bullets with trails, gold lettering (juice.js). Every
  static thing (glow, floor, rim) is painted once into a cached canvas; per frame only the
  moving things are drawn (no canvas filters). Feedback: hits flash, ring out and spark; a knockout
  bursts and slams UTE with who did it; the board on the left re-sorts live; the winner gets a
  podium in the arena (the ball flies up onto it), a crown and confetti.

  Layout zones (svg units):
    tip      x 80–540, y 110–240
    count    x 80–540: label y 290, number y 412, sub y 468, one pip per player y 498
    board    x 80–540: label y 556, five rows y 596–740 (the lobby and the fight)
    winner   x 80–540: label y 556, name y 630 (replaces the board when the round ends)
    arena    canvas, circle centred (1060, 430), radius 315 (x 745–1375, y 115–745; clear of the title block); countdown over it
*/

// the same numbers are in ved/public/js/arena.js (the phone)
const PR = 18, SPEED = 210, BSPD = 420, BLIFE = 1.15, BR = 6, CD = 0.45, INV = 0.7, HP = 3;
const HOLD = 8, SHRINK = 30, RING_MIN = 0.12, RING_HIT = 2.5;
const CX = 1060, CY = 430, RAD = 315;
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const INK = '#16100b';
const CONF = ['#ff5a1f', '#ffd23f', '#fff3e3', '#ff6f9c', '#ff9a3d', '#ffe9b8'];
const colorOf = (n) => DOT[((n || 1) - 1 + DOT.length * 100) % DOT.length];
const arenaR = (n) => Math.round(Math.max(300, Math.min(720, 250 + 48 * Math.sqrt(Math.max(1, n)))));
const backOut = (t, s = 2.2) => { t = Math.min(1, Math.max(0, t)) - 1; return t * t * ((s + 1) * t + s) + 1; };
const bounce = (t) => { t = Math.min(1, Math.max(0, t)); const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
const rnd = (a, b) => a + Math.random() * (b - a);
// the podium in the arena: [rank, centre x, step height]
const POD = [[2, CX - 132, 96], [1, CX, 146], [3, CX + 132, 66]], POD_Y = 650, POD_W = 122, POD_R = 30;

// the gloss over every round body: a soft highlight up left, a shade underneath, a warm rim light (painted once)
let glossC = null;
function gloss() {
  if (glossC) return glossC;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  let gr = g.createRadialGradient(54, 44, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.72, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 6.2832); g.fill();
  gr = g.createRadialGradient(46, 40, 2, 46, 40, 40);
  gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(0.4, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 6.2832); g.fill();
  g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(42, 32, 15, 8, -0.6, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(255,200,140,.45)'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 55, 0.2, 1.5); g.stroke();
  glossC = c; return c;
}
// a gold crown for the winner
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
// an n-point star (hit flashes, muzzle flashes)
function star(g, x, y, r, n, inner) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.2832 - Math.PI / 2, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
}
// slammed lettering on the canvas: an ink rim, a drop for depth, a warm gradient face
function slamText(g, str, x, y, size, top, bottom, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k);
  g.font = `800 ${size}px "Bricolage Grotesque", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = size * 0.3; g.strokeStyle = INK;
  g.strokeText(str, 0, size * 0.1); g.strokeText(str, 0, 0);
  const tg = g.createLinearGradient(0, -size / 2, 0, size / 2); tg.addColorStop(0, '#fff8e8'); tg.addColorStop(0.45, top); tg.addColorStop(1, bottom);
  g.fillStyle = tg; g.fillText(str, 0, 0);
  g.restore(); g.textBaseline = 'alphabetic';
}

// the hot gradient for «Kjør!» and the UTE label (the gold one is juice.js's)
function hotDefs(svg) {
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  d.innerHTML = `<linearGradient id="arHot" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="#fff3e3"/><stop offset=".4" stop-color="#ffb27a"/><stop offset=".75" stop-color="#ff5a1f"/><stop offset="1" stop-color="#a8320a"/></linearGradient>`;
  svg.prepend(d);
}

let memo = null; // the last round's winner, for going back to this slide

export default {
  id: 'arena',
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: 'Arenaen',
  steps: 2,
  notes: [
    'Nå er telefonene håndkontrollere. Styr med venstre tommel, skyt med høyre. Øv dere litt.',
    'Klikk for start. Tre liv hver. Ringen krymper etter 8 sekunder. Klikk videre når dere vil.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Spillet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Sist <em>igjen</em><br>vinner.</h2>
      <canvas data-bg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>`;
    const cv = ctx.$('canvas');
    const g2 = cv.getContext('2d');
    const svg = D.stage(el);
    const tip = ctx.$('.tip');
    let K = null; // juice's gradients for this svg

    let P = {};
    let G = null; // the game
    const fresh = () => ({
      R: 400, phase: 'idle', t: 0, start: 0, players: new Map(), list: [], bullets: [], fx: [], hits: [], conf: [],
      sendT: 0, rosterT: 0, rosterDirty: false, idx: 0, total: 0, winner: null, ringR: 400, shown: 0, shake: 0, amp: 0, ringT0: -1, rain: 0,
    });

    // ---------- players ----------
    const add = (id, { name, n, bot = false, x, y } = {}) => {
      if (G.players.has(id)) return G.players.get(id);
      const k = G.idx++;
      const a = Math.random() * Math.PI * 2, d = G.R * (0.35 + Math.random() * 0.45);
      const p = {
        k, id, name: name || 'Gjest', n: n || 0, bot, color: bot ? DOT[(k + 3) % DOT.length] : colorOf(n || k + 1),
        x: x ?? Math.cos(a) * d, y: y ?? Math.sin(a) * d, a: Math.random() * 6.28, hp: HP, alive: true,
        sx: 0, sy: 0, inv: 0, cd: 0, ringT: 0, shake: 0, flash: 0, rank: 0, sq: 0, born: G.t, recoil: 0, hits: 0,
        // the drawn position eases toward the reported one (phones report ~15 times a second)
        dx: 0, dy: 0, tx: 0, ty: 0, wander: 0, aim: 0, mode: 'run',
      };
      p.dx = p.tx = p.x; p.dy = p.ty = p.y;
      G.players.set(id, p); G.list.push(p); G.rosterDirty = true;
      return p;
    };
    const personFor = (id) => (relayState.people || []).find((q) => q.id === id);
    const alive = () => G.list.filter((p) => p.alive);

    // ---------- the relay ----------
    const offRelay = onRelay((m) => {
      if (!G || G.phase === 'idle' || G.phase === 'done') return;
      if (m.type === 'apos' || m.type === 'afire') {
        let p = G.players.get(m.id);
        if (!p) {
          if (G.phase !== 'lobby') return;          // the round has started: watch this one
          const q = personFor(m.id);
          p = add(m.id, { name: q?.name, n: q?.n, x: m.x, y: m.y });
          pop(p);
        }
        if (!p.alive) return;
        p.tx = m.x; p.ty = m.y; p.a = m.a / 100;
        if (m.type === 'afire') fire(p, m.x, m.y, m.a / 100);
      }
      if (m.type === 'acheer') {
        const live = alive();
        const from = G.players.get(m.id);
        if (live.length) sparks(live[Math.floor(Math.random() * live.length)], from?.color || '#ffd23f');
      }
    });

    // ---------- the game ----------
    const fire = (p, x, y, a) => {
      if (G.phase !== 'fight' || G.t < G.start) return;
      // phones keep their own cooldown; network jitter can bunch two shots, so this only stops floods
      if (!p.bot && p.cd > 0) return;
      p.cd = p.bot ? CD : 0.12;
      p.recoil = 1;
      G.bullets.push({ o: p, x: x + Math.cos(a) * (PR + 4), y: y + Math.sin(a) * (PR + 4), vx: Math.cos(a) * BSPD, vy: Math.sin(a) * BSPD, life: BLIFE, px: x, py: y });
      G.fx.push({ kind: 'muzzle', x: x + Math.cos(a) * (PR + 6), y: y + Math.sin(a) * (PR + 6), t: 0, dur: 0.16 });
    };
    // every bullet that lands counts (two quick hits are two lives); the white ring after a hit is
    // only a flash, not a shield
    const hurt = (p, by, b) => {
      if (!p.alive) return;
      p.hp -= 1; p.inv = INV; p.shake = 0.3; p.flash = 1; p.sq = 1;
      G.hits.push(p.k, by ? by.k : -1);
      if (by) { by.hits += 1; by.bump = G.t; }
      burst(p, by ? by.color : '#ff5a1f', b ? Math.atan2(b.vy, b.vx) : null);
      kick(0.2, 5);
      if (p.hp <= 0) die(p, by);
    };
    const die = (p, by) => {
      p.alive = false;
      const left = alive().length;
      p.rank = left + 1;
      shatter(p, by);
      kick(0.4, 12);
      D.milestone(0.5);
      if (!p.bot) relaySend({ type: 'arena-out', id: p.id, rank: p.rank, total: G.total, by: by ? by.name : 'Ringen' }, relayControl);
      if (left <= 1) finish(left === 1 ? alive()[0] : p);
    };
    const finish = (w) => {
      if (G.phase !== 'fight') return;
      G.phase = 'done';
      G.winner = w;
      G.winT = G.t;
      G.wx = X(w.dx); G.wy = Y(w.dy); // where the winner stood: the flight to the podium starts here
      w.rank = 1;
      memo = { name: w.name, color: w.color, total: G.total };
      relaySend({ type: 'arena-end', winner: w.bot ? '' : w.id, name: w.name }, relayControl);
      showWinner(w, true);
    };

    // a bot plays by the phones' rules: one stick, so it shoots where it is heading. It takes turns:
    // a run at the nearest player (shooting when roughly lined up), then a dodge away, no shots.
    // It turns at a limited rate and aims a little off, so a person can outplay it.
    const bot = (p, dt) => {
      const others = alive().filter((q) => q !== p);
      const t = others.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      p.wander -= dt;
      if (p.wander <= 0) { p.mode = p.mode === 'run' ? 'dodge' : 'run'; p.wander = p.mode === 'run' ? 1.2 + Math.random() : 0.8 + Math.random() * 1.2; p.aim = (Math.random() - 0.5) * 0.5; }
      let want = p.a, go = 0.5;
      if (t && G.phase === 'fight') {
        const ang = Math.atan2(t.y - p.y, t.x - p.x), d = Math.hypot(t.x - p.x, t.y - p.y);
        if (p.mode === 'run') { want = ang + p.aim; go = d < 150 ? 0.25 : 0.85; }
        else { want = ang + (p.aim > 0 ? 1 : -1) * 2.2; go = 0.85; }
        const off = Math.abs(Math.atan2(Math.sin(ang - p.a), Math.cos(ang - p.a)));
        if (p.mode === 'run' && off < 0.3 && p.cd <= 0 && d < 380 && G.t > G.start && Math.random() < dt * 1.6) fire(p, p.x, p.y, p.a);
      } else want = p.a + (p.aim || 0.3) * dt * 4;
      // stay inside the ring: head back in
      const r = Math.hypot(p.x, p.y), lim = Math.min(G.R, G.ringR) - PR * 2;
      if (r > lim * 0.85) want = Math.atan2(-p.y, -p.x);
      // turn toward where it wants to go, at most ~3.5 rad a second
      const da = Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a));
      p.a += Math.max(-3.5 * dt, Math.min(3.5 * dt, da));
      const sp = go * SPEED;
      p.tx = p.x + Math.cos(p.a) * sp * dt; p.ty = p.y + Math.sin(p.a) * sp * dt;
      const rr = Math.hypot(p.tx, p.ty);
      if (rr > G.R - PR) { p.tx *= (G.R - PR) / rr; p.ty *= (G.R - PR) / rr; }
      p.x = p.tx; p.y = p.ty;
    };

    const step = (dt) => {
      G.t += dt;
      const fight = G.phase === 'fight' && G.t >= G.start;
      // the ring: still for 8 s, then it closes in over 30 s
      if (G.phase === 'fight') {
        const k = Math.max(0, Math.min(1, (G.t - G.start - HOLD) / SHRINK));
        G.ringR = G.R * (1 - (1 - RING_MIN) * (k * k * (3 - 2 * k)));
        if (k > 0 && G.ringT0 < 0) { G.ringT0 = G.t; kick(0.25, 6); }
      }
      for (const p of G.list) {
        if (p.bot && p.alive) bot(p, dt);
        else if (p.alive) { p.x = p.tx; p.y = p.ty; }
        // the drawn dot eases after the reported one: smooth at 15 updates a second
        const e = 1 - Math.exp(-dt * (p.bot ? 30 : 14));
        p.dx += (p.x - p.dx) * e; p.dy += (p.y - p.dy) * e;
        p.cd = Math.max(0, p.cd - dt); p.inv = Math.max(0, p.inv - dt);
        p.shake = Math.max(0, p.shake - dt); p.flash = Math.max(0, p.flash - dt * 3);
        p.sq = Math.max(0, p.sq - dt * 2.6); p.recoil = Math.max(0, p.recoil - dt * 7);
        if (fight && p.alive) {
          if (Math.hypot(p.x, p.y) > G.ringR) {
            p.ringT += dt;
            if (p.ringT >= RING_HIT) { p.ringT = 0; p.inv = 0; hurt(p, null); }
          } else p.ringT = Math.max(0, p.ringT - dt);
        }
      }
      // bullets
      for (const b of G.bullets) {
        b.px = b.x; b.py = b.y;
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (Math.hypot(b.x, b.y) > G.R) { b.life = 0; G.fx.push({ kind: 'clank', x: b.x, y: b.y, t: 0, dur: 0.3 }); }
        if (b.life <= 0 || !fight) continue;
        for (const p of G.list) {
          if (p === b.o || !p.alive) continue;
          if (Math.hypot(p.x - b.x, p.y - b.y) < PR + BR) { b.life = 0; hurt(p, b.o, b); break; }
        }
      }
      G.bullets = G.bullets.filter((b) => b.life > 0);
      // effects
      const mv = (q) => { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * (q.drag || 2.2); q.vy *= 1 - dt * (q.drag || 2.2); q.vy += (q.grav || 0) * dt; q.r += q.vr * dt; };
      for (const f of G.fx) { f.t += dt; f.parts?.forEach(mv); f.conf?.forEach(mv); }
      G.fx = G.fx.filter((f) => f.t < f.dur);
      G.shake = Math.max(0, G.shake - dt);
      // the count on the left: counts to the new number with a pop
      const n = G.phase === 'lobby' ? G.list.length : alive().length;
      if (n !== G.shown && P.num) {
        const from = Math.max(0, G.shown);
        G.shown = n;
        const o = { v: from };
        gsap.to(o, { v: n, duration: Math.min(0.6, 0.12 * Math.abs(n - from) + 0.1), ease: 'power2.out', onUpdate: () => { if (P.num) P.num.textContent = Math.round(o.v); } });
        gsap.fromTo(P.num, { scale: 1.3, svgOrigin: '80 392' }, { scale: 1, svgOrigin: '80 392', duration: 0.5, ease: 'back.out(3)' });
      }
      if (P.sub && G.phase !== 'lobby') P.sub.textContent = `av ${G.total}`;
      paintBoard();
      // out to the phones
      G.sendT -= dt; G.rosterT -= dt;
      if (G.rosterDirty || G.rosterT <= 0) {
        G.rosterDirty = false; G.rosterT = 3;
        relaySend({ type: 'arena-roster', list: G.list.map((p) => [p.k, p.id, p.name, p.color]) }, relayControl);
      }
      if (G.sendT <= 0) {
        G.sendT = 1 / 12;
        const r = (v) => Math.round(v);
        relaySend({
          type: 'arena-state', r: r(G.ringR), R: G.R,
          p: G.list.filter((p) => p.alive).flatMap((p) => [p.k, r(p.x), r(p.y), r(p.a * 100), p.hp]),
          b: G.bullets.flatMap((b) => [b.o.k, r(b.x), r(b.y), r(Math.atan2(b.vy, b.vx) * 100)]),
          h: G.hits, alive: alive().length, total: G.total || G.list.length,
        }, relayControl);
        G.hits = [];
      }
    };

    // ---------- effects ----------
    const kick = (dur, amp) => { G.amp = Math.max(amp, G.shake > 0 ? G.amp : 0); G.shake = Math.max(G.shake, dur); G.shakeDur = G.shake; };
    const pop = (p) => { p.born = G.t; G.fx.push({ kind: 'pop', p, t: 0, dur: 0.6 }); };
    const burst = (p, color, dir) => {
      const parts = Array.from({ length: 12 }, (_, i) => {
        // sparks fly on along the bullet's path, in a cone
        const a = dir == null ? (i / 12) * 6.28 + Math.random() * 0.5 : dir + (Math.random() - 0.5) * 2.2, s = 220 + Math.random() * 240;
        return { x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, drag: 4.5, kind: i % 3 };
      });
      G.fx.push({ kind: 'hit', p, color, parts, t: 0, dur: 0.55 });
    };
    const shatter = (p, by) => {
      const parts = Array.from({ length: 6 }, (_, i) => {
        const a = (i + 0.5) / 6 * 6.28, s = 110 + Math.random() * 80;
        return { x: p.dx, y: p.dy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 0, vr: (Math.random() - 0.5) * 9, a0: i / 6 * 6.28 };
      });
      const conf = Array.from({ length: 26 }, () => {
        const a = Math.random() * 6.28, s = 160 + Math.random() * 260;
        return { x: p.dx, y: p.dy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, r: Math.random() * 6, vr: (Math.random() - 0.5) * 16, drag: 2.4, grav: 260, c: CONF[Math.floor(Math.random() * CONF.length)], w: rnd(7, 12), h: rnd(4, 6) };
      });
      G.fx.push({ kind: 'die', p, parts, conf, who: `${by ? by.name : 'Ringen'} → ${p.name}`, whoC: by ? by.color : '#ff5a1f', t: 0, dur: 1.7 });
    };
    const sparks = (p, color) => {
      const parts = Array.from({ length: 8 }, () => {
        const a = Math.random() * 6.28, s = 50 + Math.random() * 60;
        return { x: p.dx + Math.cos(a) * (PR + 8), y: p.dy + Math.sin(a) * (PR + 8), vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, r: 0, vr: 0 };
      });
      G.fx.push({ kind: 'spark', color, parts, t: 0, dur: 1 });
    };

    // ---------- drawing (canvas, in the slide's 1600×900 units) ----------
    const S = () => RAD / G.R;
    const X = (x) => CX + x * S(), Y = (y) => CY + y * S();
    const disc = (x, y, r, fill, ink, w = 2.5) => {
      g2.beginPath(); g2.arc(x, y, r, 0, 6.2832);
      g2.fillStyle = fill; g2.fill();
      if (ink) { g2.lineWidth = w; g2.strokeStyle = ink; g2.stroke(); }
    };
    // the stage: a warm glow, the lit floor with its grid, the orange neon rim. Painted once per size.
    let bg = null, bgKey = '';
    const paintBg = (k) => {
      const c = document.createElement('canvas'); c.width = Math.ceil(1600 * k); c.height = Math.ceil(900 * k);
      const g = c.getContext('2d'); g.scale(k, k);
      // a warm pool of light under the arena
      let gr = g.createRadialGradient(CX, CY + 30, 80, CX, CY + 30, RAD + 230);
      gr.addColorStop(0, 'rgba(255,122,47,.30)'); gr.addColorStop(0.55, 'rgba(194,65,12,.11)'); gr.addColorStop(1, 'rgba(194,65,12,0)');
      g.fillStyle = gr; g.fillRect(CX - RAD - 240, CY - RAD - 240, (RAD + 240) * 2, (RAD + 240) * 2);
      // the rim's outer glow (several soft strokes; painted once, so no filter cost)
      for (const [w, a] of [[46, 0.05], [32, 0.08], [22, 0.12]]) { g.beginPath(); g.arc(CX, CY, RAD + 4, 0, 6.2832); g.lineWidth = w; g.strokeStyle = `rgba(255,90,31,${a})`; g.stroke(); }
      // the floor
      g.save(); g.beginPath(); g.arc(CX, CY, RAD, 0, 6.2832); g.clip();
      gr = g.createRadialGradient(CX - 60, CY - 90, 20, CX, CY, RAD);
      gr.addColorStop(0, '#46301e'); gr.addColorStop(0.45, '#2c1d12'); gr.addColorStop(0.85, '#1a120b'); gr.addColorStop(1, '#100a06');
      g.fillStyle = gr; g.fillRect(CX - RAD, CY - RAD, RAD * 2, RAD * 2);
      const s = RAD / G.R, st = 80 * s;
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,190,120,.10)';
      for (let gx = CX - Math.floor(RAD / st) * st; gx < CX + RAD; gx += st) { g.beginPath(); g.moveTo(gx, CY - RAD); g.lineTo(gx, CY + RAD); g.stroke(); }
      for (let gy = CY - Math.floor(RAD / st) * st; gy < CY + RAD; gy += st) { g.beginPath(); g.moveTo(CX - RAD, gy); g.lineTo(CX + RAD, gy); g.stroke(); }
      // a centre mark and a ring painted on the floor
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,90,31,.16)';
      g.beginPath(); g.arc(CX, CY, RAD * 0.5, 0, 6.2832); g.stroke();
      g.beginPath(); g.arc(CX, CY, RAD * 0.14, 0, 6.2832); g.stroke();
      // the light pooled on the floor
      gr = g.createRadialGradient(CX, CY - RAD * 0.3, 10, CX, CY - RAD * 0.3, RAD * 1.1);
      gr.addColorStop(0, 'rgba(255,233,184,.10)'); gr.addColorStop(1, 'rgba(255,233,184,0)');
      g.fillStyle = gr; g.fillRect(CX - RAD, CY - RAD, RAD * 2, RAD * 2);
      // inner shadow at the wall
      gr = g.createRadialGradient(CX, CY, RAD * 0.8, CX, CY, RAD);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)');
      g.fillStyle = gr; g.fillRect(CX - RAD, CY - RAD, RAD * 2, RAD * 2);
      g.restore();
      // the rim: a dark band, a beveled neon tube, a highlight on top
      g.beginPath(); g.arc(CX, CY, RAD + 5, 0, 6.2832); g.lineWidth = 18; g.strokeStyle = '#1e130b'; g.stroke();
      const lg = g.createLinearGradient(0, CY - RAD, 0, CY + RAD);
      lg.addColorStop(0, '#ffe2b8'); lg.addColorStop(0.35, '#ff8a3d'); lg.addColorStop(0.75, '#ff5a1f'); lg.addColorStop(1, '#a8320a');
      g.beginPath(); g.arc(CX, CY, RAD + 5, 0, 6.2832); g.lineWidth = 9; g.strokeStyle = lg; g.stroke();
      g.beginPath(); g.arc(CX, CY, RAD + 6, Math.PI * 1.12, Math.PI * 1.88); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.arc(CX, CY, RAD - 4, 0, 6.2832); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(CX, CY, RAD + 14, 0, 6.2832); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      return c;
    };
    // one round body: a soft shadow, the facing wedge, a glossy ball that fills a third per life
    const ball = (x, y, r, a, color, hp, flash, wedge = true) => {
      g2.fillStyle = 'rgba(0,0,0,.4)'; g2.beginPath(); g2.ellipse(2, r * 0.75, r * 0.95, r * 0.4, 0, 0, 6.2832); g2.fill();
      if (wedge) {
        g2.beginPath();
        g2.moveTo(Math.cos(a) * (r + 13), Math.sin(a) * (r + 13));
        g2.lineTo(Math.cos(a + 0.46) * (r + 1), Math.sin(a + 0.46) * (r + 1));
        g2.lineTo(Math.cos(a - 0.46) * (r + 1), Math.sin(a - 0.46) * (r + 1));
        g2.closePath(); g2.fillStyle = '#fff3e3'; g2.fill(); g2.lineWidth = 3; g2.lineJoin = 'round'; g2.strokeStyle = INK; g2.stroke();
      }
      disc(0, 0, r, '#2a1d14');
      g2.save(); g2.beginPath(); g2.arc(0, 0, r, 0, 6.2832); g2.clip();
      g2.fillStyle = color; g2.fillRect(-r, r - (2 * r * hp) / HP, r * 2, (2 * r * hp) / HP);
      g2.drawImage(gloss(), -r, -r, r * 2, r * 2);
      if (flash > 0) { g2.fillStyle = `rgba(255,248,232,${flash})`; g2.fillRect(-r, -r, r * 2, r * 2); }
      g2.restore();
      g2.beginPath(); g2.arc(0, 0, r, 0, 6.2832); g2.lineWidth = 3.5; g2.strokeStyle = INK; g2.stroke();
    };
    const nameTag = (n, x, y, win, small) => {
      g2.textAlign = 'center'; g2.lineJoin = 'round';
      g2.font = win ? '800 26px "Bricolage Grotesque", sans-serif' : `700 ${small ? 14 : 16}px "Space Mono", monospace`;
      g2.lineWidth = win ? 7 : 5; g2.strokeStyle = 'rgba(22,16,11,.92)'; g2.strokeText(n, x, y);
      g2.fillStyle = win ? '#ffe27a' : '#fff3e3'; g2.fillText(n, x, y);
    };
    const draw = (time) => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      g2.setTransform(1, 0, 0, 1, 0, 0);
      g2.clearRect(0, 0, cv.width, cv.height);
      if (!G || !P.on || !w) return;
      const k = (w * dpr) / 1600;
      const key = `${cv.width}|${G.R}`;
      if (key !== bgKey) { bg = paintBg(k); bgKey = key; }
      // screen shake on big hits
      const sk = G.shake > 0 ? G.amp * (G.shake / (G.shakeDur || 0.3)) : 0;
      const ox = sk ? (Math.random() * 2 - 1) * sk : 0, oy = sk ? (Math.random() * 2 - 1) * sk : 0;
      g2.globalAlpha = P.on;
      g2.drawImage(bg, ox * k, oy * k);
      g2.setTransform(k, 0, 0, k, ox * k, oy * k);
      const s = S(), T = G.t, done = G.phase === 'done';
      // the rim's bulbs: a light chases round while the fight is on
      const chase = G.phase === 'fight' ? T * 6 : T * 1.5;
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * 6.2832, on = 0.35 + 0.65 * Math.max(0, Math.cos(i * 0.6 - chase));
        g2.globalAlpha = P.on * on;
        disc(CX + Math.cos(a) * (RAD + 5), CY + Math.sin(a) * (RAD + 5), 3.2, i % 2 ? '#ffe27a' : '#fff8ec');
      }
      g2.globalAlpha = P.on;
      // outside the ring: the danger zone
      const rr = Math.max(4, G.ringR * s);
      if (G.ringR < G.R - 1) {
        g2.save(); g2.beginPath(); g2.arc(CX, CY, RAD - 4, 0, 6.2832); g2.arc(CX, CY, rr, 0, 6.2832, true);
        g2.fillStyle = `rgba(255,90,31,${0.18 + 0.07 * Math.sin(time * 5)})`; g2.fill(); g2.restore();
      }
      if (G.phase === 'fight' || done) {
        // the ring: a neon tube (a soft outer stroke, a hot core, a light line) with lights chasing round
        g2.beginPath(); g2.arc(CX, CY, rr, 0, 6.2832);
        g2.lineWidth = 18; g2.strokeStyle = 'rgba(255,90,31,.16)'; g2.stroke();
        g2.lineWidth = 9; g2.strokeStyle = '#ff5a1f'; g2.stroke();
        g2.lineWidth = 3; g2.strokeStyle = 'rgba(255,236,210,.95)'; g2.stroke();
        g2.save(); g2.setLineDash([10, 26]); g2.lineDashOffset = -time * 60;
        g2.lineWidth = 5; g2.strokeStyle = '#fff8ec'; g2.lineCap = 'round'; g2.stroke(); g2.restore();
      }
      // bullets: a glowing trail, then a glossy ball in the shooter's colour
      g2.globalCompositeOperation = 'lighter';
      for (const b of G.bullets) {
        const x = X(b.x), y = Y(b.y);
        g2.lineCap = 'round';
        g2.lineWidth = BR * s * 3.2; g2.strokeStyle = b.o.color + '30'; g2.beginPath(); g2.moveTo(X(b.x - b.vx * 0.1), Y(b.y - b.vy * 0.1)); g2.lineTo(x, y); g2.stroke();
        g2.lineWidth = BR * s * 1.4; g2.strokeStyle = b.o.color + '99'; g2.beginPath(); g2.moveTo(X(b.x - b.vx * 0.055), Y(b.y - b.vy * 0.055)); g2.lineTo(x, y); g2.stroke();
      }
      g2.globalCompositeOperation = 'source-over';
      const gl = gloss();
      for (const b of G.bullets) {
        const x = X(b.x), y = Y(b.y), r = Math.max(5.5, BR * s * 1.25);
        disc(x, y, r, b.o.color, INK, 2.5);
        g2.drawImage(gl, x - r, y - r, r * 2, r * 2);
      }
      // players
      const tags = []; // names go on top, after every body, so no one covers a name
      for (const p of G.list) {
        if (!p.alive || (done && p === G.winner)) continue;
        const sh = p.shake > 0 ? Math.sin(p.shake * 90) * 5 * (p.shake / 0.3) : 0;
        const r = Math.max(11, PR * s), a = p.a;
        const x = X(p.dx) + sh - Math.cos(a) * p.recoil * 4, y = Y(p.dy) - Math.sin(a) * p.recoil * 4;
        // grows in with an overshoot; squashes when hit
        const born = backOut((T - p.born) / 0.45, 2.6);
        const q = p.sq, sx = 1 + 0.32 * q * Math.cos((1 - q) * 16), sy = 1 / sx;
        g2.save(); g2.translate(x, y); g2.scale(born * sx, born * sy);
        ball(x, y, r, a, p.color, p.hp, p.flash);
        g2.restore();
        if (p.inv > 0 && G.phase === 'fight') { g2.beginPath(); g2.arc(x, y, r + 6, 0, 6.2832); g2.lineWidth = 3; g2.strokeStyle = `rgba(255,248,232,${p.inv / INV * 0.7})`; g2.stroke(); }
        // outside the ring: a timer arc until the next lost life
        if (p.ringT > 0.05 && G.phase === 'fight') {
          g2.beginPath(); g2.arc(x, y, r + 8, -Math.PI / 2, -Math.PI / 2 + (p.ringT / RING_HIT) * 6.2832);
          g2.lineWidth = 5; g2.lineCap = 'round'; g2.strokeStyle = '#ff5a1f'; g2.stroke();
        }
        tags.push([p.name, x, y - r - 13]);
      }
      // every name, always: a little smaller while the arena is crowded
      for (const [n, tx, ty] of tags) nameTag(n, tx, ty, false, tags.length > 24);
      // hits, deaths, cheers, arrivals
      for (const f of G.fx) {
        const q = f.t / f.dur;
        if (f.kind === 'pop') {
          g2.beginPath(); g2.arc(X(f.p.dx), Y(f.p.dy), PR * s + 6 + q * 40, 0, 6.2832); g2.lineWidth = 5 * (1 - q) + 1; g2.strokeStyle = `rgba(255,210,63,${1 - q})`; g2.stroke();
        }
        if (f.kind === 'muzzle') {
          g2.globalAlpha = P.on * (1 - q); g2.fillStyle = '#fff3c4';
          star(g2, X(f.x), Y(f.y), 9 + q * 8, 5, 0.45); g2.fill();
          g2.globalAlpha = P.on;
        }
        if (f.kind === 'clank') {
          g2.beginPath(); g2.arc(X(f.x), Y(f.y), 4 + q * 16, 0, 6.2832); g2.lineWidth = 3; g2.strokeStyle = `rgba(255,243,227,${0.7 * (1 - q)})`; g2.stroke();
        }
        if (f.kind === 'hit') {
          const x = X(f.p.dx), y = Y(f.p.dy);
          // a white star flash, a shock ring, then sparks and shards along the bullet's path
          if (q < 0.35) {
            const e = q / 0.35;
            g2.globalAlpha = P.on * (1 - e); g2.fillStyle = '#fffaf0';
            star(g2, x, y, PR * s + 10 + e * 26, 8, 0.42); g2.fill();
          }
          g2.globalAlpha = P.on * (1 - q);
          g2.beginPath(); g2.arc(x, y, PR * s + 4 + (1 - (1 - q) ** 3) * 50, 0, 6.2832); g2.lineWidth = 7 * (1 - q) + 2; g2.strokeStyle = f.color; g2.stroke();
          g2.globalCompositeOperation = 'lighter'; g2.lineCap = 'round';
          for (const c of f.parts) {
            if (c.kind === 2) continue;
            g2.lineWidth = 4 * (1 - q) + 1.5; g2.strokeStyle = c.kind ? '#ffe27a' : '#fff8ec';
            g2.beginPath(); g2.moveTo(X(c.x), Y(c.y)); g2.lineTo(X(c.x - c.vx * 0.045), Y(c.y - c.vy * 0.045)); g2.stroke();
          }
          g2.globalCompositeOperation = 'source-over';
          for (const c of f.parts) {
            if (c.kind !== 2) continue;
            g2.save(); g2.translate(X(c.x), Y(c.y)); g2.rotate(c.r);
            g2.fillStyle = f.p.color; g2.strokeStyle = INK; g2.lineWidth = 2.5;
            g2.beginPath(); g2.moveTo(-6, -5); g2.lineTo(7, -2); g2.lineTo(1, 6); g2.closePath(); g2.fill(); g2.stroke();
            g2.restore();
          }
          g2.globalAlpha = P.on;
        }
        if (f.kind === 'die') {
          const r = Math.max(11, PR * s), x0 = X(f.p.dx), y0 = Y(f.p.dy);
          // a big flash and shock ring
          if (q < 0.22) {
            const e = q / 0.22;
            g2.globalAlpha = P.on * (1 - e); g2.fillStyle = '#fffbe0';
            star(g2, x0, y0, r + 20 + e * 60, 10, 0.4); g2.fill();
            g2.beginPath(); g2.arc(x0, y0, r + e * 120, 0, 6.2832); g2.lineWidth = 10 * (1 - e) + 2; g2.strokeStyle = f.p.color; g2.stroke();
          }
          // the ball breaks in six glossy pieces that drift apart and fade
          g2.globalAlpha = P.on * Math.max(0, 1 - q * 1.5);
          for (const c of f.parts) {
            g2.save(); g2.translate(X(c.x), Y(c.y)); g2.rotate(c.r);
            g2.beginPath(); g2.moveTo(0, 0); g2.arc(0, 0, r * (1 - q * 0.3), c.a0, c.a0 + 1.047); g2.closePath();
            g2.fillStyle = f.p.color; g2.fill(); g2.lineWidth = 3; g2.strokeStyle = INK; g2.stroke();
            g2.restore();
          }
          // confetti
          g2.globalAlpha = P.on * Math.min(1, (1 - q) * 2.5);
          for (const c of f.conf) {
            g2.save(); g2.translate(X(c.x), Y(c.y)); g2.rotate(c.r); g2.scale(1, Math.cos(c.r * 1.7));
            g2.fillStyle = c.c; g2.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); g2.restore();
          }
          // UTE: slams in with an overshoot, who did it under it; then it rises and fades
          const tq = Math.min(1, f.t / 0.32), up = Math.max(0, f.t - 0.9) * 30, sc = backOut(tq, 3);
          g2.globalAlpha = P.on * (f.t > 1.3 ? Math.max(0, 1 - (f.t - 1.3) / 0.4) : 1);
          const ly = Math.max(160, y0 - r - 34 - up);
          g2.save(); g2.translate(x0, ly); g2.rotate(-0.07);
          slamText(g2, 'UTE', 0, 0, 36, '#ffb27a', '#ff5a1f', 0.4 + sc * 0.6 + (1 - tq) * 0.9);
          g2.restore();
          if (f.t > 0.16) {
            const e2 = backOut((f.t - 0.16) / 0.3, 2.4);
            g2.save(); g2.translate(x0, ly + 30); g2.scale(e2, e2);
            g2.font = '700 15px "Space Mono", monospace'; g2.textAlign = 'center'; g2.lineJoin = 'round';
            g2.lineWidth = 5; g2.strokeStyle = 'rgba(22,16,11,.92)'; g2.strokeText(f.who, 0, 0);
            g2.fillStyle = '#fff3e3'; g2.fillText(f.who, 0, 0);
            g2.restore();
          }
          g2.globalAlpha = P.on;
        }
        if (f.kind === 'land') {
          g2.globalAlpha = P.on * Math.min(1, (1 - q) * 2.5);
          for (const c of f.conf) {
            g2.save(); g2.translate(X(c.x), Y(c.y)); g2.rotate(c.r); g2.scale(1, Math.cos(c.r * 1.7));
            g2.fillStyle = c.c; g2.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); g2.restore();
          }
          g2.globalAlpha = P.on;
        }
        if (f.kind === 'spark') {
          g2.globalAlpha = P.on * (1 - q);
          for (const c of f.parts) { g2.fillStyle = f.color; star(g2, X(c.x), Y(c.y), 7, 5, 0.45); g2.fill(); g2.lineWidth = 2; g2.strokeStyle = INK; g2.stroke(); }
          g2.globalAlpha = P.on;
        }
      }
      // the ring starts to close: a label slams over it, then lifts away
      if (G.ringT0 >= 0 && G.phase === 'fight') {
        const rt = G.t - G.ringT0;
        if (rt < 2.6) {
          const sc = backOut(rt / 0.4, 2.6), a = rt > 2.1 ? (2.6 - rt) / 0.5 : 1;
          g2.globalAlpha = P.on * a;
          slamText(g2, 'RINGEN KRYMPER', CX, CY - rr + 62 - Math.max(0, rt - 2.1) * 30, 30, '#ffe27a', '#ff8a3d', 0.4 + 0.6 * sc + Math.max(0, 1 - rt / 0.4) * 0.8);
          g2.globalAlpha = P.on;
        }
      }
      if (done) podium(time);
      // the winner's confetti
      for (const c of G.conf) {
        g2.save(); g2.translate(c.x, c.y); g2.rotate(c.r); g2.scale(1, Math.cos(c.r * 1.3 + c.ph));
        g2.fillStyle = c.c; g2.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); g2.restore();
      }
      g2.globalAlpha = 1;
    };

    // the payoff: the arena dims, three steps rise, the winner's ball flies up onto the top one and
    // lands with a squash, a crown drops on, confetti rains; second and third drop onto their steps
    const podium = (time) => {
      const w = G.winner, wt = G.t - G.winT, s = S();
      const ranked = [...G.list].filter((p) => p !== w && p.rank).sort((a, b) => a.rank - b.rank);
      const who = { 1: w, 2: ranked[0], 3: ranked[1] };
      // dim the floor
      g2.save(); g2.beginPath(); g2.arc(CX, CY, RAD - 4, 0, 6.2832); g2.clip();
      g2.fillStyle = `rgba(16,10,6,${0.66 * Math.min(1, wt / 0.6)})`; g2.fillRect(CX - RAD, CY - RAD, RAD * 2, RAD * 2);
      // a spotlight cone from above onto the top step
      const sl = Math.min(1, Math.max(0, (wt - 0.9) / 0.5));
      if (sl > 0) {
        g2.globalCompositeOperation = 'lighter';
        const top = POD_Y - POD[1][2];
        const lg = g2.createLinearGradient(0, CY - RAD, 0, top);
        lg.addColorStop(0, 'rgba(255,226,150,0)'); lg.addColorStop(1, `rgba(255,226,150,${0.22 * sl})`);
        g2.fillStyle = lg; g2.beginPath(); g2.moveTo(CX - 24, CY - RAD); g2.lineTo(CX + 24, CY - RAD); g2.lineTo(CX + 110, top); g2.lineTo(CX - 110, top); g2.closePath(); g2.fill();
        g2.globalCompositeOperation = 'source-over';
      }
      g2.restore();
      // the steps
      for (const [rank, x, hgt] of POD) {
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
        // the top face's light edge and a sheen down the left
        g2.fillStyle = 'rgba(255,255,255,.45)'; g2.fillRect(x0 + 8, y0 + 5, POD_W - 16, 4);
        g2.fillStyle = 'rgba(255,255,255,.14)'; g2.fillRect(x0 + 10, y0 + 12, 12, Math.max(0, hh - 20));
        if (hh > 44) slamText(g2, String(rank), x, y0 + Math.min(hh * 0.55, 52), rank === 1 ? 46 : 36, '#fff3c4', rank === 1 ? '#c66a12' : '#a8320a');
      }
      // second and third: they drop onto their steps
      for (const [rank, x, hgt] of POD) {
        const p = who[rank];
        if (!p || rank === 1) continue;
        const e = bounce((wt - 0.9 - (rank - 2) * 0.15) / 0.6);
        if (wt < 0.9 + (rank - 2) * 0.15) continue;
        const y = POD_Y - hgt - POD_R * 0.8 - (1 - e) * 160;
        g2.save(); g2.translate(x, y); g2.scale(0.8, 0.8); ball(0, 0, POD_R, -Math.PI / 2, p.color, HP, 0, false); g2.restore();
        nameTag(p.name, x, y - POD_R * 0.8 - 12, false);
      }
      // the winner: flies from where it stood onto the top step, lands with a squash
      if (!w) return;
      const tx = CX, ty = POD_Y - POD[1][2] - POD_R, fly = Math.min(1, Math.max(0, (wt - 0.35) / 0.65));
      const fe = fly < 1 ? 1 - Math.pow(1 - fly, 3) : 1;
      const sx0 = G.wx ?? X(w.dx), sy0 = G.wy ?? Y(w.dy);
      const x = sx0 + (tx - sx0) * fe, y = sy0 + (ty - sy0) * fe - Math.sin(fly * Math.PI) * 110;
      const land = wt - 1.0, q = land > 0 ? Math.max(0, 1 - land * 2.6) : 0;
      const sxq = 1 + 0.3 * q * Math.cos((1 - q) * 14), syq = 1 / sxq;
      if (land > 0) {
        // a warm halo and rings that pulse out
        g2.globalCompositeOperation = 'lighter';
        const sg = g2.createRadialGradient(x, y, POD_R, x, y, POD_R + 100);
        sg.addColorStop(0, 'rgba(255,210,63,.35)'); sg.addColorStop(1, 'rgba(255,210,63,0)');
        g2.fillStyle = sg; g2.beginPath(); g2.arc(x, y, POD_R + 100, 0, 6.2832); g2.fill();
        g2.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 2; i++) {
          const ph = ((time * 0.8 + i * 0.5) % 1);
          g2.beginPath(); g2.arc(x, y, POD_R + 8 + ph * 50, 0, 6.2832); g2.lineWidth = 4; g2.strokeStyle = `rgba(255,210,63,${1 - ph})`; g2.stroke();
        }
      }
      const r = Math.max(PR * s, 11) + (POD_R - Math.max(PR * s, 11)) * fe;
      g2.save(); g2.translate(x, y + (land > 0 ? r * (1 - syq) : 0)); g2.scale(sxq, syq);
      const fill = land > 0 ? w.hp + (HP - w.hp) * Math.min(1, land / 0.45) : w.hp; // it fills back up as it lands
      ball(0, 0, r, w.a, w.color, Math.max(0.2, fill), land > 0 && land < 0.25 ? 1 - land / 0.25 : 0, land <= 0);
      g2.restore();
      if (land > 0.1) {
        crown(g2, x, y - r - 22 - (1 - backOut((land - 0.1) / 0.55, 2)) * 90, 1.2, time);
        nameTag(w.name, x, y - r - 58, true);
      } else nameTag(w.name, x, y - r - 13, false);
    };

    ctx.tick((t, dt) => {
      if (G && G.phase !== 'idle') step(dt);
      if (G && G.phase === 'done') {
        // the landing on the podium: a shake, a burst, then confetti rain over the arena
        const wt = G.t - G.winT;
        if (wt >= 1.0 && !G.landed) { G.landed = true; kick(0.35, 9); D.milestone(1); G.rain = 2.2; landBurst(); }
        if (G.rain > 0) {
          G.rain -= dt;
          for (let i = 0; i < 2; i++) G.conf.push({ x: rnd(CX - RAD, CX + RAD), y: CY - RAD - 30, vx: rnd(-40, 40), vy: rnd(140, 260), r: rnd(0, 6), vr: rnd(-8, 8), w: rnd(8, 14), h: rnd(4, 7), c: CONF[Math.floor(Math.random() * CONF.length)], ph: Math.random() * 6 });
        }
        for (const c of G.conf) { c.x += (c.vx + Math.sin(G.t * 3 + c.ph) * 40) * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
        G.conf = G.conf.filter((c) => c.y < CY + RAD + 30);
      }
      draw(t);
    });
    const landBurst = () => {
      const y = POD_Y - POD[1][2] - POD_R;
      const conf = Array.from({ length: 40 }, () => {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, s = 220 + Math.random() * 320;
        return { x: CX, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: Math.random() * 6, vr: (Math.random() - 0.5) * 16, drag: 2, grav: 420, c: CONF[Math.floor(Math.random() * CONF.length)], w: rnd(8, 13), h: rnd(4, 7) };
      });
      // drawn in arena units by the 'die' code path's confetti, so map back from slide units
      conf.forEach((c) => { c.x = (c.x - CX) / S(); c.y = (c.y - CY) / S(); c.vx /= S(); c.vy /= S(); c.grav /= S(); });
      G.fx.push({ kind: 'land', conf, t: 0, dur: 1.6 });
    };

    // ---------- the left column ----------
    const count = (label, sub) => {
      const g = D.g(svg, { 'data-unit': '' });
      P.label = D.text(g, 80, 290, label, 'al', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      P.num = D.text(g, 80, 412, '0', 'an', { style: `${GOLD_STYLE(108)}; fill: ${K.gold}` });
      P.sub = D.text(g, 80, 468, sub, 'as', { style: 'font: 700 17px var(--font-mono); fill: var(--muted)' });
      P.pips = D.g(svg, { 'data-bg': '' });
      return g;
    };
    // one pip per player under the count: lit while they stand, dark and small once they are out
    const paintPips = () => {
      if (!P.pips || !G) return;
      const list = G.list.slice(0, 18);
      while (P.pips.childNodes.length < list.length) {
        const i = P.pips.childNodes.length, p = list[i];
        const c = D.el('circle', { cx: 89 + i * 24, cy: 498, r: 9, style: `fill: ${p.color}; stroke: ${INK}; stroke-width: 3px` }, P.pips);
        c.__p = p;
        gsap.fromTo(c, { scale: 0, svgOrigin: `${89 + i * 24} 498` }, { scale: 1, svgOrigin: `${89 + i * 24} 498`, duration: 0.45, ease: 'back.out(3)' });
      }
      for (const c of P.pips.childNodes) {
        const out = !c.__p.alive;
        if (out && !c.__out) {
          c.__out = true;
          const x = c.getAttribute('cx');
          c.style.fill = '#3a2b1f';
          gsap.fromTo(c, { scale: 1.6, svgOrigin: `${x} 498` }, { scale: 0.7, svgOrigin: `${x} 498`, duration: 0.5, ease: 'back.out(2)' });
        }
      }
    };
    // the board: who is still standing, by hits; the out ones below by place. Each row belongs to
    // a player and glides to its new place when the order changes; a hit bumps the shooter's row
    const board = () => {
      P.blab = D.text(svg, 80, 556, '', 'bl', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
      P.rows = [0, 1, 2, 3, 4].map((i) => {
        const g = D.g(svg, { 'data-unit': '' });
        const dot = D.el('circle', { cx: 91, cy: 589, r: 10, style: `fill: #3a2b1f; stroke: ${INK}; stroke-width: 3px; opacity: 0` }, g);
        const sh = D.el('circle', { cx: 91, cy: 589, r: 8.5, style: `fill: ${K.ball}; pointer-events: none; opacity: 0` }, g);
        const nm = D.text(g, 112, 596, '', 'bn', { style: 'font: 800 21px var(--font-display); fill: var(--fg)' });
        const hp = [0, 1, 2].map((j) => D.el('circle', { cx: 376 + j * 16, cy: 589, r: 5.5, style: `fill: #3a2b1f; stroke: ${INK}; stroke-width: 2px; opacity: 0` }, g));
        const sc = D.text(g, 540, 596, '', 'bs', { 'text-anchor': 'end', style: 'font: 700 19px var(--font-mono); fill: var(--accent-2)' });
        gsap.set(g, { y: i * 36 });
        return { g, dot, sh, nm, hp, sc, who: null, slot: i, key: '', bump: 0 };
      });
    };
    const paintBoard = () => {
      if (!P.rows || !G) return;
      paintPips();
      const lobby = G.phase === 'lobby';
      const order = [...G.list].sort((a, b) => (b.alive - a.alive) || (a.alive ? (b.hits - a.hits) || (b.hp - a.hp) : a.rank - b.rank) || a.k - b.k).slice(0, 5);
      const free = P.rows.filter((r) => !r.who || !order.includes(r.who));
      order.forEach((p, i) => {
        let row = P.rows.find((r) => r.who === p);
        if (!row) {
          row = free.shift();
          row.who = p; row.slot = i; row.key = ''; row.bump = p.bump || 0;
          gsap.killTweensOf(row.g);
          gsap.set(row.g, { y: i * 36 });
          gsap.fromTo(row.g, { x: -18, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'back.out(2)' });
        }
        if (row.slot !== i) {
          const down = i > row.slot;
          row.slot = i;
          gsap.to(row.g, { y: i * 36, duration: 0.45, ease: 'back.out(1.6)', overwrite: 'auto' });
          if (down) gsap.fromTo(row.g, { opacity: 1 }, { keyframes: [{ opacity: 0.25, duration: 0.18 }, { opacity: 1, duration: 0.3 }] });
          else gsap.fromTo(row.g, { x: 0 }, { keyframes: [{ x: 10, duration: 0.2, ease: 'power2.out' }, { x: 0, duration: 0.35, ease: 'back.out(2)' }] });
        }
        const key = `${p.name}|${p.alive}|${p.hp}|${p.hits}|${lobby}|${i === 0}`;
        if (key !== row.key) {
          row.key = key;
          row.nm.textContent = p.name.length > 18 ? `${p.name.slice(0, 17)}…` : p.name;
          row.dot.style.fill = p.alive ? p.color : '#3a2b1f'; row.dot.style.opacity = 1; row.sh.style.opacity = 1;
          row.nm.style.fill = !p.alive ? 'var(--muted)' : i === 0 && !lobby && p.hits > 0 ? '#ffe27a' : 'var(--fg)';
          row.hp.forEach((c, j) => { c.style.opacity = lobby || !p.alive ? 0 : 1; c.style.fill = j < p.hp ? '#ff5a1f' : '#3a2b1f'; });
          row.sc.textContent = lobby ? '' : p.alive ? `${p.hits} treff` : `${p.rank}.`;
          row.sc.style.fill = p.alive ? 'var(--accent-2)' : 'var(--muted)';
        }
        // a hit landed: the shooter's score pops and a +1 lifts off it
        if ((p.bump || 0) > row.bump) {
          row.bump = p.bump;
          gsap.fromTo(row.sc, { scale: 1.45, svgOrigin: '540 590' }, { scale: 1, svgOrigin: '540 590', duration: 0.5, ease: 'back.out(3)' });
          const y0 = 596 + row.slot * 36;
          const plus = D.text(svg, 560, y0, '+1', 'bp', { 'data-bg': '', style: 'font: 800 20px var(--font-display); fill: #ffe27a; paint-order: stroke; stroke: #16100b; stroke-width: 5px' });
          gsap.fromTo(plus, { opacity: 0, y: 6, scale: 0.4, svgOrigin: `572 ${y0 - 6}` }, { opacity: 1, y: -14, scale: 1, svgOrigin: `572 ${y0 - 6}`, duration: 0.35, ease: 'back.out(3)' });
          gsap.to(plus, { opacity: 0, y: -30, duration: 0.4, delay: 0.5, ease: 'power2.in', onComplete: () => plus.remove() });
        }
      });
      free.forEach((row, n) => {
        const i = order.length + n;
        if (row.who) { row.who = null; row.key = ''; row.nm.textContent = ''; row.sc.textContent = ''; row.dot.style.opacity = 0; row.sh.style.opacity = 0; row.hp.forEach((c) => { c.style.opacity = 0; }); }
        if (row.slot !== i) { row.slot = i; gsap.killTweensOf(row.g); gsap.set(row.g, { y: i * 36, x: 0, opacity: 1 }); }
      });
      if (P.blab) { const l = lobby ? '' : 'STILLING'; if (P.blab.textContent !== l) P.blab.textContent = l; }
    };
    const showWinner = (w, animate) => {
      P.win?.remove();
      const g = D.g(svg, { 'data-unit': '' });
      const lab = D.text(g, 80, 556, 'SIST IGJEN', 'wl', { style: 'font: 700 16px var(--font-mono); letter-spacing: .16em; fill: var(--accent)' });
      const sz = w.name.length > 10 ? 46 : 60;
      const nm = D.text(g, 80, 630, w.name, 'wn', { style: `${GOLD_STYLE(sz)}; fill: ${K.gold}` });
      P.win = g;
      if (animate) {
        // the board steps aside, the name slams in as the ball lands on the podium
        const rows = [P.blab, ...(P.rows || []).map((r) => r.g)].filter(Boolean);
        gsap.to(rows, { opacity: 0, x: -14, duration: 0.3, stagger: 0.04, ease: 'power2.in', onComplete: () => { rows.forEach((r) => r.remove()); P.rows = null; P.blab = null; } });
        gsap.fromTo(lab, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.4, delay: 0.5, ease: 'power3.out' });
        gsap.fromTo(nm, { opacity: 0, scale: 2.4, rotation: -6, svgOrigin: '80 610' }, { opacity: 1, scale: 1, rotation: 0, duration: 0.42, delay: 0.62, ease: 'power4.in' });
        gsap.fromTo(nm, { scale: 1 }, { scale: 1.06, svgOrigin: '80 610', duration: 0.08, delay: 1.04, yoyo: true, repeat: 1, ease: 'power1.out' });
      }
    };
    const countdown = (at) => {
      const g = D.g(svg, { 'data-unit': '' });
      const ring = D.el('circle', { cx: CX, cy: CY, r: 80, style: 'fill: none; stroke: #ffe27a; stroke-width: 8px; opacity: 0' }, g);
      const t = D.text(g, CX, CY + 62, '3', 'cd', { 'text-anchor': 'middle', style: `${GOLD_STYLE(190)}; fill: ${K.gold}` });
      const tl = gsap.timeline({ delay: at });
      ['3', '2', '1', 'Kjør!'].forEach((s, i) => {
        const last = i === 3;
        tl.call(() => {
          t.textContent = s;
          t.style.fill = last ? 'url(#arHot)' : K.gold;
          t.style.fontSize = last ? '150px' : '190px';
          if (last && G) { kick(0.3, 9); D.milestone(0.6); }
        }, null, i);
        tl.fromTo(t, { opacity: 0, scale: 2.4, rotation: last ? -10 : 8, svgOrigin: `${CX} ${CY}` }, { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.4)' }, i);
        tl.fromTo(ring, { attr: { r: 90 }, opacity: 0.9 }, { attr: { r: 300 }, opacity: 0, duration: 0.7, ease: 'power2.out' }, i + 0.05);
        tl.to(t, { opacity: 0, scale: last ? 1.5 : 0.6, duration: 0.25, ease: 'power2.in' }, i + (last ? 0.8 : 0.72));
      });
      tl.call(() => g.remove());
      ctx.track(tl);
      gsap.set(t, { opacity: 0 });
    };

    const stop = () => {
      if (G && relayControl && (G.phase === 'lobby' || G.phase === 'fight') && G.live) relaySend({ type: 'arena-end', winner: '', name: '' });
    };
    const reset = () => {
      stop(); P.cue?.el.remove(); svg.innerHTML = '';
      delete svg.__k; K = defs(svg); hotDefs(svg);
      P = {}; G = null;
    };

    const play = (i, instant) => {
      const tl = gsap.timeline();
      const live = !instant && !ctx.deck?.instant;
      if (!K || !svg.querySelector('#arHot')) { delete svg.__k; K = defs(svg); hotDefs(svg); }
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        G = fresh();
        G.R = arenaR((relayState.people || []).length);
        G.ringR = G.R;
        G.phase = live ? 'lobby' : 'idle';
        G.live = live;
        P.count = count('PÅ BANEN', 'ved.atladeus.com');
        tl.fromTo(P.count, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.4);
        if (live) {
          board();
          tl.fromTo(P.blab, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' }, 0.55);
        }
        P.on = 0;
        tl.to(P, { on: 1, duration: 0.9, ease: 'power2.out' }, 0.3);
        if (live) tl.call(() => relaySend({ type: 'arena-open', R: G.R }), null, 0.6);
        P.cue = startCue(ctx, { x: 1060, y: 540, w: 340 }); // waiting to start (the URL is on the left)
      }
      if (i === 1) {
        P.cue?.hide();
        P.label.textContent = 'IGJEN';
        if (!live) {
          // going back: the last round's result, the arena empty
          if (G) G.phase = 'idle';
          if (memo) { P.num.textContent = '1'; P.sub.textContent = `av ${memo.total}`; showWinner(memo, false); }
          return tl;
        }
        // fewer than three phones: bots make up the field (six with no phones at all)
        const phones = G.list.length;
        const bots = phones === 0 ? 6 : Math.max(0, 3 - phones);
        for (let b = 0; b < bots; b++) { const p = add(`bot${b}`, { name: ['Robo', 'Bit', 'Pixel', 'Chip', 'Byte', 'Kode'][b], bot: true }); p.born = G.t + 0.2 + b * 0.12; }
        G.total = G.list.length;
        G.start = G.t + 3;
        G.phase = 'fight';
        G.shown = -1;
        P.sub.textContent = `av ${G.total}`;
        relaySend({ type: 'arena-go', delay: 3000 });
        countdown(0);
      }
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    return { ...s, get phase() { return G?.phase; }, dispose() { offRelay(); stop(); G = null; } };
  },
};
