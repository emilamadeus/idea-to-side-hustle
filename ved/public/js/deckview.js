// The talk itself on the phone (html-deck's finale): as the TV pulls back to the whole talk, every
// phone opens the same view, live (/deck/?view=phone, the talk built without its relay key). It is
// theirs while the TV stays on that step: pan, pinch, fly into any slide, with everyone who joined
// drifting by name. When the talk moves on (deck-close) it is gone from every phone. The room is
// passed in here, since the copy has no line to the relay.
//   relay → deck-open · deck-close · state.deckOpen (a phone that joins or reloads later gets it too)
// "Lukk" closes it; a small "Foredraget" pill brings it back. The files are fetched ahead while the
// finale lights the room (light), so the copy opens at once.
const css = document.createElement('style');
css.textContent = `
  .dv { position: fixed; inset: 0; z-index: 30; background: #16100b; animation: dv-in .6s ease-out both; touch-action: none; overscroll-behavior: none; }
  html.dv-on, html.dv-on body { overflow: hidden; overscroll-behavior: none; }
  @keyframes dv-in { from { opacity: 0; } }
  .dv iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; touch-action: none; }
  .dv-x { position: absolute; top: calc(12px + env(safe-area-inset-top)); right: 12px; z-index: 2; min-width: 44px; min-height: 44px; padding: 0 16px;
    border-radius: 99px; border: 2px solid rgba(255,190,120,.55); background: rgba(20,12,8,.88); color: #fff3e3;
    font: 700 12px 'Space Mono', monospace; letter-spacing: .16em; text-transform: uppercase; }
  .dv-pill { position: fixed; top: calc(12px + env(safe-area-inset-top)); right: 12px; z-index: 12; min-height: 44px; padding: 0 16px;
    border-radius: 99px; border: 2px solid #ff5a1f; background: #1a120c; color: #fff3e3;
    font: 700 12px 'Space Mono', monospace; letter-spacing: .16em; text-transform: uppercase; }
  /* glossy pills on a base, glass close buttons (the kit is in index.html) */
  .dv-x { border: 0; background: linear-gradient(180deg, rgba(255,220,180,.16), rgba(20,12,8,.9) 60%);
    box-shadow: inset 0 1.5px 0 rgba(255,236,214,.35), 0 0 0 1.5px rgba(255,190,120,.45), 0 4px 0 #070302, 0 12px 24px -8px #000; transition: transform .12s var(--spring, ease), box-shadow .12s; }
  .dv-x:active { transform: translateY(3px); box-shadow: inset 0 1.5px 0 rgba(255,236,214,.35), 0 0 0 1.5px rgba(255,190,120,.45), 0 1px 0 #070302; }
  /* below the page's top row (the lobby's live pill), not on it */
  .dv-pill { top: calc(56px + env(safe-area-inset-top)); border: 0; color: #1a0d07; background: linear-gradient(180deg, #ffc27a, #ff6a24 50%, #e2470f); text-shadow: 0 1px 0 rgba(255,255,255,.35);
    box-shadow: inset 0 2px 0 rgba(255,255,255,.5), inset 0 -2px 0 rgba(0,0,0,.2), 0 5px 0 #8a2a06, 0 7px 0 rgba(0,0,0,.35), 0 12px 24px -6px rgba(255,106,36,.7);
    animation: vd-pop .55s var(--spring, ease) both; transition: transform .12s var(--spring, ease), box-shadow .12s; }
  .dv-pill:active { transform: translateY(4px); box-shadow: inset 0 2px 0 rgba(255,255,255,.5), 0 1px 0 #8a2a06, 0 2px 0 rgba(0,0,0,.35); }
`;
document.head.append(css);

let box = null, frame = null, pill = null, fetched = false;
let room = Array.isArray(window.vedRoomNow) ? window.vedRoomNow.slice() : [];
const CLOSED = 'ved-deck-closed';
const closedHere = () => { try { return sessionStorage.getItem(CLOSED) === '1'; } catch { return false; } };
const setClosed = (on) => { try { if (on) sessionStorage.setItem(CLOSED, '1'); else sessionStorage.removeItem(CLOSED); } catch {} };

function tell() {
  if (!frame?.contentWindow) return;
  frame.contentWindow.postMessage({ type: 'room', people: room, theme: window.vedLast?.theme || null }, location.origin);
}

function open() {
  pill?.remove(); pill = null;
  if (box) return;
  box = document.createElement('div');
  box.className = 'dv';
  box.innerHTML = '<iframe title="Foredraget" allow="fullscreen"></iframe><button class="dv-x" type="button">Lukk</button>';
  frame = box.querySelector('iframe');
  frame.addEventListener('load', () => { tell(); setTimeout(tell, 1500); });
  frame.src = '/deck/?view=phone#/html-deck/0'; // straight onto html-deck, never the title
  box.querySelector('.dv-x').addEventListener('click', () => { setClosed(true); close(true); });
  document.body.append(box);
  // the page under it must not scroll or zoom (iOS would take the touches from the talk)
  document.documentElement.classList.add('dv-on');
  box.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  ['gesturestart', 'gesturechange'].forEach((t) => box.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
}

function close(keepPill) {
  if (box) { box.remove(); box = null; frame = null; }
  document.documentElement.classList.remove('dv-on');
  pill?.remove(); pill = null;
  if (!keepPill) return;
  pill = document.createElement('button');
  pill.className = 'dv-pill';
  pill.type = 'button';
  pill.textContent = 'Foredraget';
  pill.addEventListener('click', () => { setClosed(false); open(); });
  document.body.append(pill);
}

// fetch the copy's files ahead, so it opens at once when the finale comes
function prefetch() {
  if (fetched) return;
  fetched = true;
  fetch('/deck/').then((r) => r.text()).then((html) => {
    for (const m of html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)) fetch(`/deck/${m[1]}`).catch(() => {});
  }).catch(() => {});
}

const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  if (Array.isArray(m.room)) { room = m.room.slice(); tell(); }
  if (m.type === 'room-joined' && m.p && !room.some((p) => p.id === m.p.id)) { room.push(m.p); tell(); }
  if (m.type === 'room-reset') { room = []; tell(); }
  if (m.theme && box) tell();
  if (m.type === 'light') prefetch();
  if (m.type === 'deck-open') { setClosed(false); open(); }
  if (m.type === 'deck-close') { setClosed(false); close(false); }
  if (m.type === 'state' && m.deckOpen) { if (closedHere()) close(true); else open(); }
};
if (window.vedDeckNow) { if (closedHere()) close(true); else open(); }
