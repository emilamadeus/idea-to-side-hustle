// Merge Conflict on the phone: a rock-paper-scissors tournament with three developer moves.
//   Implement beats Refactor · Test beats Implement · Refactor beats Test
// The talk (src/slides/merge.js) pairs, times and decides; the TV shows every match. Here:
//   lobby          you are in; the rules drawn as a cycle; waiting for the start
//   your match     a countdown ring, the opponent, and three move cards in thumb reach (you may change)
//   sitting out    an odd count: one player waits a round and goes on
//   out / late     watch the TV
//   result         a duel: both moves, the TV's effect on the loser, and the verdict
//   end            the winner, merged to main, and how far you got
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
const BEATS = { impl: 'refac', test: 'impl', refac: 'test' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const myName = () => window.vedMeNow?.name || '';

// the three moves, as on the TV: a code block, a check, two turning arrows
const GLYPH = {
  impl: '<path d="M-6 -9 L-14 0 L-6 9 M6 -9 L14 0 L6 9 M3 -12 L-3 12" stroke-width="3.4"/>',
  test: '<path d="M-11 1 L-3 9 L12 -9" stroke-width="4.4"/>',
  refac: '<path d="M11 -4 A12 12 0 0 0 -11 -2 M-11 4 A12 12 0 0 0 11 2 M11 -11 L11 -3 L3 -3 M-11 11 L-11 3 L-3 3" stroke-width="3.6"/>',
};
const disc = (k) => `<circle r="23" fill="${COLOR[k]}" stroke="${INK}" stroke-width="2.6"/><g class="mc-gl" fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${GLYPH[k]}</g>`;
// an icon is a span (it animates) holding an svg (it never does)
const icon = (k, cls = '', extra = '') => `<span class="mc-ic ${cls}"><svg viewBox="-27 -27 54 54" aria-hidden="true">${disc(k)}${extra}</svg></span>`;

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
  const node = (k) => { const [x, y] = P[k], top = k === 'impl'; return `<g transform="translate(${x} ${y}) scale(1.2)">${disc(k)}</g><text x="${x}" y="${top ? y - 40 : y + 50}" class="mc-nm">${NAME[k]}</text>`; };
  return `<svg class="mc-cycle" viewBox="0 0 260 262" aria-label="Implement slår Refactor, Test slår Implement, Refactor slår Test">
    ${arrow('impl', 'refac')}${arrow('refac', 'test')}${arrow('test', 'impl')}${KINDS.map(node).join('')}</svg>`;
}

