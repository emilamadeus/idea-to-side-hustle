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
    .pv-back { position: fixed; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 50;
      min-height: 44px; padding: 0 20px; border-radius: 99px; border: 2px solid rgba(255,190,120,.55); background: rgba(20,12,8,.88);
      color: #fff3e3; font: 700 13px var(--font-mono, monospace); letter-spacing: .14em; text-transform: uppercase; white-space: nowrap; transition: opacity .3s; }
    .pv-back[hidden] { display: block; opacity: 0; pointer-events: none; }
    .pv-hint { position: fixed; left: 0; right: 0; bottom: calc(24px + env(safe-area-inset-bottom)); z-index: 50; text-align: center; pointer-events: none;
      color: #d9c6b0; font: 700 12px var(--font-mono, monospace); letter-spacing: .16em; text-transform: uppercase; transition: opacity .6s; }
  `;
  document.head.append(css);

  const back = document.createElement('button');
  back.className = 'pv-back zoom-ui';
  back.textContent = '← Alle ark';
  back.hidden = true;
  back.addEventListener('click', (e) => { e.stopPropagation(); deck.zoom.out(); });
  const hint = document.createElement('div');
  hint.className = 'pv-hint';
  hint.textContent = 'Knip for å zoome · trykk på et ark';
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
  turn.textContent = 'Snu telefonen for større ark';
  document.body.append(turn);
  gsap.ticker.add(() => {
    const out = !!deck.zoom.level;
    back.hidden = out;
    if (out && !shownHint) { shownHint = true; gsap.to(hint, { opacity: 1, duration: 0.6, delay: 4 }); gsap.to(hint, { opacity: 0, duration: 0.6, delay: 9 }); }
    if (!out) hint.style.opacity = 0;
    // on a slide held upright, once: turning the phone makes the sheet as wide as the screen
    if (!out && shownHint && !turned && window.innerHeight > window.innerWidth) { turned = true; turn.style.opacity = 1; gsap.to(turn, { opacity: 0, duration: 0.6, delay: 3 }); }
  });

  // start where the TV is (html-deck) and pull back to the whole talk with it
  const i = deck.defs.findIndex((d) => d.id === 'html-deck');
  if (i >= 0) deck.go(i, 0, { dir: 1 });
  gsap.delayedCall(0.8, () => deck.zoom.out({ finale: true }));
}
