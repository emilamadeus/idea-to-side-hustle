// The break on the phone: a calm screen with a steaming cup and the countdown the presenter set
// (and may drag while it runs). It sits over the dim talk page and any open card, but under the
// arena (z 35), which the presenter can open during the break.
//   relay → { type: 'pause', on, left }   left: ms until the talk starts again
//   15 s after the countdown reaches zero the screen goes away by itself (the relay also ends the
//   break when the talk moves to another slide).
// The look matches the TV: a lit cup on a saucer, the clock in gold lettering, each digit that
// changes pops in. The last minute warms to orange and sends a ring out every second; the last ten
// seconds go pink, pop harder, jolt, and tap the phone at 3, 2, 1.
// Messages come through window.vedHook; a state that arrived before this script loaded is in
// window.vedPauseNow.
const css = document.createElement('style');
css.textContent = `
  .pz { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; text-align: center; padding: 30px; overflow: hidden;
    background: radial-gradient(70% 50% at 50% 40%, rgba(255,140,50,.18), transparent 70%), radial-gradient(60% 30% at 15% 6%, rgba(255,210,63,.08), transparent 70%), #120b07; color: #fff3e3;
    font-family: 'Bricolage Grotesque', system-ui, sans-serif; animation: pz-in .6s cubic-bezier(.2,.8,.2,1) both; }
  .pz.out { transition: opacity .5s; opacity: 0; }
  @keyframes pz-in { from { opacity: 0; } }
  .pz::before { content: ''; position: absolute; left: 50%; top: 40%; width: 180vmax; aspect-ratio: 1; translate: -50% -50%; pointer-events: none;
    background: repeating-conic-gradient(from 0deg, rgba(255,226,170,.05) 0deg 7deg, transparent 7deg 30deg);
    -webkit-mask: radial-gradient(closest-side, #000 8%, transparent 70%); mask: radial-gradient(closest-side, #000 8%, transparent 70%); animation: pz-turn 160s linear infinite; }
  @keyframes pz-turn { to { transform: rotate(360deg); } }
  .pz::after { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 1s;
    background: radial-gradient(60% 40% at 50% 46%, rgba(255,90,31,.24), transparent 72%); }
  .pz.hot::after { opacity: 1; animation: pz-heat 1s ease-in-out infinite; }
  .pz.final::after { background: radial-gradient(60% 40% at 50% 46%, rgba(255,111,156,.28), transparent 72%); }
  @keyframes pz-heat { 50% { opacity: .5; } }
  .pz > div { position: relative; z-index: 1; display: grid; justify-items: center; gap: 14px; }
  .pz .pz-cupw { display: block; animation: pz-drop .7s .05s cubic-bezier(.3,1.6,.5,1) both; }
  @keyframes pz-drop { from { opacity: 0; transform: translateY(-24px) scale(.85); } }
  .pz svg { display: block; width: 124px; height: 124px; overflow: visible; filter: drop-shadow(0 10px 14px rgba(0,0,0,.55)); }
  .pz .steam { fill: none; stroke: #e7d2b8; stroke-width: 4; stroke-linecap: round; opacity: 0; animation: pz-steam 3s ease-in-out infinite; }
  .pz .steam:nth-of-type(2) { animation-delay: 1s; } .pz .steam:nth-of-type(3) { animation-delay: 2s; }
  @keyframes pz-steam { 0% { opacity: 0; transform: translateY(8px); } 40% { opacity: .75; } 100% { opacity: 0; transform: translateY(-16px); } }
  .pz small { font: 700 12px 'Space Mono', monospace; letter-spacing: .3em; color: #ff7a2f; padding: 6px 12px; border-radius: 99px;
    background: linear-gradient(180deg, #3a2a1d, #1d1510); box-shadow: inset 0 1px 0 rgba(255,255,255,.14), 0 0 0 1.5px rgba(255,122,47,.5), 0 3px 0 #0a0604; }
  /* the clock: gold lettering; a digit that changes drops in */
  .pz .pz-clock { position: relative; display: grid; place-items: center; animation: pz-drop .7s .15s cubic-bezier(.3,1.6,.5,1) both; }
  .pz b { display: block; font: 800 clamp(76px, 27vw, 126px)/1.02 'Bricolage Grotesque', sans-serif; letter-spacing: -.05em; font-variant-numeric: tabular-nums; white-space: nowrap;
    filter: drop-shadow(0 3px 0 #8a3c06) drop-shadow(0 6px 0 #2a1408) drop-shadow(0 0 22px rgba(255,170,60,.35)); }
  .pz b span { display: inline-block; padding: 0 .015em; color: transparent; -webkit-background-clip: text; background-clip: text;
    background-image: linear-gradient(180deg, #fffbe0 0%, #ffe27a 30%, #ffb020 62%, #c66a12 100%); }
  .pz b span.c { transform: translateY(-.04em); }
  .pz b span.tk { animation: pz-tick .5s cubic-bezier(.3,1.7,.5,1); }
  @keyframes pz-tick { 0% { transform: translateY(-.1em) scaleY(.86); opacity: .2; } 45% { transform: translateY(.02em) scaleY(1.05); opacity: 1; } }
  .pz.hot b span { background-image: linear-gradient(180deg, #fff1e0 0%, #ffb27a 30%, #ff5a1f 62%, #b8320a 100%); }
  .pz.hot b { filter: drop-shadow(0 3px 0 #7a1e04) drop-shadow(0 6px 0 #2a1408) drop-shadow(0 0 26px rgba(255,90,31,.5)); }
  .pz.final b span { background-image: linear-gradient(180deg, #fff0f5 0%, #ffb0c8 30%, #ff6f9c 62%, #b8325a 100%); }
  .pz.final b span.tk { animation: pz-tick-big .55s cubic-bezier(.3,1.9,.5,1); }
  @keyframes pz-tick-big { 0% { transform: translateY(-.2em) scaleY(.75); opacity: 0; } 40% { transform: translateY(.03em) scaleY(1.1); opacity: 1; } }
  .pz .pz-jolt { display: block; }
  .pz.final .pz-jolt.go { animation: pz-jolt .3s ease-out; }
  @keyframes pz-jolt { 20% { transform: translateX(-6px) rotate(-1deg); } 45% { transform: translateX(5px) rotate(.8deg); } 70% { transform: translateX(-2px); } }
  .pz .pz-wave { position: absolute; left: 50%; top: 50%; width: 92%; height: 84%; translate: -50% -50%; border-radius: 50%; border: 3px solid #ff7a2f; opacity: 0; pointer-events: none; }
  .pz.final .pz-wave { border-color: #ff6f9c; border-width: 4px; }
  .pz .pz-wave.go { animation: pz-wave .9s ease-out; }
  @keyframes pz-wave { 0% { opacity: .7; transform: scale(.85); } 100% { opacity: 0; transform: scale(1.45); } }
  .pz p { margin: 0; color: #c9ad92; font-size: 17px; animation: pz-drop .6s .3s cubic-bezier(.3,1.6,.5,1) both; }
  .pz.zero b { animation: pz-pulse 1.4s ease-in-out infinite; }
  .pz.zero b span { background-image: linear-gradient(180deg, #fffbe0 0%, #ffe27a 30%, #ffd23f 62%, #c66a12 100%); }
  .pz.zero p { color: #fff3e3; }
  @keyframes pz-pulse { 50% { opacity: .6; transform: scale(.97); } }
  @media (prefers-reduced-motion: reduce) { .pz, .pz *, .pz::before, .pz::after { animation: none !important; } }
`;
document.head.append(css);

