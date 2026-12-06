// Merge Conflict on the phone: a rock-paper-scissors tournament with three developer moves.
//   Implement beats Refactor · Test beats Implement · Refactor beats Test
// The talk (src/slides/merge.js) pairs, times and decides; the TV shows every match. Here:
//   lobby          you are in; the rules drawn as a cycle; waiting for the start
//   your match     a countdown ring that ticks (the last three seconds go pink and shake), the
//                  opponent, and three move buttons in thumb reach that press down like keys (you may change)
//   sitting out    an odd count: one player waits a round and goes on
//   out / late     watch the TV
//   result         your duel: two card backs flip over with weight, the moves clash in the middle
//                  (a flash, sparks, the screen jolts), the winning move does its thing to the loser,
//                  then the verdict pops; a win throws confetti, a knockout slaps a pink UTE stamp on
//   end            a medal for the podium (gold, silver, bronze swing in on their ribbon), otherwise
//                  the merge drawing and how far you got
//   relay → { type: 'mc', phase, last, age } · mc-round · mc-result · mc-end      phone → mjoin · mpick { k }
// Same look as the rest screen (js/lobby.js): the drawing-sheet grid, glow and crop marks.
// Animations run on wrapper elements, never on an <svg> itself: iOS Safari draws an animated inline
// svg in the wrong place (top left, in a dark box).
const send = (m) => window.vedSend?.(m);
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const meId = (() => { try { return JSON.parse(localStorage.getItem('ved-voter') || '""').slice(0, 6); } catch { return ''; } })();
const INK = '#1a120c';
const KINDS = ['impl', 'test', 'refac'];
const NAME = { impl: 'Implement', test: 'Test', refac: 'Refactor' };
const COLOR = { impl: '#ffd23f', test: '#8fe3a2', refac: '#c9a6ff' };
const DEEP = { impl: '#b8870c', test: '#3f9a57', refac: '#7a55c4' }; // the slab under a move's face
const BEATS = { impl: 'refac', test: 'impl', refac: 'test' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const myName = () => window.vedMeNow?.name || '';
const later = (ms, fn) => { const t = setTimeout(fn, ms); M?.later.push(t); return t; };

// shared gradients: one hidden svg in the page that every disc points at (a gloss and a gold)
if (!document.getElementById('mc-defs')) {
  document.body.insertAdjacentHTML('beforeend', `<svg id="mc-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <radialGradient id="mc-gloss" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".32" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
    <radialGradient id="mc-gold" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffd23f"/><stop offset=".85" stop-color="#f0960f"/><stop offset="1" stop-color="#b85e0c"/></radialGradient>
    <radialGradient id="mc-silver" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#dfe3ee"/><stop offset=".85" stop-color="#9aa1b4"/><stop offset="1" stop-color="#5e6476"/></radialGradient>
    <radialGradient id="mc-bronze" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#ffe2c4"/><stop offset=".4" stop-color="#e08a4c"/><stop offset=".85" stop-color="#a8521f"/><stop offset="1" stop-color="#6b2f0c"/></radialGradient>
  </defs></svg>`);
}

// the three moves, as on the TV: a code block, a check, two turning arrows
const GLYPH = {
  impl: '<path d="M-6 -9 L-14 0 L-6 9 M6 -9 L14 0 L6 9 M3 -12 L-3 12" stroke-width="3.4"/>',
  test: '<path d="M-11 1 L-3 9 L12 -9" stroke-width="4.4"/>',
  refac: '<path d="M11 -4 A12 12 0 0 0 -11 -2 M-11 4 A12 12 0 0 0 11 2 M11 -11 L11 -3 L3 -3 M-11 11 L-11 3 L-3 3" stroke-width="3.6"/>',
};
// a glossy disc: a slab under it, the colour, the glyph, the gloss on top
const disc = (k) => `<circle cy="3" r="23" fill="${DEEP[k]}"/><circle r="23" fill="${COLOR[k]}" stroke="${INK}" stroke-width="2.6"/>`
  + `<g class="mc-gl" fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${GLYPH[k]}</g><circle r="21.6" fill="url(#mc-gloss)"/>`;
// an icon is a span (it animates) holding an svg (it never does)
const icon = (k, cls = '', extra = '') => `<span class="mc-ic ${cls}"><svg viewBox="-27 -27 54 57" aria-hidden="true">${disc(k)}${extra}</svg></span>`;
// the back of a move card, before the flip
const back = () => `<span class="mc-ic"><svg viewBox="-27 -27 54 57" aria-hidden="true"><circle cy="3" r="23" fill="#0a0604"/><circle r="23" fill="#2a1e15" stroke="#6f5848" stroke-width="2.6" stroke-dasharray="5 4"/>
  <text y="8" text-anchor="middle" font-family="Space Mono, monospace" font-weight="700" font-size="22" fill="#c9ad92">?</text><circle r="21.6" fill="url(#mc-gloss)"/></svg></span>`;

// the rules as a cycle: each move points at the one it beats
function cycle() {
  const P = { impl: [130, 70], refac: [214, 200], test: [46, 200] }, C = [130, 157];
  const arrow = (a, b) => {
    const [x1, y1] = P[a], [x2, y2] = P[b], dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    const sx = x1 + ux * 38, sy = y1 + uy * 38, ex = x2 - ux * 42, ey = y2 - uy * 42;
    let ox = (sx + ex) / 2 - C[0], oy = (sy + ey) / 2 - C[1]; const ol = Math.hypot(ox, oy) || 1; ox /= ol; oy /= ol;   // away from the middle
    const mx = (sx + ex) / 2 + ox * 18, my = (sy + ey) / 2 + oy * 18;
    const ang = Math.atan2(ey - my, ex - mx), h = 9;
    return `<path d="M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}" class="mc-arc"/><path d="M${ex - h * Math.cos(ang - 0.5)} ${ey - h * Math.sin(ang - 0.5)} L${ex} ${ey} L${ex - h * Math.cos(ang + 0.5)} ${ey - h * Math.sin(ang + 0.5)}" class="mc-arc"/>`
      + `<text x="${(mx + (sx + ex) / 2) / 2 + ox * 22}" y="${(my + (sy + ey) / 2) / 2 + oy * 22 + 4}" class="mc-sl">slår</text>`;
  };
  const node = (k) => { const [x, y] = P[k], top = k === 'impl'; return `<g transform="translate(${x} ${y}) scale(1.2)">${disc(k)}</g><text x="${x}" y="${top ? y - 40 : y + 52}" class="mc-nm">${NAME[k]}</text>`; };
  return `<span class="mc-cyc"><svg class="mc-cycle" viewBox="0 0 260 266" aria-label="Implement slår Refactor, Test slår Implement, Refactor slår Test">
    ${arrow('impl', 'refac')}${arrow('refac', 'test')}${arrow('test', 'impl')}${KINDS.map(node).join('')}</svg></span>`;
}

const css = document.createElement('style');
css.textContent = `
  .mc { --mc-line: rgba(255,190,120,.45); background: #16100b; gap: 0; overflow: hidden; }
  .mc > .mc-grid { position: absolute; inset: 0; pointer-events: none;
    background-image: linear-gradient(rgba(255,160,80,.08) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(255,160,80,.08) 1.5px, transparent 1.5px),
      linear-gradient(rgba(255,160,80,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,160,80,.035) 1px, transparent 1px);
    background-size: 80px 80px, 80px 80px, 16px 16px, 16px 16px; background-position: center;
    -webkit-mask-image: radial-gradient(120% 90% at 50% 50%, #000 30%, transparent 85%); mask-image: radial-gradient(120% 90% at 50% 50%, #000 30%, transparent 85%); }
  .mc > .mc-glow { position: absolute; inset: 0; pointer-events: none; transition: opacity .6s;
    background: radial-gradient(70% 42% at 50% 46%, rgba(255,90,31,.17), transparent 70%), radial-gradient(60% 30% at 18% 8%, rgba(255,210,63,.08), transparent 70%); }
  .mc > .mc-glow::after { content: ''; position: absolute; inset: 0; opacity: 0; transition: opacity .6s;
    background: radial-gradient(75% 45% at 50% 42%, rgba(255,210,63,.28), transparent 70%); }
  .mc[data-tone=win] > .mc-glow::after { opacity: 1; }
  .mc[data-tone=lose] > .mc-glow { opacity: .35; }
  .mc > .mc-vig { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .5s; box-shadow: inset 0 0 90px 10px rgba(255,111,156,.38); }
  .mc[data-tone=out] > .mc-vig { opacity: 1; }
  .mc[data-tone=out] > .mc-glow { opacity: .3; }
  .mc > .mc-crop { position: absolute; width: 18px; height: 18px; border: 0 solid var(--mc-line); pointer-events: none; }
  .mc > .mc-crop.tl { left: 10px; top: calc(10px + env(safe-area-inset-top)); border-width: 2px 0 0 2px; }
  .mc > .mc-crop.tr { right: 10px; top: calc(10px + env(safe-area-inset-top)); border-width: 2px 2px 0 0; }
  .mc > .mc-crop.bl { left: 10px; bottom: calc(10px + env(safe-area-inset-bottom)); border-width: 0 0 2px 2px; }
  .mc > .mc-crop.br { right: 10px; bottom: calc(10px + env(safe-area-inset-bottom)); border-width: 0 2px 2px 0; }
  .mc-col { position: relative; flex: 1; min-height: 0; width: 100%; max-width: 460px; margin: 0 auto; display: flex; flex-direction: column; }
  .mc-fxl { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 5; }
  .mc-fxl i { position: absolute; left: 0; top: 0; width: 10px; height: 6px; border-radius: 2px; will-change: transform; }
  .mc-fxl i.s { width: 9px; height: 9px; border-radius: 50%; background: #fff3c4; box-shadow: 0 0 10px #ffd23f; }

  /* the head: who you are, and where the tournament is */
  .mc-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; padding: 6px 4px 0; }
  .mc-head .ar-who { min-width: 0; } .mc-head .ar-eye { white-space: nowrap; }
  .mc-head .ar-name { font-size: 22px; } .mc-head .ar-name span { overflow: hidden; text-overflow: ellipsis; }
  .mc-chip { flex: none; font: 700 12px 'Space Mono', monospace; letter-spacing: .14em; color: #fff3e3; padding: 7px 11px; border-radius: 99px; white-space: nowrap;
    background: linear-gradient(180deg, #3a2a1d, #1d1510); box-shadow: inset 0 1px 0 rgba(255,255,255,.14), 0 0 0 2px var(--mc-line), 0 4px 0 #0a0604; }
  .mc-chip b { color: #ffd23f; display: inline-block; }
  .mc-chip.mc-bump b { animation: mc-bump .5s cubic-bezier(.3,1.8,.5,1); }
  @keyframes mc-bump { 0% { transform: scale(1.8); color: #fff; } }
  @media (max-width: 359px) { .mc-chip { font-size: 11px; letter-spacing: .08em; padding: 6px 9px; } .mc-head .ar-eye { letter-spacing: .14em; } }
  .mc-chip:empty { display: none; }
  .mc-body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 6px; margin: 0 -6px; overflow: auto; overflow-x: hidden; }

  .mc-ic { display: block; width: 48px; height: 48px; flex: none; }
  .mc-ic svg { display: block; width: 100%; height: 100%; overflow: visible; }

  /* type: three sizes, from the rest screen's scale */
  .mc-eye { font: 700 11px 'Space Mono', monospace; letter-spacing: .22em; text-transform: uppercase; color: #ff5a1f; }
  .mc-h { font-weight: 800; font-size: clamp(34px, 10.5vw, 46px); line-height: .98; letter-spacing: -.04em; margin: 0; overflow-wrap: anywhere; }
  .mc-p { font-size: 17px; line-height: 1.35; color: #dcc4a6; margin: 0; }
  .mc-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 14px; padding: 10px 4px; }
  .mc-in > * { animation: mc-up .6s cubic-bezier(.3,1.4,.5,1) both; }
  .mc-in > :nth-child(2) { animation-delay: .07s; } .mc-in > :nth-child(3) { animation-delay: .14s; } .mc-in > :nth-child(4) { animation-delay: .21s; } .mc-in > :nth-child(5) { animation-delay: .28s; }
  @keyframes mc-up { from { opacity: 0; transform: translateY(18px) scale(.96); } }
  .mc-gold { background: linear-gradient(180deg, #fffbe0 0%, #ffe27a 35%, #ffb020 62%, #c66a12 100%); -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 2px 0 #8a3c06) drop-shadow(0 4px 0 #2a1408) drop-shadow(0 0 18px rgba(255,170,60,.45)); padding: 0 .06em; }

  /* the rules as a cycle */
  .mc-cyc { display: block; animation: mc-float 4.5s ease-in-out infinite; }
  @keyframes mc-float { 50% { transform: translateY(-5px); } }
  .mc-cycle { display: block; width: min(250px, 66vw); height: auto; overflow: visible; margin-bottom: 4px; }
  .mc-cycle .mc-arc { fill: none; stroke: #d1b493; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; opacity: .8; }
  .mc-cycle .mc-sl { font: 700 10px 'Space Mono', monospace; letter-spacing: .12em; fill: #c9ad92; text-anchor: middle; text-transform: uppercase; }
  .mc-cycle .mc-nm { font: 800 15px 'Bricolage Grotesque', sans-serif; fill: #fff3e3; text-anchor: middle; }
  .mc-wait { display: inline-flex; align-items: center; gap: 10px; font: 700 12px 'Space Mono', monospace; letter-spacing: .18em; text-transform: uppercase; color: #c9ad92;
    padding: 9px 14px; border-radius: 99px; background: rgba(22,16,11,.7); box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 0 0 1.5px rgba(255,190,120,.22); }
  .mc-wait i { width: 8px; height: 8px; border-radius: 50%; background: #ffd23f; box-shadow: 0 0 10px #ffd23f; animation: mc-blink 1.6s ease-in-out infinite; }
  @keyframes mc-blink { 50% { opacity: .35; transform: scale(.7); } }

  /* your match: the clock and the opponent in the middle, the moves at the bottom */
  .mc-match { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 12px; padding: 6px 4px; }
  .mc-ring { position: relative; width: 96px; height: 96px; border-radius: 50%;
    background: radial-gradient(circle at 50% 35%, #3a2a1d, #1d1510 70%); box-shadow: inset 0 2px 0 rgba(255,255,255,.1), 0 6px 0 #0a0604, 0 14px 26px -10px #000; }
  .mc-ring svg { position: absolute; inset: 4px; width: calc(100% - 8px); height: calc(100% - 8px); transform: rotate(-90deg); overflow: visible; }
  .mc-ring circle { fill: none; stroke-width: 6; }
  .mc-ring .mc-bg { stroke: rgba(255,190,120,.16); }
  .mc-ring .mc-fg { stroke: #ffd23f; stroke-linecap: round; stroke-dasharray: 264; animation: mc-drain var(--t, 8s) linear forwards; transition: stroke .2s; }
  @keyframes mc-drain { to { stroke-dashoffset: 264; } }
  .mc-ring b { position: absolute; inset: 0; display: grid; place-items: center; font: 700 36px 'Space Mono', monospace; color: #fff3e3; letter-spacing: -.04em; }
  .mc-ring b.mc-tk { animation: mc-tick .45s cubic-bezier(.3,1.8,.5,1); }
  @keyframes mc-tick { from { transform: scale(1.45); } }
  .mc-ring.mc-hot { animation: mc-throb .5s ease-out; box-shadow: inset 0 2px 0 rgba(255,255,255,.1), 0 6px 0 #0a0604, 0 0 0 3px rgba(255,111,156,.5), 0 0 34px -2px #ff6f9c; }
  .mc-ring.mc-hot b { color: #ff6f9c; }
  .mc-ring.mc-hot .mc-fg { stroke: #ff6f9c; }
  .mc-ring.mc-hot::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 3px solid #ff6f9c; animation: mc-wave .7s ease-out forwards; }
  @keyframes mc-wave { from { opacity: .9; transform: scale(1); } to { opacity: 0; transform: scale(1.6); } }
  @keyframes mc-throb { 0% { transform: scale(1.08) rotate(-3deg); } 30% { transform: scale(1.04) rotate(3deg); } 60% { transform: rotate(-1.5deg); } }
  .mc-opp { animation: mc-slam .55s .15s cubic-bezier(.3,1.6,.5,1) both; }
  @keyframes mc-slam { from { opacity: 0; transform: scale(1.7); } }
  .mc-hint { font-size: 15px; color: #c9ad92; margin: 0 0 12px; text-align: center; min-height: 1.35em; transition: color .2s; }
  .mc-hint.mc-ok { color: #ffd23f; }
  .mc-moves { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding-top: 14px; padding-bottom: 10px; } /* room for the lifted card, its tag and its slab */
  /* a move is a key: a lit face on a slab in its colour; it presses down; the chosen one lights in its colour */
  .mc-move { -webkit-tap-highlight-color: transparent; position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 6px 14px; border-radius: 20px; border: 0;
    color: #fff3e3; font-family: inherit; text-align: center; touch-action: manipulation; cursor: pointer;
    background: linear-gradient(180deg, #3e2c1f 0%, #2a1f17 46%, #1d1510 100%);
    box-shadow: inset 0 2px 0 rgba(255,255,255,.14), inset 0 0 0 2px color-mix(in srgb, var(--mc) 45%, transparent), 0 8px 0 color-mix(in srgb, var(--mc) 32%, #0a0604), 0 10px 0 rgba(0,0,0,.45), 0 22px 30px -16px #000;
    transition: transform .12s cubic-bezier(.2,.8,.2,1), box-shadow .12s, opacity .25s, filter .25s; animation: mc-rise .5s cubic-bezier(.3,1.5,.5,1) both; }
  .mc-move:nth-child(2) { animation-delay: .06s; } .mc-move:nth-child(3) { animation-delay: .12s; }
  @keyframes mc-rise { from { opacity: 0; transform: translateY(30px) scale(.9); } }
  .mc-move::before { content: ''; position: absolute; left: 10%; right: 10%; top: 4px; height: 34%; border-radius: 16px 16px 40% 40%; pointer-events: none;
    background: linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,0)); }
  .mc-move .mc-ic { width: clamp(48px, 15vw, 62px); height: clamp(48px, 15vw, 62px); position: relative; }
  .mc-move b { position: relative; font-size: clamp(15px, 4.5vw, 18px); font-weight: 800; letter-spacing: -.02em; }
  .mc-move small { position: relative; font-size: 13px; color: #c9ad92; line-height: 1.2; }
  .mc-move:active, .mc-move.mc-down { transform: translateY(7px); transition-duration: .05s;
    box-shadow: inset 0 2px 0 rgba(255,255,255,.1), inset 0 0 0 2px var(--mc), 0 1px 0 color-mix(in srgb, var(--mc) 32%, #0a0604), 0 3px 0 rgba(0,0,0,.45), 0 8px 16px -10px #000; }
  .mc-moves.mc-chosen .mc-move { opacity: .5; filter: saturate(.5); }
  .mc-moves.mc-chosen .mc-move.mc-on { opacity: 1; filter: none; color: ${INK}; transform: translateY(-6px);
    background: linear-gradient(180deg, color-mix(in srgb, var(--mc) 45%, #fff) 0%, var(--mc) 40%, color-mix(in srgb, var(--mc) 70%, #1a120c) 100%);
    box-shadow: inset 0 2px 0 rgba(255,255,255,.6), inset 0 0 0 2px ${INK}, 0 14px 0 color-mix(in srgb, var(--mc) 40%, #0a0604), 0 16px 0 rgba(0,0,0,.45), 0 0 34px -4px var(--mc), 0 30px 34px -16px #000;
    animation: mc-chose .45s cubic-bezier(.3,1.8,.5,1); }
  .mc-moves.mc-chosen .mc-move.mc-on small { color: rgba(26,18,12,.75); }
  .mc-moves.mc-chosen .mc-move.mc-on::before { background: linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,0)); }
  @keyframes mc-chose { 0% { transform: translateY(7px) scale(.96); } 60% { transform: translateY(-10px) scale(1.05); } }
  .mc-move .mc-tag { position: absolute; top: -12px; left: 50%; transform: translateX(-50%) scale(.4); font: 700 10px 'Space Mono', monospace; letter-spacing: .16em; color: #fff3e3;
    background: ${INK}; padding: 4px 9px; border-radius: 99px; box-shadow: 0 0 0 2px var(--mc), 0 4px 10px rgba(0,0,0,.5); opacity: 0; transition: opacity .15s, transform .35s cubic-bezier(.3,1.8,.5,1); z-index: 1; }
  .mc-move.mc-on .mc-tag { opacity: 1; transform: translateX(-50%) scale(1); }

  /* the duel: your move against theirs */
  .mc-duel { position: relative; display: flex; align-items: flex-start; justify-content: center; gap: 14px; width: 100%; animation: mc-jolt .32s 1.02s both; }
  @keyframes mc-jolt { 15% { transform: translate(-7px, 3px); } 35% { transform: translate(6px, -3px); } 55% { transform: translate(-4px, 2px); } 75% { transform: translate(2px, -1px); } }
  .mc-side { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 40%; min-width: 0; }
  .mc-side span.mc-who { font: 700 17px/1.15 'Bricolage Grotesque', sans-serif; color: #c9ad92; max-width: 100%; text-align: center; overflow-wrap: anywhere;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .mc-side.mc-me span.mc-who { color: #fff3e3; }
  .mc-vsx { align-self: center; margin-top: -24px; font: 700 12px 'Space Mono', monospace; letter-spacing: .16em; color: #c9ad92; animation: mc-vs 1.1s both; }
  @keyframes mc-vs { 0% { opacity: 0; } 30% { opacity: 1; transform: scale(1.3); } 80% { opacity: 1; } 95% { opacity: 0; } 100% { opacity: 0; } }
  /* the flip: a wrapper slides in and lunges; inside, a card turns over; front and back are its faces */
  .mc-flip { --s: clamp(96px, 30vw, 124px); position: relative; width: var(--s); height: var(--s); perspective: 700px; }
  .mc-side.mc-l .mc-flip { animation: mc-in-l .45s cubic-bezier(.2,.8,.2,1) both, mc-lunge-l .55s .84s cubic-bezier(.5,0,.3,1) both; }
  .mc-side.mc-r .mc-flip { animation: mc-in-r .45s cubic-bezier(.2,.8,.2,1) both, mc-lunge-r .55s .84s cubic-bezier(.5,0,.3,1) both; }
  @keyframes mc-in-l { from { opacity: 0; transform: translateX(-60px) rotate(-8deg); } } @keyframes mc-in-r { from { opacity: 0; transform: translateX(60px) rotate(8deg); } }
  @keyframes mc-lunge-l { 0% { transform: none; } 32% { transform: translateX(32%); } 55% { transform: translateX(-6%); } 100% { transform: none; } }
  @keyframes mc-lunge-r { 0% { transform: none; } 32% { transform: translateX(-32%); } 55% { transform: translateX(6%); } 100% { transform: none; } }
  .mc-card { position: absolute; inset: 0; transform-style: preserve-3d; animation: mc-turn .62s .36s cubic-bezier(.45,-0.3,.3,1.35) both; }
  .mc-side.mc-r .mc-card { animation-delay: .48s; }
  @keyframes mc-turn { 0% { transform: rotateY(0) translateY(0); } 45% { transform: rotateY(110deg) translateY(-14px) scale(1.08); } 80% { transform: rotateY(186deg) translateY(2px) scale(1.12, .86); } 100% { transform: rotateY(180deg); } }
  .mc-card > .mc-face { position: absolute; inset: 0; -webkit-backface-visibility: hidden; backface-visibility: hidden; }
  .mc-card > .mc-face.mc-front { transform: rotateY(180deg); }
  .mc-face .mc-ic { width: 100%; height: 100%; position: relative; }
  .mc-shadow { position: absolute; left: 12%; right: 12%; bottom: -10px; height: 12px; border-radius: 50%; background: rgba(0,0,0,.5); filter: blur(5px); }
  .mc-bang { position: absolute; left: 50%; top: calc(clamp(96px, 30vw, 124px) / 2); width: 160px; height: 160px; margin: -80px 0 0 -80px; border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, #fff 0%, rgba(255,243,196,.75) 22%, rgba(255,210,63,.25) 45%, transparent 70%); opacity: 0; animation: mc-bang .5s 1.02s ease-out both; }
  @keyframes mc-bang { 0% { opacity: 0; transform: scale(.2); } 20% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.7); } }
  .mc-ic.mc-won { animation: mc-hit .55s 1.25s cubic-bezier(.3,1.8,.5,1) both; }
  .mc-ic.mc-won::after { content: ''; position: absolute; inset: -9px; border-radius: 50%; box-shadow: 0 0 0 3px #ffd23f, 0 0 34px 2px rgba(255,210,63,.55); animation: mc-fade .4s 1.35s both; }
  @keyframes mc-hit { 40% { transform: scale(1.16); } }
  @keyframes mc-fade { from { opacity: 0; transform: scale(.8); } }
  .mc-ic.mc-lost { animation: mc-dim .5s 1.6s both; }
  @keyframes mc-dim { to { opacity: .42; filter: saturate(.4); } }
  .mc-ic.mc-spun { animation: mc-spin .9s 1.3s cubic-bezier(.5,0,.6,1) both; }
  @keyframes mc-spin { to { transform: rotate(540deg) scale(.62); opacity: .38; } }
  .mc-ic.mc-tie { animation: mc-shake .5s 1.2s both; }
  @keyframes mc-shake { 20%, 60% { transform: rotate(-9deg); } 40%, 80% { transform: rotate(9deg); } }
  .mc-ic .mc-fx { opacity: 0; animation: mc-show .2s 1.25s forwards; }
  @keyframes mc-show { to { opacity: 1; } }
  .mc-verdict { display: grid; gap: 10px; justify-items: center; margin-top: 22px; }
  .mc-verdict > * { animation: mc-pop .6s 1.45s cubic-bezier(.3,1.7,.5,1) both; }
  .mc-verdict > :nth-child(2) { animation-delay: 1.58s; }
  @keyframes mc-pop { from { opacity: 0; transform: scale(.4) translateY(10px); } }
  .mc-verdict .mc-h.mc-tie-h { animation: mc-pop .6s 1.45s cubic-bezier(.3,1.7,.5,1) both, mc-shake .5s 2.05s; }
  /* the knockout: a pink stamp slapped across the duel */
  .mc-ute { position: absolute; left: 21%; top: 30%; z-index: 3; padding: 6px 16px; border-radius: 12px; font: 900 34px/1 'Bricolage Grotesque', sans-serif; letter-spacing: .02em; color: ${INK};
    background: linear-gradient(180deg, #ffc2d6, #ff6f9c 45%, #d9406e); box-shadow: inset 0 2px 0 rgba(255,255,255,.6), 0 0 0 3px ${INK}, 0 7px 0 #7d1a3c, 0 9px 0 rgba(0,0,0,.4), 0 20px 40px rgba(0,0,0,.5);
    transform: translateX(-50%) rotate(-12deg); animation: mc-slap .42s 1.85s cubic-bezier(.5,0,.4,1.4) both; pointer-events: none; }
  @keyframes mc-slap { 0% { opacity: 0; transform: translateX(-50%) rotate(-24deg) scale(2.6); } 70% { opacity: 1; transform: translateX(-50%) rotate(-10deg) scale(.92); } }

  /* the end: a medal on its ribbon, or two branches merging into main */
  .mc-medal { display: block; width: 150px; transform-origin: 50% 0; animation: mc-swing 1.6s .1s cubic-bezier(.3,1.2,.4,1) both; filter: drop-shadow(0 18px 22px rgba(0,0,0,.55)); }
  .mc-medal svg { display: block; width: 100%; height: auto; overflow: visible; }
  @keyframes mc-swing { 0% { opacity: 0; transform: translateY(-120px) rotate(18deg); } 25% { opacity: 1; transform: translateY(0) rotate(-12deg); } 45% { transform: rotate(8deg); } 65% { transform: rotate(-4deg); } 82% { transform: rotate(2deg); } }
  .mc-shine { position: relative; display: block; overflow: hidden; border-radius: 50%; }
  .mc-medal-wrap { position: relative; }
  .mc-medal-wrap::after { content: ''; position: absolute; left: 20px; right: 20px; bottom: 0; height: 104px; border-radius: 50%; pointer-events: none;
    background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,.55) 48%, transparent 60%) no-repeat; background-size: 250% 100%; background-position: 130% 0;
    animation: mc-sweep 2.6s 1.4s ease-in-out infinite; mix-blend-mode: overlay; }
  @keyframes mc-sweep { 0% { background-position: 130% 0; } 45%, 100% { background-position: -40% 0; } }
  .mc-place { font: 700 12px 'Space Mono', monospace; letter-spacing: .22em; text-transform: uppercase; color: #fff3e3; padding: 7px 13px; border-radius: 99px;
    background: linear-gradient(180deg, #3a2a1d, #1d1510); box-shadow: inset 0 1px 0 rgba(255,255,255,.14), 0 0 0 2px var(--pc, #ffd23f), 0 4px 0 #0a0604; }
  .mc-merge { width: 150px; height: auto; overflow: visible; display: block; }
  .mc-mergew { display: block; animation: mc-pop .7s .1s cubic-bezier(.3,1.7,.5,1) both; }
  .mc-merge .mc-br { fill: none; stroke: #d1b493; stroke-width: 5; stroke-linecap: round; opacity: .7; }
  .mc-merge .mc-main { fill: none; stroke: #ffd23f; stroke-width: 6; stroke-linecap: round; }

  @media (max-height: 700px) {
    .mc-ring { width: 78px; height: 78px; } .mc-ring b { font-size: 28px; }
    .mc-move { padding: 14px 6px 11px; gap: 6px; }
    .mc-cycle { width: min(200px, 56vw); }
    .mc-flip { --s: clamp(80px, 26vw, 104px); }
    .mc-bang { top: calc(clamp(80px, 26vw, 104px) / 2); }
    .mc-h { font-size: clamp(30px, 9.5vw, 40px); }
    .mc-medal { width: 120px; }
    .mc-ute { font-size: 28px; }
  }
  @media (prefers-reduced-motion: reduce) { .mc *, .mc *::after { animation-duration: .01s !important; animation-delay: 0s !important; } }
`;
document.head.append(css);

let M = null; // the open game on this phone
// the end card closes itself after a while; a new round (Ny runde) cancels that and starts a fresh card
let endT = 0;

// confetti and sparks: plain elements flung with the Web Animations API from a point
function fling(x, y, { n = 24, colors = ['#ff5a1f', '#ffd23f', '#fff3e3', '#ff6f9c', '#ff9a3d'], spread = 1, sparks = 0, up = true } = {}) {
  if (!M) return;
  const box = M.fx;
  for (let i = 0; i < n + sparks; i++) {
    const s = i >= n, el = document.createElement('i');
    if (s) el.className = 's'; else el.style.background = colors[i % colors.length];
    box.append(el);
    const a = (up ? -Math.PI / 2 : 0) + (Math.random() - 0.5) * Math.PI * (up ? 1.6 : 2);
    const v = (s ? 70 : 140) * spread * (0.5 + Math.random() * 0.7);
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v, fall = s ? 20 : 180 + Math.random() * 160, rot = (Math.random() - 0.5) * 900;
    const d = s ? 500 + Math.random() * 200 : 1300 + Math.random() * 700;
    el.animate([
      { transform: `translate(${x}px, ${y}px) rotate(0) scale(${s ? 1.4 : 1})`, opacity: 1 },
      { transform: `translate(${x + dx}px, ${y + dy}px) rotate(${rot / 2}deg) scale(1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${x + dx * 1.2}px, ${y + dy + fall}px) rotate(${rot}deg) scale(${s ? 0.2 : 1})`, opacity: 0 },
    ], { duration: d, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' }).onfinish = () => el.remove();
  }
}
// the middle of an element, in the fx layer's coordinates
const at = (el) => { if (!M || !el) return [0, 0]; const a = el.getBoundingClientRect(), b = M.fx.getBoundingClientRect(); return [a.left + a.width / 2 - b.left, a.top + a.height / 2 - b.top]; };

function open(m) {
  // a new lobby after a tournament: start clean, not on the old card
  if (M && m.phase === 'lobby' && (M.end || M.round)) close(true);
  if (!M) {
    window.vedWake?.('Merge Conflict');
    const root = document.createElement('div');
    root.className = 'ar mc';
    root.innerHTML = `<i class="mc-grid"></i><i class="mc-glow"></i><i class="mc-vig"></i><i class="mc-crop tl"></i><i class="mc-crop tr"></i><i class="mc-crop bl"></i><i class="mc-crop br"></i>
      <div class="mc-col"><div class="mc-head"><div class="ar-who"><div class="ar-eye">Merge Conflict</div><div class="ar-name"><span></span></div></div><div class="mc-chip"></div></div>
      <div class="mc-body"></div></div><div class="mc-fxl"></div>`;
    document.body.append(root);
    M = { root, body: root.querySelector('.mc-body'), chip: root.querySelector('.mc-chip'), fx: root.querySelector('.mc-fxl'), round: null, mine: null, out: false, timer: 0, end: false, later: [] };
    head();
  }
  if (m.phase === 'lobby') { M.out = false; lobby(); }
  send({ type: 'mjoin' });
  if (m.last) {
    const age = Number(m.age) || 0;
    if (m.last.type === 'mc-round') round({ ...m.last, left: Math.max(0, (m.last.left || 0) - age) });
    if (m.last.type === 'mc-result') result(m.last);
  }
}
function close(fast) {
  clearTimeout(endT); endT = 0;
  if (!M) return;
  window.vedWakeCancel?.();
  clearInterval(M.timer);
  M.later.forEach(clearTimeout);
  const r = M.root; M = null;
  if (fast) { r.remove(); return; }
  r.classList.add('out'); setTimeout(() => r.remove(), 500);
}
// the head: your name (once the phone has one), and a chip for the round or the final's score
function head(chip) {
  if (!M) return;
  M.root.querySelector('.ar-name span').textContent = myName() || 'Turnering';
  if (chip !== undefined && chip !== M.chip.innerHTML) {
    M.chip.innerHTML = chip;
    M.chip.classList.remove('mc-bump'); void M.chip.offsetWidth; M.chip.classList.add('mc-bump');
  }
}
const chipFor = (m, sa, sb) => (m.final ? `FINALE${sa != null ? ` · <b>${sa}–${sb}</b>` : ''}` : `RUNDE <b>${m.r}</b>/${m.of}`);
const set = (html, tone = '') => {
  if (!M) return;
  M.later.forEach(clearTimeout); M.later = [];
  M.body.innerHTML = html; M.root.dataset.tone = tone; M.body.scrollTop = 0; head();
};
const info = (h, p, extra = '') => `<div class="mc-center mc-in">${cycle()}<h2 class="mc-h">${h}</h2><p class="mc-p">${p}</p>${extra}</div>`;

function lobby() {
  head('');
  set(info('Du er med.', 'Vinnerne går videre. Finalen er best av tre.', '<span class="mc-wait"><i></i>Venter på start</span>'));
}

// ---------- a round ----------
// the clock ticks with a pop each second; the last three go pink, the ring throbs and the phone taps
function tick(left, el, ring) {
  clearInterval(M.timer);
  const end = Date.now() + left;
  let shown = -1;
  const show = () => {
    const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    if (s !== shown && el) {
      shown = s;
      el.textContent = String(s);
      el.classList.remove('mc-tk'); void el.offsetWidth; el.classList.add('mc-tk');
      if (ring) {
        const hot = s > 0 && s <= 3;
        ring.classList.remove('mc-hot');
        if (hot) { void ring.offsetWidth; ring.classList.add('mc-hot'); buzz(12); }
      }
    }
    if (s <= 0) clearInterval(M.timer);
  };
  show(); M.timer = setInterval(show, 100);
}
function round(m) {
  if (!M) return;
  M.round = m;
  const mt = (m.m || []).find((x) => x[1] === meId || x[2] === meId);
  if (mt) {
    const [mid, a, , an, bn, sa, sb] = mt, iA = a === meId, opp = iA ? bn : an;
    M.mine = { mid, iA };
    head(chipFor(m, iA ? sa : sb, iA ? sb : sa));
    const dur = Math.max(0, m.left || 0);
    set(`<div class="mc-match mc-in">
        <div class="mc-ring" style="--t:${dur}ms"><svg viewBox="0 0 92 92"><circle class="mc-bg" cx="46" cy="46" r="42"/><circle class="mc-fg" cx="46" cy="46" r="42"/></svg><b></b></div>
        <span class="mc-eye">Mot</span><h2 class="mc-h mc-opp">${esc(opp)}</h2></div>
      <p class="mc-hint">Velg et trekk.</p>
      <div class="mc-moves">${KINDS.map((k) => `<button class="mc-move" data-k="${k}" style="--mc:${COLOR[k]}"><span class="mc-tag">VALGT</span>${icon(k)}<b>${NAME[k]}</b><small>slår ${NAME[BEATS[k]]}</small></button>`).join('')}</div>`);
    const moves = M.body.querySelector('.mc-moves'), hint = M.body.querySelector('.mc-hint');
    moves.querySelectorAll('.mc-move').forEach((b) => {
      // the key goes down under the thumb at once (also where :active is slow to show)
      b.addEventListener('pointerdown', () => b.classList.add('mc-down'));
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => b.addEventListener(e, () => b.classList.remove('mc-down')));
      b.addEventListener('click', () => {
        const was = b.classList.contains('mc-on');
        moves.classList.add('mc-chosen');
        moves.querySelectorAll('.mc-move').forEach((x) => x.classList.toggle('mc-on', x === b));
        if (!was) { b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
        hint.textContent = `${NAME[b.dataset.k]} er valgt. Du kan bytte til tiden går ut.`;
        hint.classList.add('mc-ok');
        const [x, y] = at(b.querySelector('.mc-ic'));
        fling(x, y, { n: 0, sparks: 8, spread: 0.8 });
        send({ type: 'mpick', k: b.dataset.k }); buzz(14);
      });
    });
    tick(dur, M.body.querySelector('.mc-ring b'), M.body.querySelector('.mc-ring'));
    buzz([30, 40, 30]);
    return;
  }
  M.mine = null;
  head(chipFor(m));
  if (m.bye === meId) { set(info('Du står over.', 'Oddetall på banen. Du er videre til neste runde.')); return; }
  // out, or joined too late: watch the TV
  set(M.out ? info('Du er ute.', 'Se resten av turneringen på TV-en.') : info('Turneringen er i gang.', 'Se kampene på TV-en. Du er med i neste.'), M.out ? 'lose' : '');
}

// ---------- the reveal ----------
// what the winning move does to the losing one, as on the TV
function hurt(winner) {
  if (winner === 'test') return { cls: '', fx: '<g class="mc-fx"><circle r="23" fill="#ff6f9c" stroke="#1a120c" stroke-width="2.6"/><circle r="21.6" fill="url(#mc-gloss)"/><text y="6" text-anchor="middle" font-family="Space Mono, monospace" font-weight="700" font-size="15" fill="#fff3e3" stroke="#1a120c" stroke-width="3" paint-order="stroke" transform="rotate(-14)">BUG</text></g>' };
  if (winner === 'refac') return { cls: '', fx: '<g class="mc-fx"><circle r="23" fill="#ff6f9c" stroke="#1a120c" stroke-width="2.6"/><circle r="21.6" fill="url(#mc-gloss)"/><path d="M-9 -9 L9 9 M9 -9 L-9 9" stroke="#1a120c" stroke-width="4.4" stroke-linecap="round"/></g>' };
  return { cls: 'mc-spun', fx: '' }; // implement: the refactor arrows spin out
}
function result(m) {
  if (!M) return;
  clearInterval(M.timer);
  const r = M.mine && (m.res || []).find((x) => x[0] === M.mine.mid);
  if (!r) return;
  const [, pa, pb, w, sa, sb, done] = r, iA = M.mine.iA, mine = iA ? pa : pb, theirs = iA ? pb : pa;
  const won = w === (iA ? 0 : 1), draw = w < 0;
  const opp = (M.round?.m || []).find((x) => x[0] === M.mine.mid)?.[iA ? 4 : 3] || 'Motstander';
  const loserHurt = hurt(won ? mine : theirs);
  const side = (k, who, me, state) => {
    const h = state === 'lose' ? loserHurt : { cls: '', fx: '' };
    const cls = { win: 'mc-won', lose: 'mc-lost', draw: 'mc-tie' }[state];
    return `<div class="mc-side ${me ? 'mc-me mc-l' : 'mc-r'}"><span class="mc-flip"><i class="mc-shadow"></i><span class="mc-card">
      <span class="mc-face">${back()}</span><span class="mc-face mc-front">${icon(k, `${cls} ${h.cls}`, h.fx)}</span></span></span><span class="mc-who">${esc(who)}</span></div>`;
  };
  const st = (mineSide) => (draw ? 'draw' : (won === mineSide ? 'win' : 'lose'));
  const out = done && !won && !draw;
  const h = draw ? 'Uavgjort.' : won ? (done ? (m.final ? 'Du vant finalen.' : 'Du er videre.') : 'Du tok den.') : (done ? 'Du er ute.' : 'Den tok de.');
  const p = draw ? 'Begge valgte det samme. Nytt valg om et øyeblikk.' : won ? `${NAME[mine]} slår ${NAME[theirs]}.` : `${NAME[theirs]} slår ${NAME[mine]}.`;
  const hcls = won && !draw ? 'mc-gold' : draw ? 'mc-tie-h' : '';
  set(`<div class="mc-center"><div class="mc-duel">${side(mine, 'Du', true, st(true))}<span class="mc-vsx">MOT</span>${side(theirs, opp, false, st(false))}<i class="mc-bang"></i>${out ? '<span class="mc-ute">UTE</span>' : ''}</div>
    <div class="mc-verdict"><h2 class="mc-h ${hcls}">${h}</h2><p class="mc-p">${p}</p></div></div>`, '');
  if (done && !won) M.out = true;
  // the clash: sparks from the middle and a tap; then the verdict lands
  const duel = M.body.querySelector('.mc-duel');
  later(1020, () => { const [x, y] = at(M.body.querySelector('.mc-bang')); fling(x, y, { n: 0, sparks: 16, spread: 1.3, up: false }); buzz(25); });
  later(1450, () => {
    if (!M) return;
    if (m.final) head(chipFor(m, iA ? sa : sb, iA ? sb : sa));
    M.root.dataset.tone = draw ? '' : won ? 'win' : out ? 'out' : 'lose';
    if (won && !draw) {
      const [x, y] = at(M.body.querySelector('.mc-verdict .mc-h'));
      fling(x, y, { n: done ? (m.final ? 60 : 34) : 18, spread: done ? 1.5 : 1.1, sparks: 6 });
      if (done && m.final) later(500, () => { const [x2, y2] = at(duel); fling(x2, y2, { n: 40, spread: 1.6 }); });
    }
    buzz(won ? [40, 40, 90] : draw ? 30 : 120);
  });
  if (out) later(1930, () => { const [x, y] = at(M.body.querySelector('.mc-ute')); fling(x, y, { n: 14, colors: ['#ff6f9c', '#fff3e3', '#ff5a1f'], spread: 0.9 }); buzz([60, 40, 160]); });
}
function end(m) {
  if (!M) return;
  if (!m.name) return close();   // the talk closed it mid-tournament
  M.end = true;
  clearInterval(M.timer);
  const me = m.winner && m.winner === meId;
  const mine = (m.ranks || []).find((x) => x[0] === meId);
  // the place: 0 = won, out in the final = 2nd, out in the semi-final = 3rd
  const of = Number(m.of) || 0, outR = mine ? mine[1] : -1;
  const place = me || outR === 0 ? 1 : outR > 0 && outR === of ? 2 : outR > 0 && of > 1 && outR === of - 1 ? 3 : 0;
  head('');
  const MEDAL = { 1: ['mc-gold', '#ffd23f', '1. PLASS'], 2: ['mc-silver', '#dfe3ee', '2. PLASS'], 3: ['mc-bronze', '#e08a4c', '3. PLASS'] };
  let top;
  if (place) {
    const [grad, col, lab] = MEDAL[place];
    top = `<span class="mc-medal"><span class="mc-medal-wrap"><svg viewBox="0 0 150 196" aria-hidden="true">
        <path d="M42 0 H72 L84 82 H54 Z" fill="#ff5a1f" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M108 0 H78 L66 82 H96 Z" fill="#c2410c" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M50 0 H64 L74 68" fill="none" stroke="#ffd23f" stroke-width="4" opacity=".7"/>
        <circle cx="75" cy="138" r="54" fill="${INK}"/><circle cx="75" cy="134" r="54" fill="url(#${grad})" stroke="${INK}" stroke-width="4"/>
        <circle cx="75" cy="134" r="40" fill="none" stroke="rgba(26,18,12,.3)" stroke-width="3"/>
        <text x="75" y="154" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="54" fill="${INK}" opacity=".78">${place}</text>
        <ellipse cx="58" cy="108" rx="20" ry="11" fill="#fff" opacity=".45" transform="rotate(-30 58 108)"/></svg></span></span>
      <span class="mc-place" style="--pc:${col}">${lab}</span>`;
  } else {
    top = `<span class="mc-mergew"><svg class="mc-merge" viewBox="0 0 150 90" aria-hidden="true"><path class="mc-br" d="M14 18 C60 18 70 45 96 45"/><path class="mc-br" d="M14 72 C60 72 70 45 96 45"/><path class="mc-main" d="M96 45 H140"/>
      <circle cx="14" cy="18" r="8" fill="#c9a6ff" stroke="#1a120c" stroke-width="3"/><circle cx="14" cy="72" r="8" fill="#8fe3a2" stroke="#1a120c" stroke-width="3"/><circle cx="96" cy="45" r="11" fill="#ffd23f" stroke="#1a120c" stroke-width="3"/></svg></span>`;
  }
  const far = !me && outR > 0 ? `Du røk ut i runde ${outR} av ${of}.` : '';
  set(`<div class="mc-center mc-in">${top}<span class="mc-eye">Merget til main</span>
    <h2 class="mc-h">${me ? '<span class="mc-gold">Du vant.</span>' : `<span class="mc-gold">${esc(m.name)}</span> vant.`}</h2>
    ${far ? `<p class="mc-p">${far}</p>` : ''}<span class="mc-wait"><i></i>Se opp på skjermen</span></div>`, me ? 'win' : '');
  if (place) {
    later(520, () => { const [x, y] = at(M.body.querySelector('.mc-medal svg')); fling(x, y + 30, { n: place === 1 ? 60 : 30, spread: place === 1 ? 1.7 : 1.2, sparks: 10 }); });
    if (place === 1) later(1300, () => { const [x, y] = at(M.body.querySelector('.mc-h')); fling(x, y, { n: 40, spread: 1.5 }); });
  }
  if (me) buzz([80, 60, 80, 60, 300]); else if (place) buzz([50, 50, 120]);
  endT = setTimeout(() => close(), 10000);
}

// ---------- messages ----------
const handle = (m) => {
  if (!m?.type) return;
  if (m.type === 'mc') open(m);
  if (m.type === 'mc-round') { if (!M) open({ phase: 'play' }); round(m); }
  if (m.type === 'mc-result') result(m);
  if (m.type === 'mc-end') end(m);
  if (m.type === 'room-reset' || m.type === 'reset') close(true);
};
const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  handle(m);
  if (m.type === 'me' && m.me) head();
  if (m.type === 'state' && m.game?.type === 'mc') handle(m.game);
};
if (window.vedGameNow?.type === 'mc') handle(window.vedGameNow);
