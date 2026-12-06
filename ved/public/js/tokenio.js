// Token.io on the phone: a joystick, BOOST, the ability button, and a close view that follows your
// own agent. The talk (src/slides/tokenio.js) runs the whole game, positions too: size decides
// speed. The phone sends only the stick ~12 times a second (tin, with b:1 for a boost) and the
// ability button (tab). It reuses the arena's .ar styles (arena.js is loaded on the same page).
//   relay → { type: 'tio', phase, at, dur, now } · tio-roster · tio-state (10/s) · tio-tok (4/s)
//           tio-ev { id, text } (yours: a toast) · tio-end { winner, name, ranks, total }
//   Your own agent is predicted here (it moves at once) and pulled softly onto the laptop's
//   position; the others move on with their last speed between updates.
const W = 2000, H = 1400, START = 10, MAXCTX = 200;
const WALLS = [[420, 330, 40, 320], [1440, 230, 320, 40], [1340, 1050, 40, 280], [260, 1060, 320, 40]];
const PROD = [890, 620, 220, 160];
// [icon, name, what it does, seconds if it starts on pickup (else: the BRUK button)]; same words as src/slides/tokenio.js
const POW = [['⚡', 'Cache', 'Tokens gjør deg ikke treg', 8], ['×2', 'Token ×2', 'Dobbelt så mange tokens', 8], ['🛡', 'Sandbox', 'Ingen kan spise deg', 5],
  ['🤖', 'Hjelper', 'Samler for deg. Kommer kanskje tilbake', 0], ['🧹', '/clear', 'Agentene rundt deg mister konteksten', 0],
  ['💉', 'Injection', 'Agentene rundt deg styrer baklengs', 0], ['✨', 'Make no mistakes', 'Gjør ingenting', 0], ['📄', 'CLAUDE.md', 'Trekker ekte tokens til deg', 6]];
