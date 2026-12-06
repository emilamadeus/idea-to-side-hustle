// The presenter's spotlight (the console's "Salen" panel): this phone lights up with "Du har ordet"
// for a few seconds, buzzes, and goes back by itself (or on a tap). The TV shows the name at the same time.
//   relay → { type: 'spotlight' }
const css = document.createElement('style');
css.textContent = `
  .sp { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; text-align: center; padding: 30px; color: #1a120c;
    background: radial-gradient(70% 55% at 50% 45%, #ffe58a, #ffd23f 55%, #ff9a3d); font-family: 'Bricolage Grotesque', system-ui, sans-serif;
    animation: sp-in .5s cubic-bezier(.2,.8,.2,1) both; overflow: hidden; }
  /* rays turning slowly behind the words, a spotlight's beam */
  .sp::before { content: ''; position: absolute; left: 50%; top: 45%; width: 180vmax; height: 180vmax; margin: -90vmax 0 0 -90vmax; pointer-events: none;
    background: repeating-conic-gradient(rgba(255,255,255,.32) 0 6deg, transparent 6deg 20deg);
    -webkit-mask-image: radial-gradient(closest-side, #000 5%, transparent 70%); mask-image: radial-gradient(closest-side, #000 5%, transparent 70%);
    animation: sp-rays 22s linear infinite; }
  @keyframes sp-rays { to { transform: rotate(360deg); } }
  .sp > div { position: relative; }
  .sp.out { transition: opacity .5s; opacity: 0; }
  @keyframes sp-in { from { opacity: 0; transform: scale(1.06); } }
  .sp small { display: block; font: 700 12px 'Space Mono', monospace; letter-spacing: .3em; text-transform: uppercase; margin-bottom: 14px; }
  .sp b { display: block; font-weight: 800; font-size: clamp(52px, 17vw, 84px); line-height: .94; letter-spacing: -.05em; padding-bottom: .06em;
    text-shadow: 0 -1px 0 rgba(255,255,240,.6), 0 2px 0 #b8400a, 0 4px 0 #8a2a06, 0 5px 0 #4a1503, 0 14px 24px rgba(120,40,0,.45);
    animation: sp-slam .7s .12s cubic-bezier(.5,0,.2,1.4) both; }
  @keyframes sp-slam { 0% { transform: scale(1.8); opacity: 0; } 55% { transform: scale(.95); opacity: 1; } 100% { transform: none; } }
  .sp i { display: block; width: 18px; height: 18px; margin: 26px auto 0; border-radius: 50%; background: radial-gradient(circle at 36% 30%, #6a5040, #1a120c 60%); animation: sp-pulse 1.1s ease-in-out infinite; }
  @keyframes sp-pulse { 50% { transform: scale(1.6); opacity: .4; } }
`;
document.head.append(css);

let el = null, t = 0;
function show() {
  el?.remove(); clearTimeout(t);
  el = document.createElement('div');
  el.className = 'sp';
  el.innerHTML = '<div><small>Se opp</small><b>Du har<br>ordet.</b><i></i></div>';
  el.addEventListener('click', hide);
  document.body.append(el);
  const me = el;
  setTimeout(() => { if (el === me) window.vedBurst?.(me.querySelector('b'), { n: 32, coins: 8, spread: 1.4, party: true, colors: ['#ff5a1f', '#1a120c', '#fff3e3', '#ff6f9c', '#ffb25e'] }); }, 520);
  try { navigator.vibrate?.([60, 60, 60, 60, 200]); } catch {}
  t = setTimeout(hide, 7000);
}
function hide() {
  if (!el) return;
  const e = el; el = null; clearTimeout(t);
  e.classList.add('out'); setTimeout(() => e.remove(), 500);
}
const prev = window.vedHook;
window.vedHook = (m) => { prev?.(m); if (m.type === 'spotlight') show(); };
