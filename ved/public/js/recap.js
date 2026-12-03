// The handoff at the end of the talk (51 closing): the truck delivers a parcel to every phone
// (js/deliver.js, parcel mode), LEVERT, and it opens into Grepene (/grepene/): the talk's tips as
// cards to keep, with "Din kveld" (this phone's evening, from the relay) on top.
// The evening is kept on the phone ('ved-kveld'), so /grepene/ shows it later too. Closing the
// parcel leaves a small Grepene button on the page. A phone that reloads after it opened gets the
// button, not the delivery again.
//   relay → { type: 'recap', facts } · state.recap (a phone that reloads)
const KEY = 'ved-kveld', OPENED = 'ved-grepene-opened';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };

const css = document.createElement('style');
css.textContent = `
  .gp { position: fixed; inset: 0; z-index: 36; background: #16100b; animation: gp-in .5s cubic-bezier(.2,.8,.2,1) both; touch-action: none; overscroll-behavior: none; }
  @keyframes gp-in { from { opacity: 0; transform: translateY(18px); } }
  .gp iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
  .gp-x { position: absolute; top: calc(12px + env(safe-area-inset-top)); right: 12px; z-index: 2; min-width: 44px; min-height: 44px; padding: 0 16px; border-radius: 99px;
    border: 2px solid rgba(255,190,120,.55); background: rgba(20,12,8,.88); color: #fff3e3; font: 700 12px 'Space Mono', monospace; letter-spacing: .16em; text-transform: uppercase; }
  html.gp-on, html.gp-on body { overflow: hidden; }
  .gp-pill { position: fixed; top: calc(12px + env(safe-area-inset-top)); right: 12px; z-index: 12; display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px 0 12px;
    border-radius: 99px; border: 2px solid #ff5a1f; background: #1a120c; color: #fff3e3; font: 700 12px 'Space Mono', monospace; letter-spacing: .16em; text-transform: uppercase;
    animation: gp-pop .5s cubic-bezier(.2,1.4,.4,1) both; }
  .gp-pill i { width: 18px; height: 14px; border-radius: 3px; background: #c89a5b; box-shadow: inset 0 0 0 2px #1a120c, inset 0 5px 0 -3px #1a120c; }
  @keyframes gp-pop { from { transform: scale(.6); opacity: 0; } }
`;
document.head.append(css);

let box = null, pill = null, delivering = false;

function open() {
  pill?.remove(); pill = null;
  if (box) return;
  ls.set(OPENED, '1');
  box = document.createElement('div');
  box.className = 'gp';
  box.innerHTML = '<iframe title="Grepene" src="/grepene/"></iframe><button class="gp-x" type="button">Lukk</button>';
  box.querySelector('.gp-x').addEventListener('click', close);
  document.documentElement.classList.add('gp-on');
  document.body.append(box);
}
function close() {
  box?.remove(); box = null;
  document.documentElement.classList.remove('gp-on');
  showPill();
}
function showPill() {
  if (pill || box) return;
  pill = document.createElement('button');
  pill.className = 'gp-pill';
  pill.type = 'button';
  pill.innerHTML = '<i></i>Grepene';
  pill.addEventListener('click', open);
  document.body.append(pill);
}

// the parcel: the truck brings it, then it opens
function deliver(f) {
  if (f) ls.set(KEY, JSON.stringify(f));
  if (box || delivering) return;
  if (ls.get(OPENED) === '1') { showPill(); return; }
  if (document.visibilityState !== 'visible') {
    // in a pocket: it is delivered when the page comes to the front
    const later = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', later); deliver(); };
    document.addEventListener('visibilitychange', later);
    return;
  }
  delivering = true;
  const done = () => { delivering = false; open(); };
  const navn = f?.name || JSON.parse(ls.get(KEY) || '{}').name || '';
  // js/deliver.js may load after this script: wait a moment for it
  let tries = 0;
  const go = () => { if (window.vedDeliver) window.vedDeliver({ parcel: true, navn, onDone: done }); else if (++tries < 20) setTimeout(go, 100); else done(); };
  go();
}

const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  if (m.type === 'recap') deliver(m.facts);
  if (m.type === 'state' && m.recap) deliver(m.recap);
  if (m.type === 'room-reset') { ls.del(KEY); ls.del(OPENED); box?.remove(); box = null; pill?.remove(); pill = null; document.documentElement.classList.remove('gp-on'); }
};
if (window.vedRecapNow) deliver(window.vedRecapNow);
