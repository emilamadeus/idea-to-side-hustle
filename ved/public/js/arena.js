// The arena on the phone: a joystick, a fire button, three hearts, and the whole arena, with your
// own dot labelled Du. Last one standing wins; the TV shows the whole arena.
//   The phone owns its own position (steering is instant here) and sends it ~15 times a second.
//   The talk decides hits, lives, the ring and who is out, and sends the state back ~12 a second.
//   Out: a ghost card with your place and a cheer button (sparks on the TV).
// Messages come through window.vedHook (chained after play.js). The numbers match src/slides/arena.js.
const PR = 18, SPEED = 210, BSPD = 420, BLIFE = 1.15, BR = 6, CD = 0.45;
const send = (m) => window.vedSend?.(m);
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const meId = (() => { try { return JSON.parse(localStorage.getItem('ved-voter') || '""').slice(0, 6); } catch { return ''; } })();
const INK = '#1a120c';

// gold lettering on the phone (the TV's goldText): a gradient face, a dark drop, a warm glow
const GOLD = `background: linear-gradient(180deg, #fffbe0 0%, #ffe58a 22%, #ffc72c 46%, #f39a12 60%, #ffd75e 76%, #fff1b0 88%, #c77a06 100%); -webkit-background-clip: text; background-clip: text; color: transparent;`;
const css = document.createElement('style');
css.textContent = `
  .ar { position: fixed; inset: 0; z-index: 35; display: flex; flex-direction: column; gap: 12px; color: #fff3e3;
    padding: calc(14px + env(safe-area-inset-top)) 16px calc(18px + env(safe-area-inset-bottom));
    background: radial-gradient(120% 55% at 50% -10%, rgba(255,90,31,.26), transparent 62%), radial-gradient(90% 50% at 100% 40%, rgba(255,210,63,.10), transparent 70%),
      radial-gradient(100% 50% at 0% 105%, rgba(255,111,156,.10), transparent 70%), linear-gradient(180deg, #231710 0%, #19110b 55%, #120c07 100%);
    font-family: 'Bricolage Grotesque', system-ui, sans-serif; touch-action: none; user-select: none; -webkit-user-select: none;
    -webkit-touch-callout: none; overflow: hidden; animation: ar-in .5s cubic-bezier(.2,.8,.2,1) both; }
  .ar.out { transition: opacity .45s, transform .45s; opacity: 0; transform: scale(.97); }
  @keyframes ar-in { from { opacity: 0; transform: translateY(18px) scale(.98); } }
  .ar-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .ar-who { min-width: 0; }
  .ar-eye { font: 700 11px 'Space Mono', monospace; letter-spacing: .22em; text-transform: uppercase; color: #ff5a1f; display: flex; align-items: center; gap: 10px; }
  .ar-eye::before { content: ''; width: 22px; height: 3px; border-radius: 3px; background: linear-gradient(90deg, #ff5a1f, #ffd23f); box-shadow: 0 0 8px rgba(255,90,31,.8); }
  .ar-name { font-weight: 800; font-size: 24px; letter-spacing: -.03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 8px; }
  .ar-name i { width: 16px; height: 16px; border-radius: 50%; border: 2.5px solid ${INK}; flex: none; box-shadow: inset -2px -3px 0 rgba(0,0,0,.25), inset 2px 2px 0 rgba(255,255,255,.45); }
  .ar-hearts { display: flex; gap: 6px; flex: none; }
  .ar-hearts svg { width: 36px; height: 34px; overflow: visible; transition: transform .2s; filter: drop-shadow(0 3px 0 rgba(0,0,0,.45)); }
  .ar-hearts .lost { animation: ar-crack .7s cubic-bezier(.3,1.6,.5,1) both; }
  @keyframes ar-crack { 0% { transform: scale(1.6) rotate(-14deg); } 35% { transform: scale(.8) rotate(10deg); } 100% { transform: scale(.82); opacity: .55; } }
  .ar-alive { font: 700 11px 'Space Mono', monospace; letter-spacing: .14em; color: #c9ad92; margin-top: 3px; text-align: right; }
  .ar-alive b { color: #ffd23f; font-size: 13px; display: inline-block; }
  .ar-alive b.tick { animation: ar-tickn .5s cubic-bezier(.3,1.8,.5,1); }
  @keyframes ar-tickn { from { transform: scale(1.8); color: #fff3e3; } }
  .ar-view { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; }
  .ar-view canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .ar-msg { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; pointer-events: none; padding: 0 30px; }
  .ar-msg b { font-weight: 800; font-size: 24px; letter-spacing: -.02em; line-height: 1.15; text-shadow: 0 2px 16px #000, 0 0 2px #000; }
  .ar-msg b.big { font-size: 130px; font-weight: 800; line-height: 1; padding: 0 .08em; ${GOLD}
    text-shadow: none; filter: drop-shadow(0 4px 0 #8f4d00) drop-shadow(0 6px 0 #2a1408) drop-shadow(0 0 24px rgba(255,140,40,.6)); animation: ar-tick .95s cubic-bezier(.3,1.5,.5,1) both; }
  .ar-msg b.go { font-size: 80px; background: linear-gradient(180deg, #fff3e3, #ffb27a 40%, #ff5a1f 75%, #a8320a); -webkit-background-clip: text; background-clip: text; }
  @keyframes ar-tick { 0% { transform: scale(2.4) rotate(8deg); opacity: 0; } 30% { transform: scale(1) rotate(0); opacity: 1; } 78% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(.6); } }
  .ar-flash { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle, transparent 40%, rgba(255,60,40,.6)); opacity: 0; }
  .ar-flash.on { animation: ar-flash .5s ease-out; }
  @keyframes ar-flash { from { opacity: 1; } to { opacity: 0; } }
  .ar-pad { display: flex; align-items: center; justify-content: space-between; height: min(36vh, 220px); flex: none; }
  .ar-stick { position: relative; width: min(44vw, 190px); aspect-ratio: 1; border-radius: 50%; touch-action: none;
    background: radial-gradient(circle at 50% 40%, #33241a 0 50%, #22180f 66%, #180f09 67%);
    box-shadow: inset 0 0 0 2.5px rgba(255,190,120,.5), inset 0 12px 30px rgba(0,0,0,.6), inset 0 -2px 0 rgba(255,255,255,.06), 0 0 26px -8px rgba(255,122,47,.6), 0 20px 40px -20px #000; }
  .ar-stick::before { content: ''; position: absolute; inset: 5%; border-radius: 50%;
    background: repeating-conic-gradient(from -4deg, rgba(255,190,120,.6) 0 8deg, transparent 8deg 90deg);
    -webkit-mask: radial-gradient(circle closest-side, transparent 84%, #000 85% 100%); mask: radial-gradient(circle closest-side, transparent 84%, #000 85% 100%); }
  .ar-stick::after { content: ''; position: absolute; inset: 22%; border-radius: 50%; border: 2px dashed rgba(255,190,120,.2); }
  .ar-puck { position: absolute; left: 50%; top: 50%; width: 46%; aspect-ratio: 1; margin: -23% 0 0 -23%; border-radius: 50%; z-index: 1;
    background: radial-gradient(circle at 38% 30%, #fffaf0 0 8%, var(--pc, #ff7a2f) 32%, color-mix(in srgb, var(--pc, #ff7a2f) 55%, #000) 100%);
    box-shadow: 0 0 0 3px ${INK}, inset 0 -6px 12px rgba(0,0,0,.35), 0 6px 0 color-mix(in srgb, var(--pc, #ff7a2f) 40%, #000), 0 16px 24px -6px rgba(0,0,0,.8), 0 0 34px -4px var(--pc, #ff7a2f);
    transition: transform .32s cubic-bezier(.3,1.7,.5,1); will-change: transform; }
  .ar-puck.held { transition: none; }
  .ar-puck::after { content: ''; position: absolute; inset: 26%; border-radius: 50%; box-shadow: inset 0 2px 0 rgba(255,255,255,.4), inset 0 -2px 4px rgba(0,0,0,.3);
    background: radial-gradient(circle, rgba(0,0,0,.12), transparent 70%); }
  .ar-fire { -webkit-tap-highlight-color: transparent; position: relative; width: min(34vw, 140px); aspect-ratio: 1; border-radius: 50%; border: 0; padding: 0; cursor: pointer; touch-action: none;
    background: radial-gradient(circle at 40% 28%, #ffe9d2 0 7%, #ffa25e 24%, #ff5a1f 55%, #b8360a 100%); color: #fff8ec;
    box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.55), inset 0 -8px 16px rgba(0,0,0,.3), 0 8px 0 #7a2406, 0 10px 0 ${INK}, 0 0 0 12px rgba(255,90,31,.14), 0 22px 40px -10px #ff5a1f;
    font: 800 21px 'Bricolage Grotesque', sans-serif; letter-spacing: .01em; text-shadow: 0 2px 0 rgba(0,0,0,.35); transition: transform .08s, box-shadow .08s; }
  .ar-fire::before { content: ''; position: absolute; left: 16%; right: 16%; top: 7%; height: 34%; border-radius: 50% 50% 40% 40%; pointer-events: none;
    background: linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,0)); }
  .ar-fire.down { transform: translateY(6px) scale(.97); box-shadow: 0 0 0 3px ${INK}, inset 0 3px 0 rgba(255,255,255,.4), inset 0 -6px 14px rgba(0,0,0,.35), 0 2px 0 #7a2406, 0 4px 0 ${INK}, 0 0 0 12px rgba(255,90,31,.22), 0 10px 26px -8px #ff5a1f; }
  .ar-fire.shot::after { content: ''; position: absolute; inset: -6px; border-radius: 50%; border: 4px solid #fff3c4; pointer-events: none; animation: ar-ring .35s ease-out forwards; }
  @keyframes ar-ring { from { transform: scale(.9); opacity: .9; } to { transform: scale(1.3); opacity: 0; } }
  .ar-fire:disabled { filter: grayscale(.85) brightness(.55); }
  .ar-fire i { position: absolute; inset: -9px; border-radius: 50%; pointer-events: none;
    background: conic-gradient(rgba(255,243,196,.95) calc(var(--cd, 0) * 1turn), transparent 0);
    -webkit-mask: radial-gradient(circle, transparent calc(50% - 4px), #000 calc(50% - 4px));
            mask: radial-gradient(circle, transparent calc(50% - 4px), #000 calc(50% - 4px)); }
  .ar-card { position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column; justify-content: center; gap: 16px; padding: 0 26px; overflow: hidden;
    background: radial-gradient(120% 60% at 50% -12%, rgba(255,90,31,.34), transparent 62%), radial-gradient(90% 55% at 100% 30%, rgba(255,210,63,.12), transparent 70%),
      linear-gradient(180deg, rgba(35,23,16,.97) 0%, rgba(25,17,11,.97) 55%, rgba(18,12,7,.98) 100%);
    animation: ar-in .6s .2s both; }
  .ar-card > * { position: relative; }
  .ar-card h2 { margin: 0; font-weight: 800; font-size: clamp(34px, 11vw, 52px); line-height: .98; letter-spacing: -.04em; }
  .ar-card h2.ko { color: #ff5a1f; text-transform: uppercase; text-shadow: 0 3px 0 #5a1c04, 0 0 26px rgba(255,90,31,.55); animation: ar-slam .55s .3s cubic-bezier(.3,1.6,.5,1) both; }
  @keyframes ar-slam { from { transform: scale(2) rotate(-6deg); opacity: 0; } }
  .ar-card p { margin: 0; color: #c9ad92; font-size: 16px; }
  .ar-place { font: 800 clamp(70px, 24vw, 112px)/1 'Bricolage Grotesque', sans-serif; letter-spacing: -.05em; padding-bottom: 6px; ${GOLD}
    filter: drop-shadow(0 3px 0 #8f4d00) drop-shadow(0 4px 0 #2a1408) drop-shadow(0 0 18px rgba(255,140,40,.5)); animation: ar-slam .6s .45s cubic-bezier(.3,1.6,.5,1) both; }
  .ar-place small { font: 700 .26em 'Space Mono', monospace; letter-spacing: 0; margin-left: 10px; -webkit-text-fill-color: #c9ad92; }
  .ar-cheer { position: relative; border: 0; border-radius: 22px; padding: 20px; font: 800 21px 'Bricolage Grotesque', sans-serif; color: ${INK};
    background: linear-gradient(180deg, #fff1b0, #ffd23f 48%, #e89a0c); text-shadow: 0 1px 0 rgba(255,255,255,.4);
    box-shadow: inset 0 2px 0 rgba(255,255,255,.6), 0 6px 0 #8f5a00, 0 8px 0 rgba(0,0,0,.35), 0 14px 30px -6px rgba(255,210,63,.45); touch-action: manipulation; transition: transform .1s, box-shadow .1s; }
  .ar-cheer:active { transform: translateY(5px); box-shadow: inset 0 2px 0 rgba(255,255,255,.5), 0 1px 0 #8f5a00, 0 2px 0 rgba(0,0,0,.35), 0 6px 16px -6px rgba(255,210,63,.45); }
  .ar-win h2 { font-size: clamp(46px, 15vw, 70px); padding-bottom: 6px; ${GOLD}
    filter: drop-shadow(0 3px 0 #8f4d00) drop-shadow(0 5px 0 #2a1408) drop-shadow(0 0 22px rgba(255,140,40,.6)); animation: ar-slam .7s .3s cubic-bezier(.3,1.6,.5,1) both; }
  .ar-crown { width: 74px; height: 56px; animation: ar-drop .8s .1s cubic-bezier(.3,1.6,.5,1) both; filter: drop-shadow(0 4px 0 rgba(0,0,0,.45)) drop-shadow(0 0 16px rgba(255,190,60,.55)); }
  @keyframes ar-drop { from { transform: translateY(-80px) rotate(-20deg); opacity: 0; } }
  /* confetti from a point (cheer, the win) */
  .ar-conf { position: fixed; left: 0; top: 0; width: 12px; height: 7px; border-radius: 2px; pointer-events: none; z-index: 60; will-change: transform, opacity; }
`;
document.head.append(css);
// a burst of confetti out of an element; plain DOM and the Web Animations API, so it costs nothing after
const CONF = ['#ff5a1f', '#ffd23f', '#fff3e3', '#ff6f9c', '#ff9a3d', '#ffe9b8'];
function confetti(from, n = 18, spread = 1) {
  const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'ar-conf'; c.style.background = CONF[i % CONF.length];
    document.body.append(c);
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5, v = (120 + Math.random() * 170) * spread;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v, rot = (Math.random() - 0.5) * 900, d = 900 + Math.random() * 500;
    c.animate([
      { transform: `translate(${x}px, ${y}px) rotate(0deg) scale(.6)`, opacity: 1 },
      { transform: `translate(${x + dx * 0.8}px, ${y + dy}px) rotate(${rot * 0.5}deg) scale(1)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${x + dx}px, ${y + dy + 180}px) rotate(${rot}deg) scale(1)`, opacity: 0 },
    ], { duration: d, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => c.remove();
  }
}
const crownSvg = `<svg class="ar-crown" viewBox="-28 -24 56 40"><defs><linearGradient id="arcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffe27a"/><stop offset=".7" stop-color="#ffb020"/><stop offset="1" stop-color="#c66a12"/></linearGradient></defs>
  <path d="M-20 10 L-24 -14 L-11 -2 L0 -20 L11 -2 L24 -14 L20 10 Z" fill="url(#arcg)" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="0" cy="2" r="3.5" fill="#ff5a1f" stroke="${INK}" stroke-width="2"/><rect x="-15" y="4" width="30" height="2.5" fill="rgba(255,255,255,.8)"/></svg>`;

const heart = (lost) => `<svg viewBox="-17 -16 34 32"><path d="M0 13 C-14 3 -16 -4 -13 -9 C-10 -14 -3 -13 0 -7 C3 -13 10 -14 13 -9 C16 -4 14 3 0 13 Z"
  fill="${lost ? '#2a1d14' : '#ff5a1f'}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>${lost ? '<path d="M1 -6 L-3 0 L2 3 L-1 10" fill="none" stroke="#6b5a48" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' : '<path d="M-8 -7 C-6 -9 -4 -9 -3 -8" fill="none" stroke="#ffd9a8" stroke-width="2.4" stroke-linecap="round"/>'}</svg>`;

window.vedArFx = { confetti, crownSvg }; // Token.io's phone (tokenio.js) uses the same burst and crown

let A = null; // the running arena on this phone
// the end card closes itself after a while; a new round (Ny runde) cancels that and starts a fresh card
let endT = 0;

// While the arena is open the page cannot zoom: two thumbs (stick + fire) read as a pinch and
// quick taps as a double-tap. The viewport is locked (which also snaps a zoomed page back), and
// touches and Safari's gesture events inside the arena never reach the browser.
const vp = document.querySelector('meta[name=viewport]');
const vp0 = vp?.getAttribute('content') || 'width=device-width, initial-scale=1, viewport-fit=cover';
const stop = (e) => { if (A) e.preventDefault(); };
function noZoom(on) {
  vp?.setAttribute('content', on ? 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover' : vp0);
  const f = on ? 'addEventListener' : 'removeEventListener';
  ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach((t) => document[f](t, stop, { passive: false }));
  document[f]('touchmove', stop, { passive: false });
  document[f]('touchstart', multi, { passive: false });
  document[f]('touchend', tapEnd, { passive: false });
}
const multi = (e) => { if (A && e.touches.length > 1) e.preventDefault(); };
let lastEnd = 0;
const tapEnd = (e) => {
  if (!A || e.target.closest?.('.ar-cheer')) return;
  const t = Date.now();
  if (t - lastEnd < 350) e.preventDefault(); // a quick second tap is not a double-tap zoom
  lastEnd = t;
};
const now = () => Date.now() + (A?.off || 0);

function open(m) {
  if (A) { A.R = m.R || A.R; return; }
  if (!m.out) window.vedWake?.('Arenaen');
  const root = document.createElement('div');
  root.className = 'ar';
  root.innerHTML = `
    <div class="ar-top"><div class="ar-who"><div class="ar-eye">Arenaen</div><div class="ar-name"><i></i><span>Du</span></div></div><div><div class="ar-hearts"></div><div class="ar-alive"></div></div></div>
    <div class="ar-view"><canvas></canvas><div class="ar-flash"></div><div class="ar-msg"></div></div>
    <div class="ar-pad"><div class="ar-stick"><div class="ar-puck"></div></div><button class="ar-fire" type="button"><i></i>Skyt</button></div>`;
  document.body.append(root);
  noZoom(true);
  const a0 = Math.random() * 6.28, d0 = (m.R || 400) * (0.3 + Math.random() * 0.4);
  A = {
    root, R: m.R || 400, phase: m.phase, at: m.at || 0, off: (m.now || Date.now()) - Date.now(),
    x: Math.cos(a0) * d0, y: Math.sin(a0) * d0, a: a0 + Math.PI, vx: 0, vy: 0, hp: 3, cd: 0, firing: false,
    roster: new Map(), myK: -1, others: new Map(), bullets: [], mine: [], fx: [], ringR: m.R || 400, ringT: m.R || 400,
    sendT: 0, last: '', dead: false, recoil: 0, watching: false, joinedT: performance.now(), shake: 0, cdShown: -1, raf: 0,
  };
  A.cv = root.querySelector('canvas'); A.g = A.cv.getContext('2d');
  A.msg = root.querySelector('.ar-msg'); A.flash = root.querySelector('.ar-flash');
  A.fire = root.querySelector('.ar-fire'); A.puck = root.querySelector('.ar-puck');
  hearts();
  stick(root.querySelector('.ar-stick'));
  fireBtn();
  if (m.out) return out(m.out);
  phase(m);
  let t0 = performance.now();
  const loop = (t) => { if (!A) return; const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; frame(dt, t / 1000); A.raf = requestAnimationFrame(loop); };
  A.raf = requestAnimationFrame(loop);
  sendPos(true);
}

function close(fast) {
  clearTimeout(endT); endT = 0;
  if (!A) return;
  window.vedWakeCancel?.();
  noZoom(false);
  const r = A.root; cancelAnimationFrame(A.raf); A = null;
  if (fast) { r.remove(); return; }
  r.classList.add('out'); setTimeout(() => r.remove(), 500);
}

function hearts() {
  const h = A.root.querySelector('.ar-hearts');
  h.innerHTML = [0, 1, 2].map((i) => heart(i >= A.hp)).join('');
  if (A.lostAt !== undefined) h.children[A.lostAt]?.classList.add('lost');
}

function phase(m) {
  A.phase = m.phase; A.R = m.R || A.R;
  if (m.at) A.at = m.at;
  if (m.now) A.off = m.now - Date.now();
  if (A.phase === 'lobby') say('<b>Øv deg på å styre.<br>Runden starter snart.</b>');
  if (A.phase === 'fight') { A.count = -1; A.joinedT = performance.now(); }
}
const say = (html) => { if (A) A.msg.innerHTML = html; };

// ---------- controls ----------
function stick(base) {
  let id = null;
  const move = (e) => {
    const r = base.getBoundingClientRect(), max = r.width * 0.36;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > max) { dx *= max / d; dy *= max / d; }
    A.puck.style.transform = `translate(${dx}px, ${dy}px)`;
    const k = Math.min(1, d / max), dead = k < 0.12;
    A.vx = dead ? 0 : (dx / max); A.vy = dead ? 0 : (dy / max);
    if (!dead) A.a = Math.atan2(dy, dx);
  };
  base.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; base.setPointerCapture(id); A.puck.classList.add('held'); move(e); e.preventDefault(); });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === id && A) move(e); });
  const up = (e) => { if (e.pointerId !== id || !A) return; id = null; A.vx = A.vy = 0; A.puck.classList.remove('held'); A.puck.style.transform = ''; };
  base.addEventListener('pointerup', up); base.addEventListener('pointercancel', up);
}
function fireBtn() {
  const b = A.fire;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); A.firing = true; b.classList.add('down'); });
  const up = () => { if (!A) return; A.firing = false; b.classList.remove('down'); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

const live = () => A.phase === 'fight' && now() >= A.at;
function shoot() {
  A.cd = CD;
  A.recoil = 1;
  A.fire.classList.remove('shot'); void A.fire.offsetWidth; A.fire.classList.add('shot');
  send({ type: 'afire', x: Math.round(A.x), y: Math.round(A.y), a: Math.round(A.a * 100) });
  A.mine.push({ x: A.x + Math.cos(A.a) * (PR + 4), y: A.y + Math.sin(A.a) * (PR + 4), vx: Math.cos(A.a) * BSPD, vy: Math.sin(A.a) * BSPD, life: BLIFE });
  buzz(8);
}
function sendPos(force) {
  const s = `${Math.round(A.x)},${Math.round(A.y)},${Math.round(A.a * 100)}`;
  if (!force && s === A.last && A.sendT > -0.6) return;
  A.last = s; A.sendT = 1 / 15;
  send({ type: 'apos', x: Math.round(A.x), y: Math.round(A.y), a: Math.round(A.a * 100) });
}

// ---------- each frame ----------
function frame(dt, time) {
  // countdown
  if (A.phase === 'fight') {
    const left = Math.ceil((A.at - now()) / 1000);
    if (left !== A.count && left >= 0 && left <= 3) {
      A.count = left;
      say(left > 0 ? `<b class="big">${left}</b>` : '<b class="big go">Kjør!</b>');
      buzz(left === 0 ? 60 : 18);
    }
    // joined after the start: watch the TV
    if (!A.watching && A.myK < 0 && A.roster.size && performance.now() - A.joinedT > 2500) {
      A.watching = true;
      card('<p class="ar-eye">Arenaen</p><h2>Runden er i gang.</h2><p>Du er med i neste. Se på TV-en.</p>');
    }
  }
  if (!A) return;
  // move: the phone owns its position
  if (!A.dead) {
    A.x += A.vx * SPEED * dt; A.y += A.vy * SPEED * dt;
    const r = Math.hypot(A.x, A.y), lim = A.R - PR;
    if (r > lim) { A.x *= lim / r; A.y *= lim / r; }
    A.cd = Math.max(0, A.cd - dt);
    if (A.firing && A.cd <= 0 && live()) shoot();
    A.sendT -= dt;
    if (A.sendT <= 0) sendPos(false);
  }
  const cdk = A.cd > 0 ? Math.round((1 - A.cd / CD) * 20) / 20 : 0;
  if (cdk !== A.cdShown) { A.cdShown = cdk; A.fire.style.setProperty('--cd', cdk); }
  A.fire.disabled = A.dead || !live();
  // the others ease toward the latest state; bullets fly on between states
  const e = 1 - Math.exp(-dt * 14);
  A.others.forEach((o) => { o.dx += (o.x - o.dx) * e; o.dy += (o.y - o.dy) * e; });
  A.ringR += (A.ringT - A.ringR) * e;
  for (const b of A.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
  A.bullets = A.bullets.filter((b) => b.life > 0);
  for (const b of A.mine) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (Math.hypot(b.x, b.y) > A.R) b.life = 0;
    // looks like a hit here: the bullet stops (the talk decides the damage)
    A.others.forEach((o) => { if (b.life > 0 && Math.hypot(o.dx - b.x, o.dy - b.y) < PR + BR) b.life = 0; });
  }
  A.mine = A.mine.filter((b) => b.life > 0);
  for (const f of A.fx) f.t += dt;
  A.fx = A.fx.filter((f) => f.t < f.dur);
  A.shake = Math.max(0, A.shake - dt);
  A.recoil = Math.max(0, A.recoil - dt * 7);
  draw(time);
}

// ---------- drawing: the whole arena, fitted to the screen ----------
// the gloss laid over every ball: a soft highlight up left, a shade underneath (painted once)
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
  glossC = c; return c;
}
function star(g, x, y, r, n, inner) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.2832 - Math.PI / 2, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
}
const easeBack = (t, s = 2.4) => { t = Math.min(1, Math.max(0, t)) - 1; return t * t * ((s + 1) * t + s) + 1; };
// the floor, the grid and the rim are painted once per size; per frame only the moving things are drawn
let floorC = null, floorKey = '';
function floor(cv, R, s, u) {
  const key = `${cv.width}|${cv.height}|${R}`;
  if (key === floorKey) return floorC;
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const g = c.getContext('2d');
  g.setTransform(s, 0, 0, s, cv.width / 2, cv.height / 2);
  let gr = g.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.25);
  gr.addColorStop(0, 'rgba(255,122,47,.32)'); gr.addColorStop(1, 'rgba(255,122,47,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * 1.25, 0, 6.2832); g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, R, 0, 6.2832); g.clip();
  gr = g.createRadialGradient(-R * 0.2, -R * 0.3, 10, 0, 0, R);
  gr.addColorStop(0, '#46301e'); gr.addColorStop(0.5, '#2a1c12'); gr.addColorStop(1, '#130c07');
  g.fillStyle = gr; g.fillRect(-R, -R, R * 2, R * 2);
  g.strokeStyle = 'rgba(255,190,120,.11)'; g.lineWidth = 1.5 * u;
  for (let x = -Math.floor(R / 80) * 80; x < R; x += 80) { g.beginPath(); g.moveTo(x, -R); g.lineTo(x, R); g.stroke(); }
  for (let y = -Math.floor(R / 80) * 80; y < R; y += 80) { g.beginPath(); g.moveTo(-R, y); g.lineTo(R, y); g.stroke(); }
  gr = g.createRadialGradient(0, 0, R * 0.8, 0, 0, R);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = gr; g.fillRect(-R, -R, R * 2, R * 2);
  g.restore();
  g.beginPath(); g.arc(0, 0, R + 3 * u, 0, 6.2832); g.lineWidth = 9 * u; g.strokeStyle = '#1e130b'; g.stroke();
  const lg = g.createLinearGradient(0, -R, 0, R);
  lg.addColorStop(0, '#ffe2b8'); lg.addColorStop(0.35, '#ff8a3d'); lg.addColorStop(0.75, '#ff5a1f'); lg.addColorStop(1, '#a8320a');
  g.lineWidth = 5 * u; g.strokeStyle = lg; g.stroke();
  g.beginPath(); g.arc(0, 0, R + 3.5 * u, Math.PI * 1.12, Math.PI * 1.88); g.lineWidth = 1.8 * u; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke();
  floorC = c; floorKey = key;
  return c;
}
function draw(time) {
  const cv = A.cv, g = A.g, dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const CX = cv.width / 2, CY = cv.height / 2, s = Math.min(CX, CY) / (A.R + 14);
  const u = dpr / s;                          // one screen pixel, in arena units
  const sh = A.shake > 0 ? Math.sin(A.shake * 80) * 7 * dpr * (A.shake / 0.3) : 0;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  g.drawImage(floor(cv, A.R, s, u), sh, 0);
  g.setTransform(s, 0, 0, s, CX + sh, CY);
  // the rim's bulbs: a light chases round while the fight is on
  const chase = A.phase === 'fight' ? time * 6 : time * 1.5;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * 6.2832, on = 0.35 + 0.65 * Math.max(0, Math.cos(i * 0.6 - chase));
    g.globalAlpha = on; g.fillStyle = i % 2 ? '#ffe27a' : '#fff8ec';
    g.beginPath(); g.arc(Math.cos(a) * (A.R + 3 * u), Math.sin(a) * (A.R + 3 * u), 1.8 * u, 0, 6.2832); g.fill();
  }
  g.globalAlpha = 1;
  if (A.ringR < A.R - 1) {
    // outside the ring: the danger zone; the ring itself a neon tube with lights chasing round
    g.beginPath(); g.arc(0, 0, A.R, 0, 6.2832); g.arc(0, 0, A.ringR, 0, 6.2832, true);
    g.fillStyle = `rgba(255,90,31,${0.2 + 0.08 * Math.sin(time * 5)})`; g.fill();
    g.beginPath(); g.arc(0, 0, Math.max(4, A.ringR), 0, 6.2832);
    g.lineWidth = 10 * u; g.strokeStyle = 'rgba(255,90,31,.2)'; g.stroke();
    g.lineWidth = 4.5 * u; g.strokeStyle = '#ff5a1f'; g.stroke();
    g.save(); g.setLineDash([6 * u, 14 * u]); g.lineDashOffset = -time * 40 * u; g.lineCap = 'round';
    g.lineWidth = 2.5 * u; g.strokeStyle = '#fff8ec'; g.stroke(); g.restore();
  }
  // bullets: never smaller than a few pixels; a glowing trail and a glossy ball
  const br = Math.max(BR, 3.4 * u);
  const trail = (b, color) => {
    g.lineCap = 'round'; g.lineWidth = br * 2.6; g.strokeStyle = color + '33';
    g.beginPath(); g.moveTo(b.x - b.vx * 0.08, b.y - b.vy * 0.08); g.lineTo(b.x, b.y); g.stroke();
    g.lineWidth = br; g.strokeStyle = color + '99';
    g.beginPath(); g.moveTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045); g.lineTo(b.x, b.y); g.stroke();
  };
  const myColor = A.roster.get(A.myK)?.color || '#ff7a2f';
  g.globalCompositeOperation = 'lighter';
  A.bullets.forEach((b) => trail(b, A.roster.get(b.o)?.color || '#fff3e3'));
  A.mine.forEach((b) => trail(b, myColor));
  g.globalCompositeOperation = 'source-over';
  const gl = gloss();
  const shotBall = (b, color) => {
    g.beginPath(); g.arc(b.x, b.y, br * 1.15, 0, 6.2832); g.fillStyle = color; g.fill(); g.lineWidth = 1.6 * u; g.strokeStyle = INK; g.stroke();
    g.drawImage(gl, b.x - br * 1.15, b.y - br * 1.15, br * 2.3, br * 2.3);
  };
  A.bullets.forEach((b) => shotBall(b, A.roster.get(b.o)?.color || '#fff3e3'));
  A.mine.forEach((b) => shotBall(b, myColor));
  // players: at least 9 px, so a crowded arena still reads
  const pr = Math.max(PR, 9 * u);
  const named = A.others.size <= 14;
  const dot = (x, y, a, hp, color, name, me) => {
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + u, y + pr * 0.75, pr * 0.95, pr * 0.4, 0, 0, 6.2832); g.fill();
    if (me) {
      // you: a soft halo that breathes, so you find yourself at a glance
      const ph = (time * 1.2) % 1;
      g.beginPath(); g.arc(x, y, pr + (4 + ph * 16) * u, 0, 6.2832); g.lineWidth = 3 * u; g.strokeStyle = `rgba(255,226,122,${0.8 * (1 - ph)})`; g.stroke();
    }
    g.beginPath();
    g.moveTo(x + Math.cos(a) * pr * 1.65, y + Math.sin(a) * pr * 1.65);
    g.lineTo(x + Math.cos(a + 0.46) * pr * 1.05, y + Math.sin(a + 0.46) * pr * 1.05);
    g.lineTo(x + Math.cos(a - 0.46) * pr * 1.05, y + Math.sin(a - 0.46) * pr * 1.05);
    g.closePath(); g.fillStyle = '#fff3e3'; g.fill(); g.lineWidth = 2 * u; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.arc(x, y, pr, 0, 6.2832); g.fillStyle = '#2a1d14'; g.fill();
    g.save(); g.beginPath(); g.arc(x, y, pr, 0, 6.2832); g.clip();
    g.fillStyle = color; g.fillRect(x - pr, y + pr - (2 * pr * hp) / 3, pr * 2, (2 * pr * hp) / 3);
    g.drawImage(gl, x - pr, y - pr, pr * 2, pr * 2); g.restore();
    g.beginPath(); g.arc(x, y, pr, 0, 6.2832); g.lineWidth = 2.5 * u; g.strokeStyle = INK; g.stroke();
    if (!me && !named) return;
    g.font = `${me ? 800 : 700} ${(me ? 14 : 11) * u}px ${me ? '"Bricolage Grotesque", sans-serif' : '"Space Mono", monospace'}`; g.textAlign = 'center';
    const ny = y - pr - (me ? 14 : 9) * u;
    g.lineWidth = 4 * u; g.lineJoin = 'round'; g.strokeStyle = 'rgba(22,16,11,.92)'; g.strokeText(name, x, ny);
    g.fillStyle = me ? '#ffe27a' : '#fff3e3'; g.fillText(name, x, ny);
  };
  A.others.forEach((o, k) => { const r = A.roster.get(k); if (r) dot(o.dx, o.dy, o.a, o.hp, r.color, r.name, false); });
  if (!A.dead && !A.watching) dot(A.x - Math.cos(A.a) * A.recoil * 5 * u, A.y - Math.sin(A.a) * A.recoil * 5 * u, A.a, A.hp, myColor, 'Du', true);
  // hits, falls, your own hits
  for (const f of A.fx) {
    const q = f.t / f.dur;
    if (f.kind === 'hit') {
      if (q < 0.35) { g.globalAlpha = 1 - q / 0.35; g.fillStyle = '#fffaf0'; star(g, f.x, f.y, pr + (6 + q * 50) * u, 8, 0.42); g.fill(); }
      g.globalAlpha = 1 - q;
      g.beginPath(); g.arc(f.x, f.y, pr + (3 + (1 - (1 - q) ** 3) * 30) * u, 0, 6.2832); g.lineWidth = (5 * (1 - q) + 1.5) * u; g.strokeStyle = f.color; g.stroke();
      g.lineCap = 'round'; g.strokeStyle = '#ffe27a'; g.lineWidth = 2.5 * u;
      for (let i = 0; i < 8; i++) {
        const a0 = i * 0.785 + f.seed, d0 = pr + q * 34 * u, d1 = d0 + 10 * u * (1 - q);
        g.beginPath(); g.moveTo(f.x + Math.cos(a0) * d0, f.y + Math.sin(a0) * d0); g.lineTo(f.x + Math.cos(a0) * d1, f.y + Math.sin(a0) * d1); g.stroke();
      }
    }
    if (f.kind === 'die') {
      g.globalAlpha = 1 - q;
      if (q < 0.25) { g.fillStyle = '#fffbe0'; star(g, f.x, f.y, pr + q * 200 * u, 10, 0.4); g.fill(); }
      for (let i = 0; i < 6; i++) {
        const a0 = i / 6 * 6.28, d = q * pr * 3.5;
        g.save(); g.translate(f.x + Math.cos(a0 + 0.52) * d, f.y + Math.sin(a0 + 0.52) * d); g.rotate(q * (i % 2 ? 3 : -3));
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, pr, a0, a0 + 1.047); g.closePath(); g.fillStyle = f.color; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = INK; g.stroke(); g.restore();
      }
      for (let i = 0; i < 14; i++) {
        const a0 = i * 0.449 + f.seed, d = q * (40 + (i % 4) * 14) * u * 3;
        g.save(); g.translate(f.x + Math.cos(a0) * d, f.y + Math.sin(a0) * d + q * q * 60 * u); g.rotate(q * 8 + i);
        g.fillStyle = CONF[i % CONF.length]; g.fillRect(-5 * u, -3 * u, 10 * u, 6 * u); g.restore();
      }
    }
    if (f.kind === 'word') {
      // TREFF! / UTE! over someone you hit
      const e = easeBack(f.t / 0.3, 3);
      g.globalAlpha = q > 0.65 ? (1 - q) / 0.35 : 1;
      g.save(); g.translate(f.x, f.y - pr - (22 + q * 26) * u); g.rotate(-0.06); g.scale(e, e);
      const fs = (f.big ? 24 : 17) * u;
      g.font = `800 ${fs}px "Bricolage Grotesque", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = fs * 0.32; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText(f.text, 0, 0);
      g.fillStyle = f.big ? '#ff5a1f' : '#ffe27a'; g.fillText(f.text, 0, 0);
      g.restore(); g.textBaseline = 'alphabetic';
    }
    g.globalAlpha = 1;
  }
}

// ---------- from the talk ----------
function roster(m) {
  if (!A) return;
  A.roster = new Map(m.list.map(([k, id, name, color]) => [k, { id, name, color }]));
  A.roster.forEach((r, k) => { if (r.id === meId) A.myK = k; });
  const me = A.roster.get(A.myK);
  if (me) {
    const n = A.root.querySelector('.ar-name');
    n.querySelector('span').textContent = me.name;
    n.querySelector('i').style.background = me.color;
    A.root.style.setProperty('--pc', me.color);
  }
}
function state(m) {
  if (!A) return;
  A.ringT = m.r; A.R = m.R || A.R;
  if (A.ringR > A.R) A.ringR = A.R;
  const seen = new Set();
  for (let i = 0; i < m.p.length; i += 5) {
    const [k, x, y, a, hp] = m.p.slice(i, i + 5);
    if (k === A.myK) {
      if (hp < A.hp && !A.dead) hit(A.hp - 1);
      A.hp = hp; continue;
    }
    seen.add(k);
    const o = A.others.get(k);
    if (o) { o.x = x; o.y = y; o.a = a / 100; o.hp = hp; } else A.others.set(k, { x, y, dx: x, dy: y, a: a / 100, hp });
  }
  // the others who fell since the last state break apart here too
  const fell = new Map();
  A.others.forEach((o, k) => { if (!seen.has(k)) { fell.set(k, o); A.fx.push({ kind: 'die', x: o.dx, y: o.dy, color: A.roster.get(k)?.color || '#fff3e3', t: 0, dur: 1, seed: Math.random() * 6 }); A.others.delete(k); } });
  // how many are left: the number pops when it drops
  if (m.total && A.phase === 'fight') {
    const al = A.root.querySelector('.ar-alive');
    if (A.aliveN !== m.alive) {
      const drop = A.aliveN != null && m.alive < A.aliveN;
      A.aliveN = m.alive; al.innerHTML = `IGJEN <b>${m.alive}</b>/${m.total}`;
      if (drop) al.querySelector('b').classList.add('tick');
    }
  }
  A.bullets = [];
  for (let i = 0; i < m.b.length; i += 4) {
    const [o, x, y, a] = m.b.slice(i, i + 4);
    if (o === A.myK) continue;               // mine fly here already
    A.bullets.push({ o, x, y, vx: Math.cos(a / 100) * BSPD, vy: Math.sin(a / 100) * BSPD, life: 0.2 });
  }
  for (let i = 0; i < (m.h || []).length; i += 2) {
    const [v, by] = m.h.slice(i, i + 2);
    const o = A.others.get(v) || fell.get(v);
    if (o) A.fx.push({ kind: 'hit', x: o.dx, y: o.dy, color: A.roster.get(by)?.color || '#ff5a1f', t: 0, dur: 0.5, seed: Math.random() });
    // you hit someone: a word over them and a tap in the hand
    if (o && by === A.myK && by >= 0) {
      const ko = fell.has(v);
      A.fx.push({ kind: 'word', x: o.dx, y: o.dy, text: ko ? 'UTE!' : 'TREFF!', big: ko, t: 0, dur: ko ? 1.3 : 0.8 });
      buzz(ko ? [30, 40, 90] : 14);
    }
  }
}
function hit(left) {
  A.lostAt = left; hearts();
  A.shake = 0.3;
  A.fx.push({ kind: 'hit', x: A.x, y: A.y, color: '#ff5a1f', t: 0, dur: 0.5, seed: Math.random() });
  A.flash.classList.remove('on'); void A.flash.offsetWidth; A.flash.classList.add('on');
  buzz([40, 30, 80]);
}
function out(m) {
  if (!A || A.dead) return;
  A.dead = true; A.hp = 0; hearts();
  A.fx.push({ kind: 'die', x: A.x, y: A.y, color: A.roster.get(A.myK)?.color || '#ff7a2f', t: 0, dur: 1.1, seed: Math.random() * 6 });
  buzz([120, 60, 200]);
  setTimeout(() => {
    if (!A || A.ended) return;
    card(`<p class="ar-eye">Arenaen</p><h2 class="ko">Ute</h2><div class="ar-place">${m.rank}<small>av ${m.total}</small></div>
      <p>${m.by === 'Ringen' ? 'Ringen tok deg.' : `Tatt av ${esc(m.by)}.`}</p>
      <button class="ar-cheer" type="button">Hei-heia</button><p>Se på TV-en. Heiingen lander der.</p>`);
    const ch = A?.root.querySelector('.ar-cheer');
    ch?.addEventListener('click', () => { send({ type: 'acheer' }); buzz(10); confetti(ch, 10, 0.7); });
  }, 1100);
}
function card(html) {
  if (!A) return;
  A.root.querySelector('.ar-card')?.remove();
  const c = document.createElement('div');
  c.className = 'ar-card'; c.innerHTML = html;
  A.root.append(c);
  return c;
}
function end(m) {
  if (!A) return;
  if (!m.name) return close();              // the talk moved on mid-round
  A.ended = true;
  const me = m.winner && m.winner === meId;
  const c = card(me ? `${crownSvg}<p class="ar-eye">Arenaen</p><h2>Du vant.</h2><p>Se opp på skjermen.</p>`
    : `<p class="ar-eye">Arenaen</p><h2>${esc(m.name)} vant.</h2><p>Se opp på skjermen.</p>`);
  if (me) {
    c.classList.add('ar-win'); buzz([80, 60, 80, 60, 300]);
    const h = c.querySelector('h2');
    [450, 950, 1550].forEach((d) => setTimeout(() => { if (h.isConnected) confetti(h, 24, 1.3); }, d));
  }
  endT = setTimeout(() => close(), 7000);
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- messages ----------
const handle = (m) => {
  if (!m?.type) return;
  // a new lobby after a round (or after this phone was out): start clean, not on the old card
  if (m.type === 'arena' && A && m.phase === 'lobby' && (A.ended || A.dead || A.phase !== 'lobby')) close(true);
  if (m.type === 'arena') { if (!A) open(m); else phase(m); if (m.out) out(m.out); }
  if (m.type === 'arena-roster') roster(m);
  if (m.type === 'arena-state') state(m);
  if (m.type === 'arena-out') out(m);
  if (m.type === 'arena-end') end(m);
  if (m.type === 'room-reset' || m.type === 'reset') close(true);
};
const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  handle(m);
  if (m.type === 'state' && m.game?.type === 'arena') handle(m.game);
};
if (window.vedGameNow?.type === 'arena') handle(window.vedGameNow);   // the game was running before this script loaded