const MAG = 260, MAGV = 520; // CLAUDE.md's reach and pull speed (as in src/slides/tokenio.js)
const radius = (m) => 14 + 7.5 * Math.sqrt(m);
const LAT = 0.12; // about how far the laptop's picture is behind this phone, in seconds
const send = (m) => window.vedSend?.(m);
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const meId = (() => { try { return JSON.parse(localStorage.getItem('ved-voter') || '""').slice(0, 6); } catch { return ''; } })();
const INK = '#1a120c';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const GOLD = `background: linear-gradient(180deg, #fffbe0 0%, #ffe58a 22%, #ffc72c 46%, #f39a12 60%, #ffd75e 76%, #fff1b0 88%, #c77a06 100%); -webkit-background-clip: text; background-clip: text; color: transparent;`;
const css = document.createElement('style');
css.textContent = `
  .tio-score { text-align: right; flex: none; }
  .tio-score b { display: block; font: 800 32px/1 'Bricolage Grotesque', sans-serif; letter-spacing: -.04em; transform-origin: 100% 50%; padding: 0 2px 3px 0; ${GOLD}
    filter: drop-shadow(0 2px 0 #8f4d00) drop-shadow(0 3px 0 #2a1408) drop-shadow(0 0 12px rgba(255,140,40,.45)); }
  .tio-score b.bump { animation: tio-bump .6s cubic-bezier(.3,1.8,.5,1); }
  @keyframes tio-bump { 0% { transform: scale(1.7) rotate(-4deg); } }
  .tio-gulp { position: absolute; inset: 0; pointer-events: none; border-radius: 16px; box-shadow: inset 0 0 0 4px #ffd23f, inset 0 0 70px rgba(255,210,63,.7); animation: tio-gulp .8s ease-out both; }
  .tio-gulp.lost { box-shadow: inset 0 0 0 4px #ff6f9c, inset 0 0 70px rgba(255,90,31,.7); }
  @keyframes tio-gulp { from { opacity: 1; } to { opacity: 0; } }
  .tio-score small { font: 700 10px 'Space Mono', monospace; letter-spacing: .2em; color: #c9ad92; }
  .tio-ctx { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 10px; font: 700 11px 'Space Mono', monospace; letter-spacing: .14em; color: #c9ad92; }
  .tio-ctx div { height: 16px; border-radius: 99px; background: #0f0a07; box-shadow: inset 0 2px 4px rgba(0,0,0,.6), 0 0 0 2px ${INK}, 0 0 0 3.5px rgba(255,190,120,.3); overflow: hidden; }
  .tio-ctx i { display: block; height: 100%; width: 5%; border-radius: 99px; background: linear-gradient(180deg, #fff3b0, #ffd23f 45%, #e08a0c); box-shadow: inset 0 2px 0 rgba(255,255,255,.55);
    transition: width .3s cubic-bezier(.3,1.4,.5,1), background .3s; }
  .tio-ctx i.hot { background: linear-gradient(180deg, #ffc0d4, #ff6f9c 45%, #c23a5e); animation: tio-hot .5s ease-in-out infinite alternate; }
  @keyframes tio-hot { to { filter: brightness(1.35); } }
  .tio-clock { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); pointer-events: none; font: 700 15px 'Space Mono', monospace; letter-spacing: .12em; color: #fff3e3;
    padding: 4px 12px; border-radius: 99px; background: rgba(22,16,11,.85); box-shadow: 0 0 0 2px rgba(255,190,120,.4), 0 6px 16px -6px #000; white-space: nowrap; }
  .tio-clock:empty { display: none; }
  .tio-clock.fri { color: #fff8ec; background: linear-gradient(180deg, #ffa25e, #ff5a1f 50%, #c2400c); box-shadow: 0 0 0 2px ${INK}, 0 0 22px rgba(255,90,31,.7); animation: tio-fri .6s ease-in-out infinite alternate; }
  @keyframes tio-fri { to { transform: translateX(-50%) scale(1.07); } }
  .tio-fx { position: absolute; top: 50px; right: 8px; display: flex; gap: 6px; pointer-events: none; }
  .tio-fx b { min-width: 36px; height: 36px; padding: 0 6px; border-radius: 12px; display: grid; place-items: center; font: 800 16px 'Bricolage Grotesque', sans-serif;
    background: linear-gradient(180deg, #54392a, #1f150d); color: #ffe27a; box-shadow: inset 0 0 0 2.5px #ffd23f, 0 0 0 2px ${INK}, 0 0 14px rgba(255,210,63,.4), 0 6px 16px -6px #000; animation: tio-fx .45s cubic-bezier(.3,1.7,.5,1) both; }
  .tio-fx b.sb { box-shadow: inset 0 0 0 2.5px #8fe3a2, 0 0 0 2px ${INK}, 0 0 14px rgba(143,227,162,.4), 0 6px 16px -6px #000; }
  @keyframes tio-fx { from { transform: scale(.2) rotate(-30deg); opacity: 0; } }
  .tio-toast { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); max-width: 90%; pointer-events: none; padding: 11px 16px; border-radius: 16px;
    background: linear-gradient(180deg, #fffaf2, #f3e6d2); color: ${INK}; font-weight: 800; font-size: 17px; line-height: 1.25; text-align: center;
    box-shadow: inset 0 2px 0 #fff, 0 0 0 3px ${INK}, 0 0 0 5px #ffd23f, 0 14px 30px -10px #000; animation: tio-toast var(--t, 2.4s) both; }
  /* the lobby: what each power-up does */
  .tio .ar-msg:has(.tio-rules) { background: radial-gradient(70% 60% at 50% 45%, rgba(22,16,11,.8), rgba(22,16,11,.35)); border-radius: 16px; }
  .tio-rules { display: grid; gap: 10px; justify-items: center; max-width: 340px; }
  .tio-rules b { font-weight: 800; font-size: 22px; line-height: 1.1; }
  .tio-rules ul { list-style: none; margin: 0; padding: 12px 14px; display: grid; gap: 5px; text-align: left; border-radius: 18px;
    background: linear-gradient(180deg, rgba(58,40,28,.94), rgba(26,18,11,.95)); box-shadow: inset 0 1.5px 0 rgba(255,255,255,.14), 0 0 0 1.5px rgba(255,210,63,.5), 0 0 24px -6px rgba(255,140,40,.45); }
  .tio-rules li { display: grid; grid-template-columns: 24px 1fr; gap: 8px; align-items: baseline; font-size: 13.5px; line-height: 1.3; color: #c9ad92; }
  .tio-rules li span:first-child { text-align: center; font-size: 15px; }
  .tio-rules li strong { color: #fff3e3; }
  .tio-rules li em { font-style: normal; font: 700 9.5px 'Space Mono', monospace; letter-spacing: .08em; color: ${INK}; background: #ff5a1f; padding: 0 4px; border-radius: 4px; margin-left: 4px; }
  @media (max-height: 700px) { .tio-rules ul { display: none; } }
  @keyframes tio-toast { 0% { opacity: 0; transform: translate(-50%, 16px) scale(.85); } 10%, 80% { opacity: 1; transform: translate(-50%, 0) scale(1); } 100% { opacity: 0; transform: translate(-50%, -6px); } }
  .tio-btns { display: flex; flex-direction: column; align-items: center; gap: 18px; }
  .tio-btns .ar-fire { width: min(28vw, 112px); font-size: 17px; }
  .tio-btns .tio-boost { width: min(22vw, 86px); font-size: 14px; color: ${INK}; text-shadow: 0 1px 0 rgba(255,255,255,.45);
    background: radial-gradient(circle at 40% 28%, #fffbe0 0 7%, #fff3b0 22%, #ffd23f 55%, #e08a0c 100%);
    box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.7), inset 0 -6px 12px rgba(120,50,0,.3), 0 6px 0 #8f4d00, 0 8px 0 ${INK}, 0 16px 30px -10px rgba(255,190,40,.6); }
  .tio-btns .tio-boost.down { box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.6), 0 1px 0 #8f4d00, 0 3px 0 ${INK}, 0 8px 20px -8px rgba(255,190,40,.6); }
  /* the ability button: quiet when empty (/compact), lit and pulsing when a power-up waits */
  .tio-btns .tio-ab { display: grid; place-items: center; line-height: 1.05; color: #fff3e3; text-shadow: 0 1px 0 rgba(0,0,0,.4);
    background: radial-gradient(circle at 40% 28%, #6a5040 0 8%, #3a2a1e 55%, #1f1811 100%);
    box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.18), inset 0 0 0 2px rgba(255,190,120,.35), 0 6px 0 #120c07, 0 8px 0 ${INK}, 0 14px 30px -12px #000; }
  .tio-btns .tio-ab.down { box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.15), 0 1px 0 #120c07, 0 3px 0 ${INK}; }
  .tio-btns .tio-ab.ready { color: #fff8ec; background: radial-gradient(circle at 40% 28%, #ffe9d2 0 7%, #ffa25e 24%, #ff5a1f 55%, #b8360a 100%);
    box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.55), 0 6px 0 #7a2406, 0 8px 0 ${INK}, 0 0 0 10px rgba(255,90,31,.2), 0 18px 36px -10px #ff5a1f; animation: tio-ready 1.1s ease-in-out infinite; }
  .tio-btns .tio-ab.ready.new { animation: tio-got .6s cubic-bezier(.3,1.8,.5,1), tio-ready 1.1s .6s ease-in-out infinite; }
  @keyframes tio-ready { 50% { box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.55), 0 6px 0 #7a2406, 0 8px 0 ${INK}, 0 0 0 18px rgba(255,90,31,.08), 0 18px 44px -6px #ff5a1f; } }
  @keyframes tio-got { from { transform: scale(.5) rotate(-20deg); } }
  .tio-ab em { font-style: normal; font-size: 34px; display: block; filter: drop-shadow(0 2px 0 rgba(0,0,0,.4)); }
  .tio-ab small { font: 700 10px 'Space Mono', monospace; letter-spacing: .04em; display: block; max-width: 84%; margin: 2px auto 0; }
  .tio-ab .use { font: 800 13px 'Bricolage Grotesque', sans-serif; letter-spacing: .1em; display: block; margin-top: 2px; }
  .tio-end .ar-place { font-size: clamp(60px, 20vw, 96px); }
  .tio-end .tio-sum { font: 800 22px 'Bricolage Grotesque', sans-serif; color: #ffe27a; }
`;
document.head.append(css);

let T = null; // the running game on this phone
// the end card closes itself after a while; a new round (Ny runde) cancels that and starts a fresh card
let endT = 0;

