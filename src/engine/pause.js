import gsap from 'gsap';
import { relaySend } from './relay.js';
import arenaDef from '../slides/arena.js';
import tioDef from '../slides/tokenio.js';
import mergeDef from '../slides/merge.js';

const GAMES = { arena: arenaDef, tokenio: tioDef, merge: mergeDef };

/*
  The break. K (or the console's Pause button) lays a pause sheet over the slide; the slide stays
  exactly as it was underneath (nothing is re-entered), so K again puts you back where you were.
  Every phone shows the same countdown (ved/public/js/pause.js, through the relay).

    K           pause / back to the talk
    ↑ ↓         one minute more / less          (or drag the ruler, or the console's slider)
    A           the arena during the break (or the Spill arenaen button): the arena slide is mounted on
                top of the pause, as a guest; → starts the fight, and after a round → (or the Ny runde
                button) opens a new lobby; A again closes it. The arena slide itself stays where
                it is in the talk and plays as usual when you get there.
    T           Token.io, the same way (src/slides/tokenio.js; not in the talk's order).
    M           Merge Conflict, the same way (src/slides/merge.js): → starts the tournament.
                One game at a time: another game's key swaps to it.
    Esc         from a game back to the pause sheet (or click the ← PAUSE chip at the top, or the
                game's key again)
    → ← Space   while paused they drive the open game and nothing else

  The countdown is a ruler (0–10 minutes, 5 to start) under the clock: the handle shows the minutes left
  and moves as time runs; drag it to set the time. At zero the clock pulses: time to start.
*/

