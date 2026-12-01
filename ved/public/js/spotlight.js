// The presenter's spotlight (the console's "Salen" panel): this phone lights up with "Du har ordet"
// for a few seconds, buzzes, and goes back by itself (or on a tap). The TV shows the name at the same time.
//   relay → { type: 'spotlight' }
const css = document.createElement('style');
css.textContent = `
  .sp { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; text-align: center; padding: 30px; color: #1a120c;
    background: radial-gradient(70% 55% at 50% 45%, #ffe58a, #ffd23f 55%, #ff9a3d); font-family: 'Bricolage Grotesque', system-ui, sans-serif;
    animation: sp-in .5s cubic-bezier(.2,.8,.2,1) both; }
  .sp.out { transition: opacity .5s; opacity: 0; }
  @keyframes sp-in { from { opacity: 0; transform: scale(1.06); } }
  .sp small { display: block; font: 700 12px 'Space Mono', monospace; letter-spacing: .3em; text-transform: uppercase; margin-bottom: 14px; }
  .sp b { display: block; font-weight: 800; font-size: clamp(52px, 17vw, 84px); line-height: .92; letter-spacing: -.05em; }
  .sp i { display: block; width: 18px; height: 18px; margin: 26px auto 0; border-radius: 50%; background: #1a120c; animation: sp-pulse 1.1s ease-in-out infinite; }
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
