import gsap from 'gsap';

/*
  The phones' copy of the talk (?view=phone, served at ved.atladeus.com/deck/). html-deck's finale
  opens it on every phone (ved/public/js/deckview.js) at the same moment the TV pulls back to the
  whole talk. It starts on html-deck and pulls back the same way, then it is theirs:
    zoomed out   one finger pans, two pinch (zoom.js), a tap on a panel flies into that slide
    on a slide   a tap plays the next step; "Hele foredraget" goes back out
  Everyone who joined drifts between the panels by name: the order page passes the room in
  (relay.js, { type: 'room' }). It sends nothing anywhere.
*/

export function phoneView(deck) {
  const css = document.createElement('style');
  css.textContent = `
    html, body { touch-action: none; overscroll-behavior: none; }
    /* until the first slide is opened, no slide ever shows: the copy starts in the zoom-out */
    .pv-start .slides, .pv-start .deco, .pv-start .backdrop, .pv-start .hud-progress { opacity: 0 !important; transition: none !important; }
    .pv-back { position: fixed; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 50;
      min-height: 44px; padding: 0 20px; border-radius: 99px; border: 2px solid rgba(255,190,120,.55); background: rgba(20,12,8,.88);
      color: #fff3e3; font: 700 13px var(--font-mono, monospace); letter-spacing: .14em; text-transform: uppercase; white-space: nowrap; transition: opacity .3s; }
    .pv-back[hidden] { display: block; opacity: 0; pointer-events: none; }
    .pv-hint { position: fixed; left: 0; right: 0; bottom: calc(24px + env(safe-area-inset-bottom)); z-index: 50; text-align: center; pointer-events: none;
      color: #d9c6b0; font: 700 12px var(--font-mono, monospace); letter-spacing: .16em; text-transform: uppercase; transition: opacity .6s; }
  `;
  document.head.append(css);
  // iOS: no page scroll, pinch-zoom or double-tap zoom of the copy itself, ever (it would take the
  // touches away from the talk); the zoom-out does its own panning and pinching (zoom.js)
  const stop = (e) => e.preventDefault();
  document.addEventListener('touchmove', stop, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach((t) => document.addEventListener(t, stop, { passive: false }));

  const back = document.createElement('button');
  back.className = 'pv-back zoom-ui';
  back.textContent = '← Alle slides';
  back.hidden = true;
  back.addEventListener('click', (e) => { e.stopPropagation(); deck.zoom.out(); });
  const hint = document.createElement('div');
  hint.className = 'pv-hint';
  hint.textContent = 'Knip for å zoome · trykk på en slide';
  hint.style.opacity = 0;
  document.body.append(back, hint);

  // on a slide, a tap plays the next step (zoomed out, zoom.js takes the tap)
  document.getElementById('app').addEventListener('click', (e) => {
    if (deck.zoom.level || e.target.closest('.zoom-ui')) return;
    deck.next();
  });

  let shownHint = false, turned = false;
  const turn = document.createElement('div');
  turn.className = 'pv-hint';
  turn.style.cssText = 'top: calc(84px + env(safe-area-inset-top)); bottom: auto; opacity: 0';
  turn.textContent = 'Snu telefonen for større bilde';
  document.body.append(turn);
  gsap.ticker.add(() => {
    const out = !!deck.zoom.level;
    back.hidden = out;
    if (out && !shownHint) { shownHint = true; gsap.to(hint, { opacity: 1, duration: 0.6, delay: 4 }); gsap.to(hint, { opacity: 0, duration: 0.6, delay: 9 }); }
    if (!out) hint.style.opacity = 0;
    // on a slide held upright, once: turning the phone makes the sheet as wide as the screen
    if (!out && (shownHint || at >= 0) && !turned && window.innerHeight > window.innerWidth) { turned = true; turn.style.opacity = 1; gsap.to(turn, { opacity: 0, duration: 0.6, delay: 3 }); }
  });

  // ?open=<id> (a card in Grepene, ved/public/js/grepene.js): straight onto that sheet, step by
  // step from its start; "← Alle slides" still leads out to the whole talk
  const open = new URLSearchParams(location.search).get('open');
  const at = open ? deck.defs.findIndex((d) => d.id === open) : -1;
  if (at >= 0) { if (deck.index !== at) deck.go(at, 0, { dir: 1, swap: true }); return; }
  // start on html-deck's panel (where the TV is) and pull back to the whole talk in one move
  document.body.classList.add('pv-start');
  const i = deck.defs.findIndex((d) => d.id === 'html-deck');
  if (i >= 0 && deck.index !== i) deck.go(i, 0, { dir: 1, swap: true });
  deck.zoom.out({ direct: true });
  const off = () => { if (!deck.zoom.level) { document.body.classList.remove('pv-start'); gsap.ticker.remove(off); } };
  gsap.delayedCall(1, () => gsap.ticker.add(off));
}