const MAX = 10;
const two = (n) => String(n).padStart(2, '0');
const fmt = (ms) => { const s = Math.ceil(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${two(s % 60)}`; };

export function createPause(deck, { makeCtx, layer, sync }) {
  const P = { on: false, until: 0, el: null, guest: null, timer: null, sentAt: 0, pending: null };

  const css = document.createElement('style');
  css.textContent = `
    .slide.pause-sheet { z-index: 40; background: var(--bg, #120905); user-select: none; -webkit-user-select: none; }
    .pause-sheet .pz-cup { position: absolute; left: 50%; top: calc(var(--u)*8); width: calc(var(--u)*9); margin-left: calc(var(--u)*-4.5); overflow: visible; }
    .pause-sheet .pz-cup .steam { fill: none; stroke: var(--muted); stroke-width: 4; stroke-linecap: round; opacity: 0; animation: pzs 3s ease-in-out infinite; }
    .pause-sheet .pz-cup .steam:nth-of-type(2) { animation-delay: 1s; } .pause-sheet .pz-cup .steam:nth-of-type(3) { animation-delay: 2s; }
    @keyframes pzs { 0% { opacity: 0; transform: translateY(8px); } 40% { opacity: .8; } 100% { opacity: 0; transform: translateY(-14px); } }
    .pause-sheet .pz-time { position: absolute; left: 0; right: 0; top: calc(var(--u)*17.5); text-align: center; font-family: var(--font-display); font-weight: 800;
      font-size: calc(var(--u)*15); line-height: 1; letter-spacing: -.05em; color: var(--fg); font-variant-numeric: tabular-nums; }
    .pause-sheet.zero .pz-time { color: var(--accent-2); animation: pzp 1.4s ease-in-out infinite; }
    @keyframes pzp { 50% { opacity: .55; } }
    .pause-sheet .pz-back { position: absolute; left: 0; right: 0; top: calc(var(--u)*41.5); text-align: center; font-size: calc(var(--u)*2.1); color: var(--muted); }
    .pause-sheet .pz-ruler { position: absolute; left: 22%; width: 56%; top: calc(var(--u)*33); height: calc(var(--u)*6.5); cursor: ew-resize; touch-action: none; }
    .pause-sheet .pz-ruler svg { width: 100%; height: 100%; overflow: visible; }
    .pz-btn { position: absolute; left: 50%; transform: translateX(-50%); padding: calc(var(--u)*.9) calc(var(--u)*2.2); border-radius: 99px; cursor: pointer;
      background: #1d1510; border: 2px solid var(--deco); color: var(--fg); font: 700 calc(var(--u)*1.5) var(--font-mono); letter-spacing: .12em; user-select: none; }
    .pz-btn:hover { border-color: var(--accent); color: var(--accent); }
    .pz-games { position: absolute; left: 50%; transform: translateX(-50%); top: calc(var(--u)*46.5); display: flex; gap: calc(var(--u)*1.6); }
    .pz-games .pz-btn { position: static; transform: none; }
    .pz-btn.again { z-index: 45; left: calc(var(--u)*5); transform: none; top: calc(var(--u)*46); background: var(--accent); border-color: #1a120c; color: #1a120c; }
    .pause-chip { position: absolute; left: 50%; top: calc(var(--u)*1.6); transform: translateX(-50%); z-index: 45; padding: calc(var(--u)*.5) calc(var(--u)*1.4);
      border-radius: 99px; background: #1d1510; border: 2px solid var(--deco); font: 700 calc(var(--u)*1.3) var(--font-mono); letter-spacing: .14em; color: var(--fg); cursor: pointer; }
    .pause-chip:hover { border-color: var(--accent); color: var(--accent); }
  `;
  document.head.append(css);

  const left = () => P.until - Date.now();
  // the phones follow, at most a few times a second while dragging
  const tell = () => {
    const now = Date.now();
    clearTimeout(P.pending);
    if (now - P.sentAt < 250) { P.pending = setTimeout(tell, 250); return; }
    P.sentAt = now;
    relaySend({ type: 'pause', on: P.on, left: Math.max(0, left()) });
    sync?.send({ type: 'pause', on: P.on, until: P.until, game: P.guest?.name || '' });
  };

  function ruler(svg) {
    const W = 1000, H = 120, x0 = 20, x1 = W - 20, y = 60;
    const xs = (m) => x0 + (m / MAX) * (x1 - x0);
    let s = `<path d="M${x0} ${y} H${x1}" stroke="var(--deco)" stroke-width="3"/>`;
    for (let h = 0; h <= MAX * 2; h++) {
      const m = h / 2, big = h % 2 === 0;
      s += `<path d="M${xs(m)} ${y} v${big ? -26 : -12}" stroke="var(--deco)" stroke-width="${big ? 3 : 2}"/>`;
      if (big) s += `<text x="${xs(m)}" y="${y + 34}" text-anchor="middle" style="font: 700 26px var(--font-mono); fill: var(--muted)">${m}</text>`;
    }
    s += `<path class="pz-run" d="M${x0} ${y} H${x0}" stroke="var(--accent)" stroke-width="6" stroke-linecap="round"/>
      <g class="pz-knob"><circle r="18" fill="var(--accent)" stroke="#1a120c" stroke-width="3"/></g>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
    return { xs, x0, x1, y };
  }

  function build() {
    const el = document.createElement('section');
    el.className = 'slide pause-sheet';
    el.innerHTML = `
      <div class="pin-tl label">Pause</div>
      <svg class="pz-cup" viewBox="0 0 120 120" aria-hidden="true">
        <path class="steam" d="M46 34 q-8 -10 0 -20 q8 -10 0 -20"/><path class="steam" d="M60 34 q-8 -10 0 -20 q8 -10 0 -20"/><path class="steam" d="M74 34 q-8 -10 0 -20 q8 -10 0 -20"/>
        <path d="M26 44 h68 v28 a30 30 0 0 1 -30 30 h-8 a30 30 0 0 1 -30 -30 z" fill="#ff7a2f" stroke="#1a120c" stroke-width="4" stroke-linejoin="round"/>
        <path d="M94 54 h6 a12 12 0 0 1 0 24 h-8" fill="none" stroke="#ff7a2f" stroke-width="7" stroke-linecap="round"/>
        <path d="M18 108 h84" stroke="var(--deco)" stroke-width="4" stroke-linecap="round"/>
      </svg>
      <div class="pz-time"></div>
      <div class="pz-ruler" data-interactive><svg></svg></div>
      <div class="pz-back"></div>
      <div class="pz-games"><button class="pz-btn" data-game="arena" data-interactive>Spill arenaen (A)</button><button class="pz-btn" data-game="tokenio" data-interactive>Spill Token.io (T)</button><button class="pz-btn" data-game="merge" data-interactive>Spill Merge Conflict (M)</button></div>`;
    layer.appendChild(el);
    const r = ruler(el.querySelector('.pz-ruler svg'));
    // drag the ruler: the minutes under the pointer become the time left
    const area = el.querySelector('.pz-ruler');
    const fromX = (cx) => {
      const b = area.getBoundingClientRect();
      const vx = ((cx - b.left) / b.width) * 1000;
      return Math.max(0, Math.min(MAX, Math.round(((vx - r.x0) / (r.x1 - r.x0)) * MAX)));
    };
    let dragging = false;
    el.querySelectorAll('.pz-games .pz-btn').forEach((b) => b.addEventListener('click', () => guestOpen(b.dataset.game)));
    area.addEventListener('pointerdown', (e) => { e.preventDefault(); dragging = true; area.setPointerCapture(e.pointerId); setMinutes(fromX(e.clientX)); });
    area.addEventListener('pointermove', (e) => { if (dragging) setMinutes(fromX(e.clientX)); });
    area.addEventListener('pointerup', () => { dragging = false; });
    return { el, r, time: el.querySelector('.pz-time'), back: el.querySelector('.pz-back'), run: el.querySelector('.pz-run'), knob: el.querySelector('.pz-knob') };
  }

  function render() {
    const ms = left();
    if (P.el) {
      const { el, r, time, back, run, knob } = P.el;
      time.textContent = fmt(ms);
      el.classList.toggle('zero', ms <= 0);
      const at = new Date(P.until);
      back.textContent = ms > 0 ? `Vi starter igjen kl. ${two(at.getHours())}:${two(at.getMinutes())}` : 'Vi starter nå.';
      const x = r.xs(Math.min(MAX, Math.max(0, ms / 60000)));
      run.setAttribute('d', `M${r.x0} ${r.y} H${x}`);
      knob.setAttribute('transform', `translate(${x} ${r.y})`);
    }
    if (P.chip) P.chip.textContent = `← PAUSE · ${fmt(ms)}`;
    // a round is over: offer the next one
    const g = P.guest;
    if (g && !g.again && g.inst.phase === 'done') {
      g.again = document.createElement('button');
      g.again.className = 'pz-btn again';
      g.again.dataset.interactive = '';
      g.again.textContent = 'Ny runde (→)';
      g.again.addEventListener('click', () => again());
      g.el.appendChild(g.again); // inside a .slide: only there do [data-interactive] elements take clicks
      gsap.fromTo(g.again, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, delay: 1.2 });
    }
  }

  function setMinutes(m) {
    P.until = Date.now() + Math.max(0, Math.min(MAX, m)) * 60000;
    render(); tell();
  }

  // a game as a guest on top of the pause: its own section, a ctx whose camera and particles
  // are left alone (the paused slide's world stays as it was)
  function guestOpen(name) {
    if (P.guest) return;
    const def = GAMES[name];
    const el = document.createElement('section');
    el.className = `slide slide-${def.id}`;
    el.style.zIndex = 42;
    el.style.background = 'var(--bg, #120905)';
    layer.appendChild(el);
    const stage = deck.stage;
    const quiet = Object.assign(Object.create(stage), { fly() {}, particles: Object.assign(Object.create(stage.particles), { morphTo() {} }) });
    const guestDeck = { instant: false, trackStep() {}, next() { guestNext(); }, step: 0 }; // next: a game's start button
    const ctx = makeCtx({ el, stage: quiet, deck: guestDeck, preview: false });
    const inst = def.create(ctx) || {};
    P.guest = { name, el, ctx, inst, step: 0 };
    inst.enter?.({ step: 0, dir: 1 });
    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5 });
    if (P.el) P.el.el.style.visibility = 'hidden';
    // back to the pause sheet: click this chip, press Esc, or the game's key again
    P.chip = document.createElement('div');
    P.chip.className = 'pause-chip';
    P.chip.dataset.interactive = '';
    P.chip.title = 'Tilbake til pausen (Esc)';
    P.chip.addEventListener('click', () => guestClose());
    el.appendChild(P.chip); // inside the guest's .slide: only there do [data-interactive] elements take clicks
    render(); tell();
  }
  function guestClose() {
    const g = P.guest;
    if (!g) return;
    P.guest = null;
    g.ctx._dispose(); g.inst.dispose?.(); g.el.remove(); g.again?.remove();
    P.chip?.remove(); P.chip = null;
    if (P.el) P.el.el.style.visibility = '';
    tell();
  }
  // a new round: a fresh lobby the phones join again
  function again() { const n = P.guest?.name; guestClose(); if (n) guestOpen(n); }
  function guestNext() {
    const g = P.guest;
    if (!g) return;
    if (g.inst.phase === 'done') return again();
    if (g.step >= 1) return;
    g.step = 1;
    g.inst.step?.(1, 1);
  }

  function start(minutes = 5) {
    if (P.on) return;
    P.on = true;
    deck.zoom?.close?.();
    P.until = Date.now() + minutes * 60000;
    P.el = build();
    gsap.fromTo(P.el.el, { opacity: 0 }, { opacity: 1, duration: 0.5 });
    P.timer = setInterval(render, 250);
    document.body.classList.add('paused');
    const tb = document.querySelector('.tb-title');
    if (tb) tb.textContent = 'Pause';
    render();
    P.sentAt = 0; tell();
  }
  function stop() {
    if (!P.on) return;
    guestClose();
    P.on = false;
    clearInterval(P.timer);
    const el = P.el?.el; P.el = null;
    if (el) gsap.to(el, { opacity: 0, duration: 0.45, onComplete: () => el.remove() });
    document.body.classList.remove('paused');
    deck.emit(); // the title block shows the slide again
    P.sentAt = 0; tell();
  }

  const api = {
    get on() { return P.on; },
    toggle() { if (P.on) stop(); else start(); },
    setMinutes,
    // open a game, close it, or swap to the other one
    game(name = 'arena') {
      if (!P.on || !GAMES[name]) return;
      const was = P.guest?.name;
      guestClose();
      if (was !== name) guestOpen(name);
    },
    arena() { api.game('arena'); },
    next() { if (P.guest) guestNext(); },
    // keys while paused; K starts it. Returns true when the key was used.
    key(e) {
      const k = e.key;
      if (k === 'k' || k === 'K') { api.toggle(); return true; }
      if (!P.on) return false;
      if (k === 'ArrowUp') { setMinutes(Math.round(left() / 60000) + 1); return true; }
      if (k === 'ArrowDown') { setMinutes(Math.round(left() / 60000) - 1); return true; }
      if (k === 'a' || k === 'A') { api.game('arena'); return true; }
      if (k === 't' || k === 'T') { api.game('tokenio'); return true; }
      if (k === 'm' || k === 'M') { api.game('merge'); return true; }
      if (k === 'Escape' && P.guest) { guestClose(); return true; } // a game → back to the pause sheet
      if (['ArrowRight', 'PageDown', ' '].includes(k)) { api.next(); return true; }
      if (['ArrowLeft', 'PageUp', 'Home', 'End'].includes(k)) return true;
      return false;
    },
    state() { return { on: P.on, until: P.until, game: P.guest?.name || '' }; },
    // tell the relay again (the console's "update phones" while paused)
    resend() { P.sentAt = 0; tell(); },
  };
  return api;
}