let el = null, until = 0, timer = null, shown = '';
const two = (n) => String(n).padStart(2, '0');
const restart = (n, cls) => { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
// only the digits that changed are replaced, and each of those pops in
function digits(str, left) {
  if (str === shown) return;
  const box = el.querySelector('b'), prev = shown;
  if (box.children.length !== str.length) {
    box.innerHTML = [...str].map((c) => `<span${c === ':' ? ' class="c"' : ''}>${c}</span>`).join('');
    if (prev) [...box.children].forEach((n) => restart(n, 'tk'));
  } else {
    [...str].forEach((c, i) => { const n = box.children[i]; if (n.textContent !== c) { n.textContent = c; restart(n, 'tk'); } });
  }
  shown = str;
  // the last minute: a ring every second; the last ten jolt; 3, 2, 1 tap the phone
  if (prev && left > 0 && left <= 60000) {
    restart(el.querySelector('.pz-wave'), 'go');
    if (left <= 10000) restart(el.querySelector('.pz-jolt'), 'go');
    if (left <= 3000) buzz(14);
  }
}
function render() {
  if (!el) return;
  const left = Math.max(0, until - Date.now());
  const s = Math.ceil(left / 1000);
  digits(`${Math.floor(s / 60)}:${two(s % 60)}`, left);
  el.classList.toggle('zero', left <= 0);
  el.classList.toggle('hot', left > 0 && left <= 60000);
  el.classList.toggle('final', left > 0 && left <= 10000);
  const at = new Date(until);
  const line = left > 0 ? `Vi starter igjen kl. ${two(at.getHours())}:${two(at.getMinutes())}` : 'Vi starter nå. Finn plassen din.';
  const p = el.querySelector('p');
  if (p.textContent !== line) p.textContent = line;
  // the time ran out: after a short while the phone goes back to the talk by itself
  if (left <= 0 && Date.now() - until > 15000) hide();
}
function show(left) {
  until = Date.now() + Math.max(0, Number(left) || 0);
  if (!el) {
    el = document.createElement('div');
    el.className = 'pz';
    shown = '';
    el.innerHTML = `<div>
      <span class="pz-cupw"><svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="pzp-cup" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c2410c"/><stop offset=".3" stop-color="#ff9a4d"/><stop offset=".55" stop-color="#ff7a2f"/><stop offset="1" stop-color="#9a3208"/></linearGradient>
          <linearGradient id="pzp-sau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3e3"/><stop offset="1" stop-color="#c9ad92"/></linearGradient>
          <radialGradient id="pzp-cof" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#6b3a1a"/><stop offset="1" stop-color="#2a1408"/></radialGradient>
        </defs>
        <path class="steam" d="M46 34 q-8 -10 0 -20 q8 -10 0 -20"/><path class="steam" d="M60 34 q-8 -10 0 -20 q8 -10 0 -20"/><path class="steam" d="M74 34 q-8 -10 0 -20 q8 -10 0 -20"/>
        <ellipse cx="60" cy="108" rx="48" ry="9" fill="#7a5a3a"/>
        <ellipse cx="60" cy="104" rx="48" ry="9" fill="url(#pzp-sau)" stroke="#1a120c" stroke-width="3"/>
        <path d="M94 54 h6 a12 12 0 0 1 0 24 h-8" fill="none" stroke="#1a120c" stroke-width="11" stroke-linecap="round"/>
        <path d="M94 54 h6 a12 12 0 0 1 0 24 h-8" fill="none" stroke="#e8661f" stroke-width="6" stroke-linecap="round"/>
        <path d="M26 44 h68 v28 a30 30 0 0 1 -30 30 h-8 a30 30 0 0 1 -30 -30 z" fill="url(#pzp-cup)" stroke="#1a120c" stroke-width="4" stroke-linejoin="round"/>
        <ellipse cx="60" cy="44" rx="34" ry="5" fill="url(#pzp-cof)" stroke="#1a120c" stroke-width="3"/>
        <path d="M36 52 v18 a22 22 0 0 0 8 16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".38"/>
      </svg></span>
      <small>PAUSE</small><span class="pz-clock"><i class="pz-wave"></i><span class="pz-jolt"><b></b></span></span><p></p></div>`;
    document.body.append(el);
    timer = setInterval(render, 100);
  }
  render();
}
function hide() {
  if (!el) return;
  const e = el; el = null; clearInterval(timer);
  e.classList.add('out'); setTimeout(() => e.remove(), 500);
}
const handle = (p) => { if (p?.on) show(p.left); else hide(); };

const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  if (m.type === 'pause') handle(m);
  if (m.type === 'state') handle(m.pause);
};
if (window.vedPauseNow) handle(window.vedPauseNow);
