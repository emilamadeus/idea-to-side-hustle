import gsap from 'gsap';
import { relaySend } from './relay.js';
import { glow } from './juice.js';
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

  The look: a lit cup on a saucer in a warm pool of light; the clock in gold lettering, each digit
  that changes drops in with a little pop. The last minute builds: the gold warms to orange and pink,
  every second sends a ring of light out from the clock; the last ten seconds pop harder and the
  clock jolts. The ruler is a groove with a glowing fill and a glossy knob; the game buttons are keys
  on a slab that press down.
*/

const MAX = 10;
const two = (n) => String(n).padStart(2, '0');
const fmt = (ms) => { const s = Math.ceil(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${two(s % 60)}`; };

export function createPause(deck, { makeCtx, layer, sync }) {
  const P = { on: false, until: 0, el: null, guest: null, timer: null, sentAt: 0, pending: null };

  const css = document.createElement('style');
  css.textContent = `
    .slide.pause-sheet { z-index: 40; background: var(--bg, #120905); user-select: none; -webkit-user-select: none; }
    .pause-sheet .pz-cup { position: absolute; left: 50%; top: calc(var(--u)*6.6); width: calc(var(--u)*10); margin-left: calc(var(--u)*-5); overflow: visible;
      filter: drop-shadow(0 calc(var(--u)*.6) calc(var(--u)*.8) rgba(0,0,0,.55)); }
    .pause-sheet .pz-cup .steam { fill: none; stroke: #e7d2b8; stroke-width: 4; stroke-linecap: round; opacity: 0; animation: pzs 3s ease-in-out infinite; }
    .pause-sheet .pz-cup .steam:nth-of-type(2) { animation-delay: 1s; } .pause-sheet .pz-cup .steam:nth-of-type(3) { animation-delay: 2s; }
    @keyframes pzs { 0% { opacity: 0; transform: translateY(8px); } 40% { opacity: .75; } 100% { opacity: 0; transform: translateY(-16px); } }

    /* the clock: gold lettering with a dark rim and a drop; a digit that changes pops in */
    .pause-sheet .pz-time { position: absolute; left: 0; right: 0; top: calc(var(--u)*17.2); text-align: center; font-family: var(--font-display); font-weight: 800;
      font-size: calc(var(--u)*15); line-height: 1.02; letter-spacing: -.05em; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .pause-sheet .pz-digits { display: inline-block; position: relative; z-index: 1;
      filter: drop-shadow(0 calc(var(--u)*.25) 0 #8a3c06) drop-shadow(0 calc(var(--u)*.5) 0 #2a1408) drop-shadow(0 0 calc(var(--u)*2.2) rgba(255,170,60,.35)); }
    .pause-sheet .pz-digits span { display: inline-block; padding: 0 .015em; color: transparent; -webkit-background-clip: text; background-clip: text;
      background-image: linear-gradient(180deg, #fffbe0 0%, #ffe27a 30%, #ffb020 62%, #c66a12 100%); transition: background-image .6s; }
    .pause-sheet .pz-digits span.c { padding: 0 .02em; transform: translateY(-.04em); }
    .pause-sheet .pz-digits span.tk { animation: pz-tick .5s cubic-bezier(.3,1.7,.5,1); }
    @keyframes pz-tick { 0% { transform: translateY(-.08em) scaleY(.86); opacity: .2; } 45% { transform: translateY(.02em) scaleY(1.05); opacity: 1; } }
    /* the last minute: warmer, a ring of light every second */
    .pause-sheet.hot .pz-digits span { background-image: linear-gradient(180deg, #fff1e0 0%, #ffb27a 30%, #ff5a1f 62%, #b8320a 100%); }
    .pause-sheet.hot .pz-digits { filter: drop-shadow(0 calc(var(--u)*.25) 0 #7a1e04) drop-shadow(0 calc(var(--u)*.5) 0 #2a1408) drop-shadow(0 0 calc(var(--u)*2.6) rgba(255,90,31,.5)); }
    .pause-sheet.final .pz-digits span { background-image: linear-gradient(180deg, #fff0f5 0%, #ffb0c8 30%, #ff6f9c 62%, #b8325a 100%); }
    .pause-sheet.final .pz-digits span.tk { animation: pz-tick-big .55s cubic-bezier(.3,1.9,.5,1); }
    @keyframes pz-tick-big { 0% { transform: translateY(-.14em) scaleY(.75); opacity: 0; } 40% { transform: translateY(.03em) scaleY(1.1); opacity: 1; } }
    .pause-sheet .pz-jolt { display: inline-block; }
    .pause-sheet.final .pz-jolt.go { animation: pz-jolt .3s ease-out; }
    @keyframes pz-jolt { 20% { transform: translateX(calc(var(--u)*-.4)) rotate(-1deg); } 45% { transform: translateX(calc(var(--u)*.35)) rotate(.8deg); } 70% { transform: translateX(calc(var(--u)*-.15)); } }
    .pause-sheet .pz-wave { position: absolute; left: 50%; top: calc(var(--u)*24.8); width: calc(var(--u)*30); height: calc(var(--u)*13); margin: calc(var(--u)*-6.5) 0 0 calc(var(--u)*-15);
      border-radius: 50%; border: calc(var(--u)*.3) solid #ff7a2f; opacity: 0; pointer-events: none; }
    .pause-sheet.final .pz-wave { border-color: #ff6f9c; border-width: calc(var(--u)*.45); }
    .pause-sheet .pz-wave.go { animation: pz-wave .9s ease-out; }
    @keyframes pz-wave { 0% { opacity: .7; transform: scale(.82); } 100% { opacity: 0; transform: scale(1.35); } }
    .pause-sheet .pz-heat { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 1.2s;
      background: radial-gradient(46% 40% at 50% 30%, rgba(255,90,31,.2), transparent 75%); }
    .pause-sheet.hot .pz-heat { opacity: 1; animation: pz-heat 1s ease-in-out infinite; }
    .pause-sheet.final .pz-heat { background: radial-gradient(50% 44% at 50% 30%, rgba(255,111,156,.24), transparent 75%); }
    @keyframes pz-heat { 0% { opacity: 1; } 50% { opacity: .55; } }
    .pause-sheet.zero .pz-digits { animation: pzp 1.4s ease-in-out infinite; }
    .pause-sheet.zero .pz-digits span { background-image: linear-gradient(180deg, #fffbe0 0%, #ffe27a 30%, #ffd23f 62%, #c66a12 100%); }
    @keyframes pzp { 50% { opacity: .6; transform: scale(.97); } }
    .pause-sheet .pz-back { position: absolute; left: 0; right: 0; top: calc(var(--u)*41.6); text-align: center; font-size: calc(var(--u)*2.1); color: var(--muted); }
    .pause-sheet.zero .pz-back { color: var(--fg); }

    /* the ruler: a groove, a glowing fill, a glossy knob */
    .pause-sheet .pz-ruler { position: absolute; left: 22%; width: 56%; top: calc(var(--u)*32.6); height: calc(var(--u)*6.5); cursor: ew-resize; touch-action: none; }
    .pause-sheet .pz-ruler svg { width: 100%; height: 100%; overflow: visible; }
    .pause-sheet .pz-knob-in { transition: transform .35s cubic-bezier(.3,1.8,.5,1); }
    .pause-sheet .pz-ruler:active .pz-knob-in, .pause-sheet .pz-knob-in.pop { transform: scale(1.22); }

    /* buttons: keys on a slab that press down */
    .pz-btn { position: absolute; left: 50%; transform: translateX(-50%); padding: calc(var(--u)*.95) calc(var(--u)*2.2); border-radius: 99px; cursor: pointer; border: 0;
      color: var(--fg); font: 700 calc(var(--u)*1.5) var(--font-mono); letter-spacing: .12em; user-select: none; white-space: nowrap;
      background: linear-gradient(180deg, #4a3424 0%, #2c1f16 48%, #1d1510 100%);
      box-shadow: inset 0 2px 0 rgba(255,255,255,.14), inset 0 0 0 2px var(--deco), 0 calc(var(--u)*.4) 0 #0c0805, 0 calc(var(--u)*.55) 0 rgba(0,0,0,.4), 0 calc(var(--u)*1.4) calc(var(--u)*2) calc(var(--u)*-.8) #000;
      transition: transform .15s cubic-bezier(.3,1.6,.5,1), box-shadow .15s, color .15s; }
    .pz-btn:hover { color: #1a120c; background: linear-gradient(180deg, #ffb27a 0%, #ff7a2f 45%, #d9480f 100%);
      box-shadow: inset 0 2px 0 rgba(255,255,255,.5), inset 0 0 0 2px #1a120c, 0 calc(var(--u)*.4) 0 #7a2604, 0 calc(var(--u)*.55) 0 rgba(0,0,0,.4), 0 0 calc(var(--u)*2.4) calc(var(--u)*-.4) rgba(255,90,31,.6); }
    .pz-btn:active { transition-duration: .05s; box-shadow: inset 0 2px 0 rgba(255,255,255,.3), inset 0 0 0 2px #1a120c, 0 calc(var(--u)*.08) 0 #7a2604, 0 calc(var(--u)*.15) 0 rgba(0,0,0,.4); }
    .pz-games { position: absolute; left: 50%; transform: translateX(-50%); top: calc(var(--u)*46.5); display: flex; gap: calc(var(--u)*1.6); }
    .pz-games .pz-btn { position: static; transform: none; animation: pz-rise .6s cubic-bezier(.3,1.6,.5,1) both; }
    .pz-games .pz-btn:nth-child(1) { animation-delay: .35s; } .pz-games .pz-btn:nth-child(2) { animation-delay: .45s; } .pz-games .pz-btn:nth-child(3) { animation-delay: .55s; }
    @keyframes pz-rise { from { opacity: 0; transform: translateY(calc(var(--u)*2)) scale(.9); } }
    .pz-games .pz-btn:hover { transform: translateY(calc(var(--u)*-.25)); }
    .pz-games .pz-btn:active { transform: translateY(calc(var(--u)*.35)); }
    .pz-btn.again { z-index: 45; left: calc(var(--u)*5); transform: none; top: calc(var(--u)*46); color: #1a120c;
      background: linear-gradient(180deg, #ffb27a 0%, #ff7a2f 45%, #d9480f 100%);
      box-shadow: inset 0 2px 0 rgba(255,255,255,.5), inset 0 0 0 2px #1a120c, 0 calc(var(--u)*.4) 0 #7a2604, 0 calc(var(--u)*.55) 0 rgba(0,0,0,.4), 0 0 calc(var(--u)*2.4) calc(var(--u)*-.4) rgba(255,90,31,.6); }
    .pz-btn.again:hover { transform: translateY(calc(var(--u)*-.25)); }
    .pz-btn.again:active { transform: translateY(calc(var(--u)*.35)); }
    .pause-chip { position: absolute; left: 50%; top: calc(var(--u)*1.6); transform: translateX(-50%); z-index: 45; padding: calc(var(--u)*.55) calc(var(--u)*1.4);
      border-radius: 99px; font: 700 calc(var(--u)*1.3) var(--font-mono); letter-spacing: .14em; color: var(--fg); cursor: pointer; white-space: nowrap;
      background: linear-gradient(180deg, #4a3424 0%, #2c1f16 48%, #1d1510 100%);
      box-shadow: inset 0 2px 0 rgba(255,255,255,.12), inset 0 0 0 2px var(--deco), 0 calc(var(--u)*.3) 0 #0c0805, 0 calc(var(--u)*1) calc(var(--u)*1.6) calc(var(--u)*-.6) #000;
      transition: transform .15s cubic-bezier(.3,1.6,.5,1), color .15s; }
    .pause-chip:hover { color: var(--accent); transform: translateX(-50%) translateY(calc(var(--u)*-.15)); }
    .pause-chip.hot { color: #ffb27a; box-shadow: inset 0 2px 0 rgba(255,255,255,.12), inset 0 0 0 2px #ff7a2f, 0 calc(var(--u)*.3) 0 #0c0805, 0 0 calc(var(--u)*1.6) calc(var(--u)*-.3) rgba(255,90,31,.55); }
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
    deck.remote?.pause({ on: P.on, until: P.until, game: P.guest?.name || '' });
  };

  function ruler(svg) {
    const W = 1000, H = 120, x0 = 20, x1 = W - 20, y = 60;
    const xs = (m) => x0 + (m / MAX) * (x1 - x0);
    let s = `<defs>
        <linearGradient id="pz-run" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd23f"/><stop offset="1" stop-color="#ff5a1f"/></linearGradient>
        <radialGradient id="pz-knob" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fff3e3"/><stop offset=".3" stop-color="#ffb27a"/><stop offset=".75" stop-color="#ff5a1f"/><stop offset="1" stop-color="#a8320a"/></radialGradient>
      </defs>
      <rect x="${x0 - 8}" y="${y - 7}" width="${x1 - x0 + 16}" height="14" rx="7" fill="#0c0805" stroke="var(--deco)" stroke-width="2"/>
      <rect x="${x0 - 6}" y="${y - 5}" width="${x1 - x0 + 12}" height="4" rx="2" fill="#000" opacity=".5"/>`;
    for (let h = 0; h <= MAX * 2; h++) {
      const m = h / 2, big = h % 2 === 0;
      s += `<path d="M${xs(m)} ${y - 12} v${big ? -18 : -8}" stroke="var(--deco)" stroke-width="${big ? 3 : 2}" stroke-linecap="round"/>`;
      if (big) s += `<text x="${xs(m)}" y="${y + 58}" text-anchor="middle" style="font: 700 26px var(--font-mono); fill: var(--muted)">${m}</text>`;
    }
    s += `<path class="pz-run" d="M${x0} ${y} H${x0}" stroke="url(#pz-run)" stroke-width="8" stroke-linecap="round" style="filter: drop-shadow(0 0 6px rgba(255,140,50,.7))"/>
      <g class="pz-knob"><g class="pz-knob-in">
        <ellipse cx="0" cy="23" rx="15" ry="3" fill="#000" opacity=".45"/>
        <circle cy="4" r="21" fill="#7a2604"/>
        <circle r="21" fill="url(#pz-knob)" stroke="#1a120c" stroke-width="3"/>
        <ellipse cx="-6" cy="-8" rx="8" ry="5" fill="#fff" opacity=".55"/>
      </g></g>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
    return { xs, x0, x1, y };
  }

  // the cup: a lit body, a handle, a saucer, the gloss
  const CUP = `<defs>
      <linearGradient id="pz-cupg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c2410c"/><stop offset=".3" stop-color="#ff9a4d"/><stop offset=".55" stop-color="#ff7a2f"/><stop offset="1" stop-color="#9a3208"/></linearGradient>
      <linearGradient id="pz-sau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3e3"/><stop offset="1" stop-color="#c9ad92"/></linearGradient>
      <radialGradient id="pz-cof" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#6b3a1a"/><stop offset="1" stop-color="#2a1408"/></radialGradient>
    </defs>
    <path class="steam" d="M46 34 q-8 -10 0 -20 q8 -10 0 -20"/><path class="steam" d="M60 34 q-8 -10 0 -20 q8 -10 0 -20"/><path class="steam" d="M74 34 q-8 -10 0 -20 q8 -10 0 -20"/>
    <ellipse cx="60" cy="108" rx="48" ry="9" fill="#7a5a3a"/>
    <ellipse cx="60" cy="104" rx="48" ry="9" fill="url(#pz-sau)" stroke="#1a120c" stroke-width="3"/>
    <path d="M94 54 h6 a12 12 0 0 1 0 24 h-8" fill="none" stroke="#1a120c" stroke-width="11" stroke-linecap="round"/>
    <path d="M94 54 h6 a12 12 0 0 1 0 24 h-8" fill="none" stroke="#e8661f" stroke-width="6" stroke-linecap="round"/>
    <path d="M26 44 h68 v28 a30 30 0 0 1 -30 30 h-8 a30 30 0 0 1 -30 -30 z" fill="url(#pz-cupg)" stroke="#1a120c" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="60" cy="44" rx="34" ry="5" fill="url(#pz-cof)" stroke="#1a120c" stroke-width="3"/>
    <path d="M36 52 v18 a22 22 0 0 0 8 16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".38"/>`;

  function build() {
    const el = document.createElement('section');
    el.className = 'slide pause-sheet';
    el.innerHTML = `
      <div class="pz-heat"></div>
      <div class="pin-tl label">Pause</div>
      <svg class="pz-cup" viewBox="0 0 120 120" aria-hidden="true">${CUP}</svg>
      <i class="pz-wave"></i>
      <div class="pz-time"><span class="pz-jolt"><span class="pz-digits"></span></span></div>
      <div class="pz-ruler" data-interactive><svg></svg></div>
      <div class="pz-back"></div>
      <div class="pz-games"><button class="pz-btn" data-game="arena" data-interactive>Spill arenaen (A)</button><button class="pz-btn" data-game="tokenio" data-interactive>Spill Token.io (T)</button><button class="pz-btn" data-game="merge" data-interactive>Spill Merge Conflict (M)</button></div>`;
    layer.appendChild(el);
    glow(el.querySelector('.pz-cup'), { cx: 800, cy: 300 });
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
    const out = { el, r, digits: el.querySelector('.pz-digits'), jolt: el.querySelector('.pz-jolt'), wave: el.querySelector('.pz-wave'), back: el.querySelector('.pz-back'),
      run: el.querySelector('.pz-run'), knob: el.querySelector('.pz-knob'), knobIn: el.querySelector('.pz-knob-in'), shown: '', kx: null };
    // the knob glides to its place instead of jumping
    out.kq = gsap.quickTo(out.knob, 'x', { duration: 0.45, ease: 'power3.out' });
    gsap.set(out.knob, { y: r.y, x: r.x0 });
    return out;
  }

  // the clock's digits: only the ones that changed are replaced, and each of those pops in
  const restart = (n, cls) => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };
  function digits(S, str, ms) {
    if (str === S.shown) return;
    const box = S.digits, prev = S.shown;
    if (box.children.length !== str.length) {
      box.innerHTML = [...str].map((c) => `<span${c === ':' ? ' class="c"' : ''}>${c}</span>`).join('');
      if (prev) [...box.children].forEach((n) => restart(n, 'tk'));
    } else {
      [...str].forEach((c, i) => { const n = box.children[i]; if (n.textContent !== c) { n.textContent = c; restart(n, 'tk'); } });
    }
    S.shown = str;
    // the last minute: a ring of light every second, and in the last ten a jolt
    if (prev && ms > 0 && ms <= 60000) {
      restart(S.wave, 'go');
      if (ms <= 10000) restart(S.jolt, 'go');
    }
  }

  function render() {
    const ms = left();
    if (P.el) {
      const S = P.el, { el, r, back, run } = S;
      el.classList.toggle('zero', ms <= 0);
      el.classList.toggle('hot', ms > 0 && ms <= 60000);
      el.classList.toggle('final', ms > 0 && ms <= 10000);
      digits(S, fmt(ms), ms);
      const at = new Date(P.until);
      const line = ms > 0 ? `Vi starter igjen kl. ${two(at.getHours())}:${two(at.getMinutes())}` : 'Vi starter nå.';
      if (back.textContent !== line) back.textContent = line;
      const x = r.xs(Math.min(MAX, Math.max(0, ms / 60000)));
      run.setAttribute('d', `M${r.x0} ${r.y} H${Math.max(r.x0, x)}`);
      if (S.kx === null) gsap.set(S.knob, { x }); else if (Math.abs(S.kx - x) > 0.5) S.kq(x);
      S.kx = x;
    }
    if (P.chip) {
      const t = `← PAUSE · ${fmt(ms)}`;
      if (P.chip.textContent !== t) P.chip.textContent = t;
      P.chip.classList.toggle('hot', ms > 0 && ms <= 60000);
    }
    // a round is over: offer the next one
    const g = P.guest;
    if (g && !g.again && g.inst.phase === 'done') {
      g.again = document.createElement('button');
      g.again.className = 'pz-btn again';
      g.again.dataset.interactive = '';
      g.again.textContent = 'Ny runde (→)';
      g.again.addEventListener('click', () => again());
      g.el.appendChild(g.again); // inside a .slide: only there do [data-interactive] elements take clicks
      gsap.fromTo(g.again, { opacity: 0, y: 24, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, delay: 1.2, ease: 'back.out(2.2)' });
    }
  }

  function setMinutes(m) {
    P.until = Date.now() + Math.max(0, Math.min(MAX, m)) * 60000;
    // the knob swells under the hand for a moment
    const S = P.el;
    if (S) {
      S.knobIn.classList.add('pop');
      clearTimeout(S.popT);
      S.popT = setTimeout(() => S.knobIn.classList.remove('pop'), 180);
    }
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
    gsap.fromTo(el, { opacity: 0, scale: 1.03 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out', clearProps: 'scale' });
    if (P.el) P.el.el.style.visibility = 'hidden';
    // back to the pause sheet: click this chip, press Esc, or the game's key again
    P.chip = document.createElement('div');
    P.chip.className = 'pause-chip';
    P.chip.dataset.interactive = '';
    P.chip.title = 'Tilbake til pausen (Esc)';
    P.chip.addEventListener('click', () => guestClose());
    el.appendChild(P.chip); // inside the guest's .slide: only there do [data-interactive] elements take clicks
    gsap.fromTo(P.chip, { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.5, delay: 0.3, ease: 'back.out(2)' });
    render(); tell();
  }
  function guestClose() {
    const g = P.guest;
    if (!g) return;
    P.guest = null;
    g.ctx._dispose(); g.inst.dispose?.(); g.el.remove(); g.again?.remove();
    P.chip?.remove(); P.chip = null;
    if (P.el) {
      P.el.el.style.visibility = '';
      gsap.fromTo(P.el.el, { opacity: 0 }, { opacity: 1, duration: 0.4 });
    }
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
    // the sheet comes in, then the cup settles, the clock drops in and the ruler draws across
    const S = P.el, tl = gsap.timeline();
    tl.fromTo(S.el, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0);
    tl.fromTo(S.el.querySelector('.pz-cup'), { y: -30, opacity: 0, scale: 0.85 }, { y: 0, opacity: 1, scale: 1, duration: 0.7, ease: 'back.out(2)' }, 0.05);
    tl.fromTo(S.el.querySelector('.pz-time'), { y: 26, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: 0.7, ease: 'back.out(1.8)' }, 0.15);
    tl.fromTo(S.el.querySelector('.pz-ruler'), { opacity: 0, scaleX: 0.6 }, { opacity: 1, scaleX: 1, duration: 0.6, ease: 'power3.out' }, 0.25);
    tl.fromTo(S.back, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 }, 0.35);
    P.timer = setInterval(render, 100);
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