// two thumbs read as a pinch and quick taps as a double-tap: lock zooming while the game is open
const vp = document.querySelector('meta[name=viewport]');
const vp0 = vp?.getAttribute('content') || 'width=device-width, initial-scale=1, viewport-fit=cover';
const stop = (e) => { if (T) e.preventDefault(); };
const multi = (e) => { if (T && e.touches.length > 1) e.preventDefault(); };
function noZoom(on) {
  vp?.setAttribute('content', on ? 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover' : vp0);
  const f = on ? 'addEventListener' : 'removeEventListener';
  ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'touchmove'].forEach((t) => document[f](t, stop, { passive: false }));
  document[f]('touchstart', multi, { passive: false });
}
const now = () => Date.now() + (T?.off || 0);

function open(m) {
  // a new lobby after a round: start clean, not on the old card
  if (T && m.phase === 'lobby' && (T.ended || T.phase !== 'lobby')) close(true);
  if (T) return phase(m);
  window.vedWake?.('Token.io');
  const root = document.createElement('div');
  root.className = 'ar tio';
  root.innerHTML = `
    <div class="ar-top"><div class="ar-who"><div class="ar-eye">Token.io</div><div class="ar-name"><i></i><span>Du</span></div></div>
      <div class="tio-score"><b>0k</b><small>TOKENS</small></div></div>
    <div class="tio-ctx"><span>KONTEKST</span><div><i></i></div><span class="tio-n">10k</span></div>
    <div class="ar-view"><canvas></canvas><div class="tio-clock"></div><div class="tio-fx"></div><div class="ar-msg"></div></div>
    <div class="ar-pad"><div class="ar-stick"><div class="ar-puck"></div></div>
      <div class="tio-btns"><button class="ar-fire tio-boost" type="button">BOOST</button><button class="ar-fire tio-ab" type="button"></button></div></div>`;
  document.body.append(root);
  noZoom(true);
  T = {
    root, phase: m.phase, at: m.at || 0, dur: m.dur || 0, off: (m.now || Date.now()) - Date.now(),
    sx: 0, sy: 0, sendT: 0, last: '', roster: new Map(), myK: -1, ps: new Map(), toks: [], pows: [], helpers: [],
    me: null, fl: 0, fx: '', eats: [], score: -1, ds: 0, pops: [], shake: 0, boostT: 0, left: -1, fri: 0, raf: 0, count: -1, watching: false, joinedT: performance.now(), held: -1, cd: 0, mass: START,
  };
  T.cv = root.querySelector('canvas'); T.g = T.cv.getContext('2d');
  T.msg = root.querySelector('.ar-msg'); T.clock = root.querySelector('.tio-clock');
  T.scoreEl = root.querySelector('.tio-score b');
  T.puck = root.querySelector('.ar-puck'); T.ab = root.querySelector('.tio-ab'); T.boost = root.querySelector('.tio-boost');
  stick(root.querySelector('.ar-stick'));
  press(T.boost, () => { sendIn(1); buzz(15); if (T.me && !(T.fl & 16) && T.boostT <= 0) T.boostT = 0.45; });
  press(T.ab, () => { send({ type: 'tab' }); buzz(10); });
  showAbility();
  phase(m);
  let t0 = performance.now();
  const loop = (t) => { if (!T) return; const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; frame(dt, t / 1000); T.raf = requestAnimationFrame(loop); };
  T.raf = requestAnimationFrame(loop);
  sendIn(0); // joins the lobby
}
function close(fast) {
  clearTimeout(endT); endT = 0;
  if (!T) return;
  window.vedWakeCancel?.();
  noZoom(false);
  const r = T.root; cancelAnimationFrame(T.raf); T = null;
  if (fast) { r.remove(); return; }
  r.classList.add('out'); setTimeout(() => r.remove(), 500);
}
function phase(m) {
  T.phase = m.phase;
  if (m.at) T.at = m.at;
  if (m.dur) T.dur = m.dur;
  if (m.now) T.off = m.now - Date.now();
  if (T.phase === 'lobby') say(`<div class="tio-rules"><b>Du er en AI-agent.<br>Samle tokens. Spis de mindre.</b>
    <ul>${POW.map(([i, n, d, s]) => `<li><span>${i}</span><span><strong>${n}</strong>${s ? '' : '<em>BRUK</em>'} · ${d}</span></li>`).join('')}</ul></div>`);
  if (T.phase === 'fight') { T.count = -1; T.joinedT = performance.now(); say(''); } // the lobby's list goes; the countdown follows
}
const say = (html) => { if (T) T.msg.innerHTML = html; };

// ---------- controls ----------
function stick(base) {
  let id = null;
  const move = (e) => {
    const r = base.getBoundingClientRect(), max = r.width * 0.36;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    T.puck.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = d / max < 0.12;
    T.sx = dead ? 0 : dx / max; T.sy = dead ? 0 : dy / max;
  };
  base.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; base.setPointerCapture(id); T.puck.classList.add('held'); move(e); e.preventDefault(); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === id && T) move(e); });
  const up = (e) => { if (e.pointerId !== id || !T) return; id = null; T.sx = T.sy = 0; T.puck.classList.remove('held'); T.puck.style.transform = ''; };
  base.addEventListener('pointerup', up); base.addEventListener('pointercancel', up);
}
function press(b, fn) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); fn(); });
  const up = () => b.classList.remove('down');
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
function sendIn(b) {
  const x = Math.round(T.sx * 100), y = Math.round(T.sy * 100), s = `${x},${y}`;
  if (!b && s === T.last && T.sendT > -0.5) return;
  T.last = s; T.sendT = 1 / 12;
  send({ type: 'tin', x, y, b: b ? 1 : 0 });
}
function showAbility() {
  const h = T.held, was = T.ab.dataset.h;
  T.ab.innerHTML = h >= 0 ? `<span><em>${POW[h][0]}</em><small>${POW[h][1]}</small><span class="use">BRUK</span></span>` : '<span><small>/compact</small></span>';
  T.ab.classList.toggle('ready', h >= 0);
  if (h >= 0 && String(h) !== was) { T.ab.classList.remove('new'); void T.ab.offsetWidth; T.ab.classList.add('new'); buzz([20, 40, 20]); }
  T.ab.dataset.h = h;
  T.ab.disabled = h < 0 && (T.cd || T.mass < 24);
}