const css = document.createElement('style');
css.textContent = `
  .mc { --mc-line: rgba(255,190,120,.45); background: #16100b; gap: 0; }
  .mc > .mc-grid { position: absolute; inset: 0; pointer-events: none;
    background-image: linear-gradient(rgba(255,160,80,.08) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(255,160,80,.08) 1.5px, transparent 1.5px),
      linear-gradient(rgba(255,160,80,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,160,80,.035) 1px, transparent 1px);
    background-size: 80px 80px, 80px 80px, 16px 16px, 16px 16px; background-position: center;
    -webkit-mask-image: radial-gradient(120% 90% at 50% 50%, #000 30%, transparent 85%); mask-image: radial-gradient(120% 90% at 50% 50%, #000 30%, transparent 85%); }
  .mc > .mc-glow { position: absolute; inset: 0; pointer-events: none; transition: opacity .6s, background .6s;
    background: radial-gradient(70% 42% at 50% 46%, rgba(255,90,31,.15), transparent 70%); }
  .mc[data-tone=win] > .mc-glow { background: radial-gradient(75% 45% at 50% 42%, rgba(255,210,63,.24), transparent 70%); }
  .mc[data-tone=lose] > .mc-glow { opacity: .35; }
  .mc > .mc-crop { position: absolute; width: 18px; height: 18px; border: 0 solid var(--mc-line); pointer-events: none; }
  .mc > .mc-crop.tl { left: 10px; top: calc(10px + env(safe-area-inset-top)); border-width: 2px 0 0 2px; }
  .mc > .mc-crop.tr { right: 10px; top: calc(10px + env(safe-area-inset-top)); border-width: 2px 2px 0 0; }
  .mc > .mc-crop.bl { left: 10px; bottom: calc(10px + env(safe-area-inset-bottom)); border-width: 0 0 2px 2px; }
  .mc > .mc-crop.br { right: 10px; bottom: calc(10px + env(safe-area-inset-bottom)); border-width: 0 2px 2px 0; }
  .mc-col { position: relative; flex: 1; min-height: 0; width: 100%; max-width: 460px; margin: 0 auto; display: flex; flex-direction: column; }

  /* the head: who you are, and where the tournament is */
  .mc-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; padding: 6px 4px 0; }
  .mc-head .ar-who { min-width: 0; } .mc-head .ar-eye { white-space: nowrap; }
  .mc-head .ar-name { font-size: 22px; } .mc-head .ar-name span { overflow: hidden; text-overflow: ellipsis; }
  .mc-chip { flex: none; font: 700 12px 'Space Mono', monospace; letter-spacing: .14em; color: #fff3e3; padding: 7px 11px; border: 2px solid var(--mc-line); border-radius: 99px; background: rgba(22,16,11,.7); white-space: nowrap; }
  .mc-chip b { color: #ffd23f; }
  @media (max-width: 359px) { .mc-chip { font-size: 11px; letter-spacing: .08em; padding: 6px 9px; } .mc-head .ar-eye { letter-spacing: .14em; } }
  .mc-chip:empty { display: none; }
  .mc-body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 6px; margin: 0 -6px; overflow: auto; }

  .mc-ic { display: block; width: 48px; height: 48px; flex: none; }
  .mc-ic svg { display: block; width: 100%; height: 100%; overflow: visible; }

  /* type: three sizes, from the rest screen's scale */
  .mc-eye { font: 700 11px 'Space Mono', monospace; letter-spacing: .22em; text-transform: uppercase; color: #ff5a1f; }
  .mc-h { font-weight: 800; font-size: clamp(34px, 10.5vw, 46px); line-height: .98; letter-spacing: -.04em; margin: 0; overflow-wrap: anywhere; }
  .mc-p { font-size: 17px; line-height: 1.35; color: #dcc4a6; margin: 0; }
  .mc-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 14px; padding: 10px 4px; }
  .mc-in > * { animation: mc-up .55s cubic-bezier(.2,.8,.2,1) both; }
  .mc-in > :nth-child(2) { animation-delay: .06s; } .mc-in > :nth-child(3) { animation-delay: .12s; } .mc-in > :nth-child(4) { animation-delay: .18s; }
  @keyframes mc-up { from { opacity: 0; transform: translateY(14px); } }

  /* the rules as a cycle */
  .mc-cycle { width: min(250px, 66vw); height: auto; overflow: visible; margin-bottom: 4px; }
  .mc-cycle .mc-arc { fill: none; stroke: #d1b493; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; opacity: .8; }
  .mc-cycle .mc-sl { font: 700 10px 'Space Mono', monospace; letter-spacing: .12em; fill: #c9ad92; text-anchor: middle; text-transform: uppercase; }
  .mc-cycle .mc-nm { font: 800 15px 'Bricolage Grotesque', sans-serif; fill: #fff3e3; text-anchor: middle; }
  .mc-wait { display: inline-flex; align-items: center; gap: 10px; font: 700 12px 'Space Mono', monospace; letter-spacing: .18em; text-transform: uppercase; color: #c9ad92; }
  .mc-wait i { width: 8px; height: 8px; border-radius: 50%; background: #ffd23f; box-shadow: 0 0 10px #ffd23f; animation: mc-blink 1.6s ease-in-out infinite; }
  @keyframes mc-blink { 50% { opacity: .35; } }

  /* your match: the clock and the opponent in the middle, the moves at the bottom */
  .mc-match { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 12px; padding: 6px 4px; }
  .mc-ring { position: relative; width: 92px; height: 92px; }
  .mc-ring svg { width: 100%; height: 100%; transform: rotate(-90deg); overflow: visible; }
  .mc-ring circle { fill: none; stroke-width: 6; }
  .mc-ring .mc-bg { stroke: rgba(255,190,120,.16); }
  .mc-ring .mc-fg { stroke: #ffd23f; stroke-linecap: round; stroke-dasharray: 264; animation: mc-drain var(--t, 8s) linear forwards; filter: drop-shadow(0 0 6px rgba(255,210,63,.5)); }
  @keyframes mc-drain { to { stroke-dashoffset: 264; } }
  .mc-ring b { position: absolute; inset: 0; display: grid; place-items: center; font: 700 34px 'Space Mono', monospace; color: #fff3e3; letter-spacing: -.04em; }
  .mc-hint { font-size: 15px; color: #c9ad92; margin: 0 0 12px; text-align: center; }
  .mc-moves { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding-top: 14px; } /* room for the lifted card and its VALGT tag */
  .mc-move { -webkit-tap-highlight-color: transparent; position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px 6px 14px; border-radius: 20px; border: 0;
    color: #fff3e3; background: linear-gradient(180deg, #2a1f17, #1d1510); box-shadow: inset 0 0 0 2px rgba(255,190,120,.3), 0 14px 26px -16px #000; font-family: inherit; text-align: center;
    touch-action: manipulation; cursor: pointer; transition: transform .2s cubic-bezier(.3,1.5,.5,1), box-shadow .25s, opacity .25s; }
  .mc-move .mc-ic { width: clamp(48px, 15vw, 62px); height: clamp(48px, 15vw, 62px); }
  .mc-move b { font-size: clamp(15px, 4.5vw, 18px); font-weight: 800; letter-spacing: -.02em; }
  .mc-move small { font-size: 13px; color: #c9ad92; line-height: 1.2; }
  .mc-move:active { transform: scale(.96); }
  .mc-moves.mc-chosen .mc-move { opacity: .5; }
  .mc-moves.mc-chosen .mc-move.mc-on { opacity: 1; transform: translateY(-6px); box-shadow: inset 0 0 0 3px var(--mc), 0 0 30px -6px var(--mc), 0 18px 30px -16px #000; }
  .mc-move .mc-tag { position: absolute; top: -10px; left: 50%; transform: translateX(-50%); font: 700 10px 'Space Mono', monospace; letter-spacing: .16em; color: ${INK};
    background: var(--mc); padding: 3px 8px; border-radius: 99px; box-shadow: 0 0 0 2px ${INK}; opacity: 0; transition: opacity .2s; }
  .mc-move.mc-on .tag { opacity: 1; }

  /* the duel: your move against theirs */
  .mc-duel { display: flex; align-items: flex-start; justify-content: center; gap: 14px; width: 100%; }
  .mc-side { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 40%; min-width: 0; }
  .mc-side .mc-ic { width: clamp(96px, 30vw, 124px); height: clamp(96px, 30vw, 124px); position: relative; }
  .mc-side span.mc-who { font: 700 17px/1.15 'Bricolage Grotesque', sans-serif; color: #c9ad92; max-width: 100%; text-align: center; overflow-wrap: anywhere;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .mc-side.mc-me span.mc-who { color: #fff3e3; }
  .mc-vsx { align-self: center; margin-top: -24px; font: 700 12px 'Space Mono', monospace; letter-spacing: .16em; color: #c9ad92; }
  .mc-side.mc-l { animation: mc-in-l .45s cubic-bezier(.2,.8,.2,1) both; } .mc-side.mc-r { animation: mc-in-r .45s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes mc-in-l { from { opacity: 0; transform: translateX(-36px); } } @keyframes mc-in-r { from { opacity: 0; transform: translateX(36px); } }
  .mc-ic.mc-won { animation: mc-hit .5s .45s cubic-bezier(.3,1.8,.5,1) both; }
  .mc-ic.mc-won::after { content: ''; position: absolute; inset: -9px; border-radius: 50%; box-shadow: 0 0 0 3px #ffd23f, 0 0 34px 2px rgba(255,210,63,.55); animation: mc-fade .4s .6s both; }
  @keyframes mc-hit { 40% { transform: scale(1.14); } }
  @keyframes mc-fade { from { opacity: 0; } }
  .mc-ic.mc-lost { animation: mc-dim .5s .6s both; }
  @keyframes mc-dim { to { opacity: .42; } }
  .mc-ic.mc-spun { animation: mc-spin .9s .55s cubic-bezier(.5,0,.6,1) both; }
  @keyframes mc-spin { to { transform: rotate(540deg) scale(.62); opacity: .38; } }
  .mc-ic.mc-tie { animation: mc-shake .5s .45s both; }
  @keyframes mc-shake { 20%, 60% { transform: rotate(-9deg); } 40%, 80% { transform: rotate(9deg); } }
  .mc-ic .mc-fx { opacity: 0; animation: mc-show .25s .7s forwards; }
  @keyframes mc-show { to { opacity: 1; } }
  .mc-verdict { display: grid; gap: 10px; justify-items: center; margin-top: 18px; }
  .mc-verdict .mc-h.mc-won { color: #ffd23f; text-shadow: 0 0 28px rgba(255,190,60,.35); }

  /* the end: two branches merge into main */
  .mc-merge { width: 150px; height: auto; overflow: visible; }
  .mc-merge .mc-br { fill: none; stroke: #d1b493; stroke-width: 5; stroke-linecap: round; opacity: .7; }
  .mc-merge .mc-main { fill: none; stroke: #ffd23f; stroke-width: 6; stroke-linecap: round; }
  .mc-win-name { color: #ffd23f; text-shadow: 0 0 28px rgba(255,190,60,.35); }

  @media (max-height: 700px) {
    .mc-ring { width: 74px; height: 74px; } .mc-ring b { font-size: 28px; }
    .mc-move { padding: 14px 6px 11px; gap: 6px; }
    .mc-cycle { width: min(200px, 56vw); }
    .mc-side .mc-ic { width: clamp(80px, 26vw, 104px); height: clamp(80px, 26vw, 104px); }
    .mc-h { font-size: clamp(30px, 9.5vw, 40px); }
  }
  @media (prefers-reduced-motion: reduce) { .mc *, .mc *::after { animation-duration: .01s !important; animation-delay: 0s !important; } }
`;
document.head.append(css);

let M = null; // the open game on this phone
// the end card closes itself after a while; a new round (Ny runde) cancels that and starts a fresh card
let endT = 0;

function open(m) {
  // a new lobby after a tournament: start clean, not on the old card
  if (M && m.phase === 'lobby' && (M.end || M.round)) close(true);
  if (!M) {
    window.vedWake?.('Merge Conflict');
    const root = document.createElement('div');
    root.className = 'ar mc';
    root.innerHTML = `<i class="mc-grid"></i><i class="mc-glow"></i><i class="mc-crop tl"></i><i class="mc-crop tr"></i><i class="mc-crop bl"></i><i class="mc-crop br"></i>
      <div class="mc-col"><div class="mc-head"><div class="ar-who"><div class="ar-eye">Merge Conflict</div><div class="ar-name"><span></span></div></div><div class="mc-chip"></div></div>
      <div class="mc-body"></div></div>`;
    document.body.append(root);
    M = { root, body: root.querySelector('.mc-body'), chip: root.querySelector('.mc-chip'), round: null, mine: null, out: false, timer: 0, end: false };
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
  const r = M.root; M = null;
  if (fast) { r.remove(); return; }
  r.classList.add('out'); setTimeout(() => r.remove(), 500);
}
// the head: your name (once the phone has one), and a chip for the round or the final's score
function head(chip) {
  if (!M) return;
  M.root.querySelector('.ar-name span').textContent = myName() || 'Turnering';
  if (chip !== undefined) M.chip.innerHTML = chip;
}
const chipFor = (m, sa, sb) => (m.final ? `FINALE${sa != null ? ` · <b>${sa}–${sb}</b>` : ''}` : `RUNDE <b>${m.r}</b>/${m.of}`);
const set = (html, tone = '') => { if (!M) return; M.body.innerHTML = html; M.root.dataset.tone = tone; head(); };
const info = (h, p, extra = '') => `<div class="mc-center mc-in">${cycle()}<h2 class="mc-h">${h}</h2><p class="mc-p">${p}</p>${extra}</div>`;

function lobby() {
  head('');
  set(info('Du er med.', 'Vinnerne går videre. Finalen er best av tre.', '<span class="mc-wait"><i></i>Venter på start</span>'));
}

// ---------- a round ----------
function tick(left, el) {
  clearInterval(M.timer);
  const end = Date.now() + left;
  const show = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (el) el.textContent = String(s); if (s <= 0) clearInterval(M.timer); };
  show(); M.timer = setInterval(show, 200);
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
        <span class="mc-eye">Mot</span><h2 class="mc-h">${esc(opp)}</h2></div>
      <p class="mc-hint">Du kan bytte til tiden går ut.</p>
      <div class="mc-moves">${KINDS.map((k) => `<button class="mc-move" data-k="${k}" style="--mc:${COLOR[k]}"><span class="mc-tag">VALGT</span>${icon(k)}<b>${NAME[k]}</b><small>slår ${NAME[BEATS[k]]}</small></button>`).join('')}</div>`);
    const moves = M.body.querySelector('.mc-moves');
    moves.querySelectorAll('.mc-move').forEach((b) => b.addEventListener('click', () => {
      moves.classList.add('mc-chosen');
      moves.querySelectorAll('.mc-move').forEach((x) => x.classList.toggle('mc-on', x === b));
      send({ type: 'mpick', k: b.dataset.k }); buzz(12);
    }));
    tick(dur, M.body.querySelector('.mc-ring b'));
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
  if (winner === 'test') return { cls: '', fx: '<g class="mc-fx"><circle r="23" fill="#ff6f9c" stroke="#1a120c" stroke-width="2.6"/><text y="6" text-anchor="middle" font-family="Space Mono, monospace" font-weight="700" font-size="15" fill="#fff3e3" stroke="#1a120c" stroke-width="3" paint-order="stroke" transform="rotate(-14)">BUG</text></g>' };
  if (winner === 'refac') return { cls: '', fx: '<g class="mc-fx"><circle r="23" fill="#ff6f9c" stroke="#1a120c" stroke-width="2.6"/><path d="M-9 -9 L9 9 M9 -9 L-9 9" stroke="#1a120c" stroke-width="4.4" stroke-linecap="round"/></g>' };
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
  if (m.final) head(chipFor(m, iA ? sa : sb, iA ? sb : sa));
  const loserHurt = hurt(won ? mine : theirs);
  const side = (k, who, me, state) => {
    const h = state === 'lose' ? loserHurt : { cls: '', fx: '' };
    const cls = { win: 'mc-won', lose: 'mc-lost', draw: 'mc-tie' }[state];
    return `<div class="mc-side ${me ? 'mc-me mc-l' : 'mc-r'}">${icon(k, `${cls} ${h.cls}`, h.fx)}<span class="mc-who">${esc(who)}</span></div>`;
  };
  const st = (mineSide) => (draw ? 'draw' : (won === mineSide ? 'win' : 'lose'));
  const h = draw ? 'Uavgjort.' : won ? (done ? (m.final ? 'Du vant finalen.' : 'Du er videre.') : 'Du tok den.') : (done ? 'Du er ute.' : 'Den tok de.');
  const p = draw ? 'Begge valgte det samme. Nytt valg om et øyeblikk.' : won ? `${NAME[mine]} slår ${NAME[theirs]}.` : `${NAME[theirs]} slår ${NAME[mine]}.`;
  set(`<div class="mc-center"><div class="mc-duel">${side(mine, 'Du', true, st(true))}<span class="mc-vsx">MOT</span>${side(theirs, opp, false, st(false))}</div>
    <div class="mc-verdict mc-in"><h2 class="mc-h ${won && !draw ? 'mc-won' : ''}">${h}</h2><p class="mc-p">${p}</p></div></div>`, draw ? '' : won ? 'win' : 'lose');
  if (done && !won) M.out = true;
  buzz(won ? [40, 40, 90] : draw ? 30 : 120);
}
function end(m) {
  if (!M) return;
  if (!m.name) return close();   // the talk closed it mid-tournament
  M.end = true;
  clearInterval(M.timer);
  const me = m.winner && m.winner === meId;
  const mine = (m.ranks || []).find((x) => x[0] === meId);
  head('');
  const merge = `<svg class="mc-merge" viewBox="0 0 150 90" aria-hidden="true"><path class="mc-br" d="M14 18 C60 18 70 45 96 45"/><path class="mc-br" d="M14 72 C60 72 70 45 96 45"/><path class="mc-main" d="M96 45 H140"/>
    <circle cx="14" cy="18" r="8" fill="#c9a6ff" stroke="#1a120c" stroke-width="3"/><circle cx="14" cy="72" r="8" fill="#8fe3a2" stroke="#1a120c" stroke-width="3"/><circle cx="96" cy="45" r="11" fill="#ffd23f" stroke="#1a120c" stroke-width="3"/></svg>`;
  const far = mine && mine[1] > 0 ? `Du røk ut i runde ${mine[1]} av ${m.of}.` : '';
  set(`<div class="mc-center mc-in">${merge}<span class="mc-eye">Merget til main</span>
    <h2 class="mc-h">${me ? '<span class="mc-win-name">Du vant.</span>' : `<span class="mc-win-name">${esc(m.name)}</span> vant.`}</h2>
    ${far ? `<p class="mc-p">${far}</p>` : ''}<span class="mc-wait"><i></i>Se opp på skjermen</span></div>`, me ? 'win' : '');
  if (me) buzz([80, 60, 80, 60, 300]);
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