// ---------- each frame ----------
function frame(dt, time) {
  if (T.phase === 'fight') {
    const left = Math.ceil((T.at - now()) / 1000);
    if (left !== T.count && left >= 0 && left <= 3) {
      T.count = left;
      say(left > 0 ? `<b class="big">${left}</b>` : '<b class="big go">Kjør!</b>');
      buzz(left === 0 ? 60 : 18);
    }
    if (!T.watching && T.myK < 0 && T.roster.size && performance.now() - T.joinedT > 4000) {
      T.watching = true;
      card('<p class="ar-eye">Token.io</p><h2>Runden er i gang.</h2><p>Du er med i neste. Se på TV-en.</p>');
    }
  }
  if (!T) return;
  T.sendT -= dt;
  if (T.sendT <= 0) sendIn(0);
  const nowT = performance.now();
  // the others: move on with their last speed until the next update, then ease onto it
  const e = 1 - Math.exp(-dt * 15), em = 1 - Math.exp(-dt * 10);
  T.ps.forEach((p, k) => {
    // the drawn size follows on a spring: it overshoots a little when an agent grows
    p.dmv = (p.dmv || 0) + ((p.mass - p.dm) * 140 - (p.dmv || 0) * 11) * dt;
    p.dm = Math.max(1, p.dm + p.dmv * dt);
    if (k === T.myK) return;
    const age = Math.min(0.25, (nowT - p.at) / 1000);
    p.dx += (p.x + p.vx * age - p.dx) * e; p.dy += (p.y + p.vy * age - p.dy) * e;
  });
  for (const h of T.helpers) { h.dx += (h.x - h.dx) * e; h.dy += (h.y - h.dy) * e; }
  // CLAUDE.md: pull the real tokens here too, so they glide in between the token lists
  if (T.phase === 'fight') T.ps.forEach((p) => {
    if (!(p.fl & 64)) return;
    const R = radius(p.mass) + MAG;
    for (let i = 0; i < T.toks.length; i += 3) {
      if (T.toks[i + 2]) continue;
      const dx = p.dx - T.toks[i], dy = p.dy - T.toks[i + 1];
      if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
      const d = Math.hypot(dx, dy);
      if (d > R || d < 1) continue;
      const v = Math.min(d, MAGV * dt); T.toks[i] += dx / d * v; T.toks[i + 1] += dy / d * v;
    }
  });
  predict(dt, nowT);
  for (const f of T.eats) f.t += dt;
  T.eats = T.eats.filter((f) => f.t < 1.6);
  for (const f of T.pops) f.t += dt;
  T.pops = T.pops.filter((f) => f.t < 0.9);
  T.shake = Math.max(0, T.shake - dt);
  // the score counts up to the real one
  if (T.score >= 0) {
    const prev = Math.round(T.ds);
    T.ds += (T.score - T.ds) * (1 - Math.exp(-dt * 7));
    if (Math.abs(T.score - T.ds) < 0.5) T.ds = T.score;
    const v = Math.round(T.ds);
    if (v !== prev) T.scoreEl.textContent = `${v}k`;
  }
  draw(time);
}

// your own agent moves here at once, with the same rules as the laptop (speed by size, boost,
// cache, injection, frozen, walls); the laptop's position pulls it back softly, and snaps it
// when they disagree a lot (absorbed, respawned, /clear)
function predict(dt, nowT) {
  const p = T.ps.get(T.myK), me = T.me;
  if (!p || !me) return;
  T.boostT = Math.max(0, T.boostT - dt);
  const moving = T.phase === 'lobby' || T.phase === 'fight';
  if (moving) {
    const m = T.fl & 2 ? START : p.mass;
    let v = 330 * Math.pow(START / m, 0.33) * (T.boostT > 0 ? 2.1 : 1);
    if (T.fl & 16) v = 0;
    const sgn = T.fl & 8 ? -1 : 1, a = 1 - Math.exp(-dt * 8), r = radius(p.mass);
    me.vx += (T.sx * sgn * v - me.vx) * a; me.vy += (T.sy * sgn * v - me.vy) * a;
    me.x = Math.max(r, Math.min(W - r, me.x + me.vx * dt));
    me.y = Math.max(r, Math.min(H - r, me.y + me.vy * dt));
    for (const [wx, wy, ww, wh] of WALLS) {
      const cx = Math.max(wx, Math.min(wx + ww, me.x)), cy = Math.max(wy, Math.min(wy + wh, me.y));
      const d = Math.hypot(me.x - cx, me.y - cy), rr = r * 0.6;
      if (d < rr) {
        if (d > 0.01) { me.x = cx + (me.x - cx) / d * rr; me.y = cy + (me.y - cy) / d * rr; }
        else me.y = me.y < wy + wh / 2 ? wy - rr : wy + wh + rr;
      }
    }
  }
  const age = Math.min(0.25, (nowT - p.at) / 1000) + LAT;
  const tx = p.x + p.vx * age, ty = p.y + p.vy * age, err = Math.hypot(tx - me.x, ty - me.y);
  if (err > 240 || !moving) { me.x = tx; me.y = ty; }
  else { const c = 1 - Math.exp(-dt * 3); me.x += (tx - me.x) * c; me.y += (ty - me.y) * c; }
  p.dx = me.x; p.dy = me.y;
}

// ---------- sprites (painted once; the same look as the TV) ----------
const AUTO = [1, 1, 1, 0, 0, 0, 0, 1];
const sprite = (size, paint) => { const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size); return c; };
let SP = null;
document.fonts?.ready.then(() => { SP = null; floorKey = ''; });
function sprites() {
  if (SP) return SP;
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
  });
  const tiles = POW.map(([icon], k) => sprite(96, (g) => {
    const edge = AUTO[k] ? '#ffd23f' : '#ff5a1f';
    g.fillStyle = edge; g.globalAlpha = 0.25; g.beginPath(); g.roundRect(2, 2, 92, 92, 26); g.fill(); g.globalAlpha = 1;
    const gr = g.createLinearGradient(0, 8, 0, 88); gr.addColorStop(0, '#54392a'); gr.addColorStop(1, '#1f150d');
    g.fillStyle = gr; g.beginPath(); g.roundRect(9, 9, 78, 78, 20); g.fill();
    g.lineWidth = 6; g.strokeStyle = edge; g.stroke();
    g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.roundRect(5, 5, 86, 86, 23); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(14, 13, 68, 26, 12); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (icon === '×2') { g.font = '900 40px "Bricolage Grotesque", sans-serif'; g.lineWidth = 6; g.strokeStyle = INK; g.strokeText('×2', 48, 51); g.fillStyle = '#ffe27a'; g.fillText('×2', 48, 51); }
    else { g.font = '44px sans-serif'; g.fillStyle = '#fff'; g.fillText(icon, 48, 52); }
  }));
  SP = { tok: tok(false), fake: tok(true), gloss, tiles };
  return SP;
}
// an agent (the TV draws the same one): a glossy ball with an ink rim, two eyes that look where it heads
function agent(g, x, y, r, col, dir, sp, lw, blink = 0) {
  g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(x + 2, y + r * 0.9, r * 0.9, r * 0.26, 0, 0, 6.2832); g.fill();
  g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = col; g.fill();
  g.drawImage(sp.gloss, x - r, y - r, r * 2, r * 2);
  g.lineWidth = Math.max(lw, r * 0.09); g.strokeStyle = INK; g.stroke();
  const fx = Math.cos(dir), fy = Math.sin(dir), er = r * 0.2, ex = x + fx * r * 0.2, ey = y - r * 0.08 + fy * r * 0.14;
  for (const s of [-1, 1]) {
    const cx = ex + s * r * 0.3, cy = ey;
    g.fillStyle = '#fff8ec'; g.beginPath(); g.ellipse(cx, cy, er, er * (1 - blink * 0.9), 0, 0, 6.2832); g.fill();
    g.lineWidth = Math.max(lw * 0.6, r * 0.05); g.stroke();
    if (blink < 0.6) { g.fillStyle = INK; g.beginPath(); g.arc(cx + fx * er * 0.4, cy + fy * er * 0.4, er * 0.52, 0, 6.2832); g.fill(); }
  }
}
const easeBack = (t, s = 2.4) => { t = Math.min(1, Math.max(0, t)) - 1; return t * t * ((s + 1) * t + s) + 1; };
const pop = (g, text, x, y, fs, color, k = 1) => {
  g.save(); g.translate(x, y); g.scale(k, k);
  g.font = `800 ${fs}px "Bricolage Grotesque", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = fs * 0.3; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText(text, 0, 0);
  g.fillStyle = color; g.fillText(text, 0, 0); g.restore(); g.textBaseline = 'alphabetic';
};
// the floor, the firewalls and PROD: painted once (world units, 0.5 px per unit), drawn under the camera
const FS = 0.5;
let floorC = null, floorKey = '';
function floor() {
  if (floorKey === 'ok' && floorC) return floorC;
  const c = document.createElement('canvas'); c.width = W * FS + 200; c.height = H * FS + 200;
  const g = c.getContext('2d'); g.setTransform(FS, 0, 0, FS, 100, 100);
  let gr = g.createRadialGradient(W / 2, H * 0.4, 60, W / 2, H / 2, W * 0.7);
  gr.addColorStop(0, '#3e2a1b'); gr.addColorStop(0.5, '#24180f'); gr.addColorStop(1, '#120c07');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,190,120,.1)'; g.lineWidth = 3;
  for (let x = 100; x < W; x += 100) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 100; y < H; y += 100) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (const [x, y, ww, hh] of WALLS) {
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(x + 6, y + 12, ww, hh, 10); g.fill();
    const lg = g.createLinearGradient(x, y, x + ww, y + hh); lg.addColorStop(0, '#a8461c'); lg.addColorStop(1, '#5a200c');
    g.fillStyle = lg; g.beginPath(); g.roundRect(x, y, ww, hh, 10); g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(22,16,11,.55)'; g.lineWidth = 4;
    const hor = ww > hh, cs = 20, bl = 48;
    for (let i = 1; i * cs < (hor ? hh : ww); i++) { g.beginPath(); if (hor) { g.moveTo(x, y + i * cs); g.lineTo(x + ww, y + i * cs); } else { g.moveTo(x + i * cs, y); g.lineTo(x + i * cs, y + hh); } g.stroke(); }
    for (let i = 0; i * cs < (hor ? hh : ww); i++) for (let j = (i % 2) * bl / 2; j < (hor ? ww : hh); j += bl) {
      g.beginPath(); if (hor) { g.moveTo(x + j, y + i * cs); g.lineTo(x + j, y + (i + 1) * cs); } else { g.moveTo(x + i * cs, y + j); g.lineTo(x + (i + 1) * cs, y + j); } g.stroke();
    }
    g.restore();
    g.lineWidth = 6; g.strokeStyle = INK; g.beginPath(); g.roundRect(x, y, ww, hh, 10); g.stroke();
    g.fillStyle = 'rgba(255,220,170,.35)'; g.beginPath(); g.roundRect(x + 6, y + 4, Math.max(4, ww - 12), 6, 3); g.fill();
  }
  const [px, py, pw, ph] = PROD;
  gr = g.createRadialGradient(px + pw / 2, py + ph / 2, 20, px + pw / 2, py + ph / 2, pw);
  gr.addColorStop(0, 'rgba(255,111,156,.32)'); gr.addColorStop(1, 'rgba(255,111,156,0)');
  g.fillStyle = gr; g.fillRect(px - pw, py - ph, pw * 3, ph * 3);
  let lg = g.createLinearGradient(0, py, 0, py + ph); lg.addColorStop(0, '#5a2030'); lg.addColorStop(1, '#2a0e16');
  g.fillStyle = lg; g.beginPath(); g.roundRect(px, py, pw, ph, 16); g.fill(); g.lineWidth = 6; g.strokeStyle = '#ff6f9c'; g.stroke();
  const dx = px + pw / 2, dw = 52, dh = 14, top = py + 28;
  lg = g.createLinearGradient(dx - dw, 0, dx + dw, 0); lg.addColorStop(0, '#ffb3cb'); lg.addColorStop(0.5, '#ff6f9c'); lg.addColorStop(1, '#b03a62');
  for (let i = 2; i >= 0; i--) {
    const cy = top + i * 18;
    g.fillStyle = lg; g.beginPath(); g.ellipse(dx, cy + 8, dw, dh, 0, 0, Math.PI); g.lineTo(dx - dw, cy); g.ellipse(dx, cy, dw, dh, 0, Math.PI, 0, true); g.closePath(); g.fill();
    g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
  }
  g.fillStyle = '#ffd0de'; g.beginPath(); g.ellipse(dx, top, dw, dh, 0, 0, 6.2832); g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 34px "Space Mono", monospace'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = INK;
  g.strokeText('PROD', dx, py + ph - 40); g.fillStyle = '#ffd0de'; g.fillText('PROD', dx, py + ph - 40);
  g.font = '700 16px "Space Mono", monospace'; g.fillStyle = '#ff9cb8'; g.fillText('ALDRI RØR', dx, py + ph - 16);
  floorC = c; floorKey = 'ok';
  return c;
}

// ---------- drawing: a close view that follows your agent ----------
function draw(time) {
  const cv = T.cv, g = T.g, dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const sp = sprites();
  const me = T.ps.get(T.myK);
  const cx = me ? me.dx : W / 2, cy = me ? me.dy : H / 2;
  // the bigger you are, the more you see
  const span = me ? 520 + radius(me.dm) * 7 : 1400;
  const s = (Math.min(cv.width, cv.height * 1.3)) / span, u = dpr / s;
  const sk = T.shake > 0 ? T.shake / 0.35 * 7 * u : 0, ox = sk ? (Math.random() * 2 - 1) * sk : 0, oy = sk ? (Math.random() * 2 - 1) * sk : 0;
  g.setTransform(1, 0, 0, 1, 0, 0);
  let gr = g.createLinearGradient(0, 0, 0, cv.height); gr.addColorStop(0, '#1e140d'); gr.addColorStop(1, '#0d0906');
  g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(s, 0, 0, s, cv.width / 2 - (cx + ox) * s, cv.height / 2 - (cy + oy) * s);
  g.drawImage(floor(), -100 / FS, -100 / FS, (W * FS + 200) / FS, (H * FS + 200) / FS);
  // the field's lit edge: warm, hot on Fredagsdeploy
  g.lineWidth = 10 * u; g.strokeStyle = T.fri ? 'rgba(255,90,31,.35)' : 'rgba(255,190,120,.14)'; g.strokeRect(0, 0, W, H);
  g.lineWidth = 4 * u; g.strokeStyle = T.fri ? '#ff5a1f' : 'rgba(255,190,120,.6)'; g.strokeRect(0, 0, W, H);
  // tokens: they spin; the hallucinated ones flicker; the ones under you are already yours
  const tr = Math.max(13, 6 * u);
  const mp = T.ps.get(T.myK), mr = mp ? radius(mp.dm) : 0;
  const under = (x, y, pad = 0) => mp && Math.abs(x - mp.dx) < mr + pad && Math.abs(y - mp.dy) < mr + pad && Math.hypot(x - mp.dx, y - mp.dy) < mr + pad;
  for (let i = 0; i < T.toks.length; i += 3) {
    const x = T.toks[i], y = T.toks[i + 1];
    if (under(x, y)) continue;
    const fake = T.toks[i + 2], sx = 0.3 + 0.7 * Math.abs(Math.cos(time * 2.2 + x * 0.05));
    g.globalAlpha = fake ? 0.5 + 0.45 * Math.abs(Math.sin(time * 6 + x)) : 1;
    g.drawImage(fake ? sp.fake : sp.tok, x - tr * sx, y - tr, tr * 2 * sx, tr * 2);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < T.pows.length; i += 3) {
    const x = T.pows[i], y = T.pows[i + 1] + Math.sin(time * 3 + T.pows[i]) * 6, k = T.pows[i + 2];
    if (under(x, y, 16)) continue;
    const ph = (time * 0.9 + x * 0.01) % 1;
    g.beginPath(); g.arc(x, y, 34 + ph * 34, 0, 6.2832); g.lineWidth = 4 * u; g.strokeStyle = AUTO[k] ? `rgba(255,210,63,${0.6 * (1 - ph)})` : `rgba(255,90,31,${0.6 * (1 - ph)})`; g.stroke();
    g.drawImage(sp.tiles[k], x - 34, y - 34, 68, 68);
  }
  for (const hh of T.helpers) agent(g, hh.dx, hh.dy, 18, T.roster.get(hh.k)?.color || '#fff3e3', 0, sp, 2 * u);
  const list = [...T.ps.entries()].sort((a, b) => b[1].dm - a[1].dm);
  for (const [k, p] of list) {
    const r = radius(p.dm), col = T.roster.get(k)?.color || '#fff3e3', mine = k === T.myK;
    // the eyes turn where the agent is heading
    const vx = mine && T.me ? T.me.vx : p.vx, vy = mine && T.me ? T.me.vy : p.vy;
    if (Math.hypot(vx, vy) > 25) { const want = Math.atan2(vy, vx); p.face = (p.face ?? want) + Math.atan2(Math.sin(want - (p.face ?? want)), Math.cos(want - (p.face ?? want))) * 0.2; }
    if (p.fl & 64) { g.lineWidth = 3 * u; g.strokeStyle = 'rgba(255,210,63,.55)'; g.setLineDash([6 * u, 10 * u]); g.lineDashOffset = -time * 40 * u; g.beginPath(); g.arc(p.dx, p.dy, r + MAG, 0, 6.2832); g.stroke(); g.setLineDash([]); }
    if (mine) {
      const ph = (time * 1.1) % 1;
      g.beginPath(); g.arc(p.dx, p.dy, r + (6 + ph * 22) * u, 0, 6.2832); g.lineWidth = 3 * u; g.strokeStyle = `rgba(255,226,122,${0.75 * (1 - ph)})`; g.stroke();
    }
    g.globalAlpha = p.fl & 32 ? 0.6 + 0.4 * Math.abs(Math.sin(time * 10)) : 1;
    const bob = p.fl & 16 ? Math.sin(time * 40) * 3 * u : 0;
    const blink = p.fl & 16 ? 0.7 : (time * 0.37 + k * 0.29) % 1 < 0.035 ? 1 : 0;
    agent(g, p.dx + bob, p.dy, r, col, p.face ?? 0, sp, 2.5 * u, blink);
    g.globalAlpha = 1;
    if (p.fl & 1) { g.beginPath(); g.arc(p.dx, p.dy, r + 10 * u, 0, 6.2832); g.fillStyle = 'rgba(143,227,162,.12)'; g.fill(); g.lineWidth = 4 * u; g.strokeStyle = '#8fe3a2'; g.stroke(); }
    if (p.fl & 8) { g.lineWidth = 4 * u; g.strokeStyle = '#ff6f9c'; g.setLineDash([6 * u, 6 * u]); g.beginPath(); g.arc(p.dx, p.dy, r + 9 * u, time * 4, time * 4 + 5); g.stroke(); g.setLineDash([]); }
    if (p.fl & 16) {
      g.font = `800 ${16 * u}px "Space Mono", monospace`; g.textAlign = 'center'; g.lineWidth = 5 * u; g.lineJoin = 'round'; g.strokeStyle = INK;
      g.strokeText('429', p.dx, p.dy - r - 14 * u); g.fillStyle = '#ff6f9c'; g.fillText('429', p.dx, p.dy - r - 14 * u);
    }
  }
  // swallows: the small one is pulled in and spins away; then a ring, a burst of tokens, +Nk rising
  for (const f of T.eats) {
    const a = T.ps.get(f.a);
    if (!a) continue;
    const ar = radius(a.dm), q = Math.min(1, f.t / 0.4), e = q * q;
    if (q < 1) {
      g.globalAlpha = 1 - q * 0.4;
      g.save(); g.translate(f.x + (a.dx - f.x) * e, f.y + (a.dy - f.y) * e); g.rotate(q * 4);
      agent(g, 0, 0, Math.max(1, f.r * (1 - e)), f.color, 0, sp, 2 * u, 1); g.restore();
    }
    const k = (f.t - 0.32) / 0.7;
    if (k > 0 && k < 1) {
      const o = 1 - Math.pow(1 - k, 3);
      g.globalAlpha = 1 - k; g.lineWidth = (7 * (1 - k) + 2) * u; g.strokeStyle = '#ffe27a';
      g.beginPath(); g.arc(a.dx, a.dy, ar + 10 * u + 90 * o, 0, 6.2832); g.stroke();
      g.globalAlpha = 1 - k * k;
      for (let i = 0; i < 12; i++) {
        const an = i / 12 * 6.2832 + f.n, d = ar + 100 * o, z = tr * (1.2 - k * 0.5), sx = 0.3 + 0.7 * Math.abs(Math.cos(time * 8 + i));
        g.drawImage(sp.tok, a.dx + Math.cos(an) * d - z * sx, a.dy + Math.sin(an) * d - z, z * 2 * sx, z * 2);
      }
    }
    const t2 = (f.t - 0.32) / 1.25;
    if (t2 > 0 && t2 < 1) {
      g.globalAlpha = t2 > 0.7 ? (1 - t2) / 0.3 : 1;
      const fs = (f.a === T.myK ? 36 : 22) * u;
      pop(g, `+${f.n}k`, a.dx, a.dy - ar - fs - 50 * u * (1 - Math.pow(1 - t2, 2)), fs, '#ffe27a', easeBack(Math.min(1, t2 / 0.25), 3));
    }
    g.globalAlpha = 1;
  }
  // tokens in: a small +Nk floats off your agent
  if (mp) for (const f of T.pops) {
    const q = f.t / 0.9;
    g.globalAlpha = q > 0.6 ? (1 - q) / 0.4 : 1;
    pop(g, f.text, mp.dx + mr * 0.6, mp.dy - mr - 10 * u - q * 34 * u, 15 * u, '#ffe27a', easeBack(Math.min(1, f.t / 0.2), 3));
    g.globalAlpha = 1;
  }
  g.textBaseline = 'alphabetic'; g.textAlign = 'center';
  for (const [k, p] of list) {
    const mine = k === T.myK, name = mine ? 'Du' : T.roster.get(k)?.name || '';
    const r = radius(p.dm), fs = (mine ? 15 : 12) * u;
    g.font = `${mine ? 800 : 700} ${fs}px ${mine ? '"Bricolage Grotesque", sans-serif' : '"Space Mono", monospace'}`;
    const y = p.dy + r + fs * 1.25;
    g.lineWidth = 4.5 * u; g.lineJoin = 'round'; g.strokeStyle = 'rgba(22,16,11,.92)'; g.strokeText(name, p.dx, y);
    g.fillStyle = mine ? '#ffe27a' : '#fff3e3'; g.fillText(name, p.dx, y);
  }
}

// ---------- from the talk ----------
function roster(m) {
  if (!T) return;
  T.roster = new Map(m.list.map(([k, id, name, color]) => [k, { id, name, color }]));
  T.roster.forEach((r, k) => { if (r.id === meId) T.myK = k; });
  const me = T.roster.get(T.myK);
  // in the game after all: the "watch the TV" card goes
  if (me && T.watching) { T.watching = false; T.root.querySelector('.ar-card')?.remove(); }
  if (me) {
    const n = T.root.querySelector('.ar-name');
    n.querySelector('span').textContent = me.name;
    n.querySelector('i').style.background = me.color;
    T.root.style.setProperty('--pc', me.color);
  }
}
function state(m) {
  if (!T) return;
  const seen = new Set();
  const at = performance.now();
  for (let i = 0; i < m.p.length; i += 10) {
    const [k, x, y, mass, score, fl, held, cd, vx, vy] = m.p.slice(i, i + 10);
    seen.add(k);
    const p = T.ps.get(k);
    if (p) Object.assign(p, { x, y, vx, vy, mass, score, fl, at });
    else T.ps.set(k, { x, y, vx, vy, dx: x, dy: y, mass, dm: mass, score, fl, at });
    if (k === T.myK) {
      if (!T.me) T.me = { x, y, vx, vy };
      // active effects: cache, ×2 and sandbox start on pickup and can run together
      const fx = (fl & 2 ? 'c' : '') + (fl & 4 ? 'm' : '') + (fl & 1 ? 's' : '') + (fl & 64 ? 'd' : '');
      if (fx !== T.fx) {
        T.fx = fx;
        const box = T.root.querySelector('.tio-fx');
        box.innerHTML = (fl & 2 ? '<b>⚡</b>' : '') + (fl & 4 ? '<b>×2</b>' : '') + (fl & 1 ? '<b class="sb">🛡</b>' : '') + (fl & 64 ? '<b>📄</b>' : '');
        if (fx.length > (T.fxN || 0)) { buzz([15, 30, 25]); window.vedArFx?.confetti(box.lastElementChild || box, 10, 0.6); }
        T.fxN = fx.length;
      }
      T.fl = fl;
      if (held !== T.held || !!cd !== !!T.cd || (mass >= 24) !== (T.mass >= 24)) { T.held = held; T.cd = cd; T.mass = mass; showAbility(); }
      T.mass = mass;
      if (score > T.score) {
        // tokens in: the number counts up, a +Nk floats off your agent, a light tap
        const nowMs = performance.now();
        if (T.score >= 0 && !T.ate) T.acc = (T.acc || 0) + score - T.score;
        T.ate = false;
        if (T.acc && nowMs - (T.popT || 0) > 380) { T.pops.push({ text: `+${T.acc}k`, t: 0 }); T.acc = 0; T.popT = nowMs; buzz(6); }
      }
      T.score = score;
      const f = T.root.querySelector('.tio-ctx i');
      f.style.width = `${Math.min(100, (mass / MAXCTX) * 100)}%`;
      f.classList.toggle('hot', mass > MAXCTX * 0.8);
      T.root.querySelector('.tio-n').textContent = `${mass}k`;
      T.boost.disabled = !!(fl & 16);
    }
  }
  if (m.u) T.pows = m.u;
  T.ps.forEach((_, k) => { if (!seen.has(k)) T.ps.delete(k); });
  T.helpers = [];
  for (let i = 0; i < (m.h || []).length; i += 3) T.helpers.push({ k: m.h[i], x: m.h[i + 1], y: m.h[i + 2], dx: m.h[i + 1], dy: m.h[i + 2] });
  T.left = m.left; T.fri = m.fri;
  if (m.left >= 0) {
    const s = Math.ceil(m.left / 10);
    T.clock.textContent = m.fri ? `FREDAGSDEPLOY · TOKENS ×2 · ${s}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    T.clock.classList.toggle('fri', !!m.fri);
  } else T.clock.textContent = '';
}
function tokens(m) { if (T) { T.toks = m.t || []; if (m.u) T.pows = m.u; } }
function eat(m) {
  if (!T) return;
  T.eats.push({ a: m.a, x: m.x, y: m.y, r: m.r, n: m.n, color: T.roster.get(m.b)?.color || '#fff3e3', t: 0 });
  const a = T.ps.get(m.a);
  if (a) a.dmv = (a.dmv || 0) + m.n * 9; // the kick: the size overshoots, then settles
  if (m.b === T.myK) {
    // you were absorbed: a shake and a red edge
    T.shake = 0.35; buzz([60, 40, 120]);
    const v = T.root.querySelector('.ar-view'), gl = document.createElement('div');
    gl.className = 'tio-gulp lost'; v.append(gl); setTimeout(() => gl.remove(), 800);
  }
  if (m.a !== T.myK) return;
  // you ate: a buzz, a gold glow round the view, a shake, and the score jumps
  T.ate = true; T.shake = 0.35;
  buzz([25, 30, 70]);
  const v = T.root.querySelector('.ar-view'), gl = document.createElement('div');
  gl.className = 'tio-gulp'; v.append(gl); setTimeout(() => gl.remove(), 800);
  const sc = T.root.querySelector('.tio-score b');
  sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
}
function toast(m) {
  if (!T || m.id !== meId) return;
  T.root.querySelector('.tio-toast')?.remove();
  const t = document.createElement('div');
  t.className = 'tio-toast'; t.textContent = m.text;
  const ms = Math.min(4500, 2400 + m.text.length * 25); // long messages (what a power-up does) stay longer
  t.style.setProperty('--t', ms + 'ms');
  T.root.querySelector('.ar-view').append(t);
  setTimeout(() => t.remove(), ms + 100);
  buzz([30, 30, 30]);
}
function card(html) {
  if (!T) return;
  T.root.querySelector('.ar-card')?.remove();
  const c = document.createElement('div');
  c.className = 'ar-card'; c.innerHTML = html;
  T.root.append(c);
  return c;
}
function end(m) {
  if (!T) return;
  if (!m.name) return close();              // the talk moved on mid-round
  T.ended = true;
  const mine = (m.ranks || []).find((r) => r[0] === meId);
  const me = m.winner && m.winner === meId;
  const c = card(`${me ? window.vedArFx?.crownSvg || '' : ''}<p class="ar-eye">Token.io</p><h2>${me ? 'Du vant.' : `${esc(m.name)} vant.`}</h2>
    ${mine ? `<div class="ar-place">${mine[1]}<small>av ${m.total}</small></div><p class="tio-sum">${mine[2]}k tokens samlet.</p>` : ''}<p>Se opp på skjermen.</p>`);
  c.classList.add('tio-end');
  if (me) {
    c.classList.add('ar-win'); buzz([80, 60, 80, 60, 300]);
    const h = c.querySelector('h2');
    [450, 950, 1550].forEach((d) => setTimeout(() => { if (h.isConnected) window.vedArFx?.confetti(h, 24, 1.3); }, d));
  }
  endT = setTimeout(() => close(), 9000);
}

// ---------- messages ----------
const handle = (m) => {
  if (!m?.type) return;
  if (m.type === 'tio') open(m);
  if (m.type === 'tio-roster') roster(m);
  if (m.type === 'tio-state') state(m);
  if (m.type === 'tio-tok') tokens(m);
  if (m.type === 'tio-ev') toast(m);
  if (m.type === 'tio-eat') eat(m);
  if (m.type === 'tio-end') end(m);
  if (m.type === 'room-reset' || m.type === 'reset') close(true);
};
const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  handle(m);
  if (m.type === 'state' && m.game?.type === 'tio') handle(m.game);
};
if (window.vedGameNow?.type === 'tio') handle(window.vedGameNow);
