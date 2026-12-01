// Merge Conflict on the phone: a rock-paper-scissors tournament with three developer moves.
//   Implement beats Refactor · Test beats Implement · Refactor beats Test
// The talk (src/slides/merge.js) pairs, times and decides; the TV shows every match. Here:
//   lobby     the rules, and you are in (the phone joins by itself)
//   your match   the opponent and three big moves; tap one before the time runs out (you may change)
//   sitting out  an odd count: one player waits a round and goes on
//   out / watching   a quiet card: watch the TV
//   result    your move against theirs; the end card shows the winner and how far you got
//   relay → { type: 'mc', phase, last, age } · mc-round · mc-result · mc-end      phone → mjoin · mpick { k }
// It reuses the arena's .ar styles (arena.js is loaded on the same page).
const send = (m) => window.vedSend?.(m);
const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const meId = (() => { try { return JSON.parse(localStorage.getItem('ved-voter') || '""').slice(0, 6); } catch { return ''; } })();
const INK = '#1a120c';
const KINDS = ['impl', 'test', 'refac'];
const NAME = { impl: 'Implement', test: 'Test', refac: 'Refactor' };
const COLOR = { impl: '#ffd23f', test: '#8fe3a2', refac: '#c9a6ff' };
const BEATS = { impl: 'refac', test: 'impl', refac: 'test' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// the three moves, as on the TV: a code block, a check, two turning arrows
const GLYPH = {
  impl: '<path d="M-6 -9 L-14 0 L-6 9 M6 -9 L14 0 L6 9 M3 -12 L-3 12" stroke-width="3.4"/>',
  test: '<path d="M-11 1 L-3 9 L12 -9" stroke-width="4.4"/>',
  refac: '<path d="M11 -4 A12 12 0 0 0 -11 -2 M-11 4 A12 12 0 0 0 11 2 M11 -11 L11 -3 L3 -3 M-11 11 L-11 3 L-3 3" stroke-width="3.6"/>',
};
const icon = (k, cls = '') => `<svg class="mc-ic ${cls}" viewBox="-26 -26 52 52"><circle r="23" fill="${COLOR[k]}" stroke="${INK}" stroke-width="2.6"/><g fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${GLYPH[k]}</g></svg>`;

const css = document.createElement('style');
css.textContent = `
  /* the padding (taken back by the margin) keeps the buttons' outline and shadow inside the scroll area */
  .mc-body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; overflow: auto; padding: 6px; margin: -6px; }
  .mc-ic { width: 40px; height: 40px; flex: none; overflow: visible; }
  .mc-rules { display: grid; gap: 10px; margin: 6px 0; }
  .mc-rules div { display: flex; align-items: center; gap: 12px; font-size: 18px; color: #c9ad92; }
  .mc-rules b { color: #fff3e3; }
  .mc-big { font-weight: 800; font-size: clamp(28px, 9vw, 40px); line-height: 1.02; letter-spacing: -.03em; margin: 4px 0 0; }
  .mc-sub { color: #c9ad92; font-size: 16px; margin: 0; }
  .mc-vs { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
  .mc-vs .mc-big { min-width: 0; overflow-wrap: anywhere; } /* a long name wraps instead of ending in … */
  .mc-vs .mc-time { margin-top: 6px; }
  .mc-time { font: 700 34px/1 'Space Mono', monospace; color: #ffd23f; flex: none; }
  .mc-score { font: 700 15px 'Space Mono', monospace; letter-spacing: .12em; color: #ff7a2f; }
  .mc-moves { display: grid; gap: 12px; margin-top: auto; }
  .mc-move { -webkit-tap-highlight-color: transparent; display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 18px; border: 0; text-align: left; color: #fff3e3;
    background: #241a13; box-shadow: 0 0 0 2.5px rgba(255,190,120,.35), 0 12px 26px -16px #000; font-family: inherit; touch-action: manipulation; transition: transform .1s, box-shadow .2s, background .2s; }
  .mc-move .mc-ic { width: 54px; height: 54px; }
  .mc-move b { display: block; font-size: 24px; font-weight: 800; letter-spacing: -.02em; }
  .mc-move small { display: block; font-size: 14px; color: #c9ad92; margin-top: 2px; }
  .mc-move:active { transform: scale(.97); }
  .mc-move.on { background: #3a2a1c; box-shadow: 0 0 0 3.5px var(--mc, #ffd23f), 0 0 26px -4px var(--mc, #ffd23f); }
  .mc-move.on small::after { content: ' · valgt'; color: #fff3e3; font-weight: 700; }
  .mc-duel { display: flex; align-items: center; justify-content: center; gap: 22px; margin: 14px 0 6px; }
  .mc-duel .mc-ic { width: 96px; height: 96px; }
  .mc-duel .lose { opacity: .4; filter: grayscale(.6); }
  .mc-duel .win { animation: mc-pop .5s cubic-bezier(.3,1.8,.5,1); }
  @keyframes mc-pop { from { transform: scale(.5); } }
  .mc-duel i { font: 700 15px 'Space Mono', monospace; color: #c9ad92; font-style: normal; }
  .mc-res { font-weight: 800; font-size: clamp(34px, 11vw, 50px); letter-spacing: -.04em; line-height: .95; margin: 0; }
  .mc-res.win { color: #ffd23f; } .mc-res.lose { color: #c9ad92; }
  /* short screens: smaller moves, so all three fit without scrolling */
  @media (max-height: 740px) {
    .mc-moves { gap: 9px; }
    .mc-move { padding: 10px 14px; gap: 12px; border-radius: 16px; }
    .mc-move .mc-ic { width: 42px; height: 42px; }
    .mc-move b { font-size: 20px; } .mc-move small { font-size: 13px; }
    .mc-big { font-size: clamp(24px, 8vw, 32px); }
  }
`;
document.head.append(css);

let M = null; // the open game on this phone

function open(m) {
  if (!M) {
    window.vedWake?.('Merge Conflict');
    const root = document.createElement('div');
    root.className = 'ar mc';
    root.innerHTML = `<div class="ar-top"><div class="ar-who"><div class="ar-eye">Merge Conflict</div><div class="ar-name"><span>Turnering</span></div></div></div><div class="mc-body"></div>`;
    document.body.append(root);
    M = { root, body: root.querySelector('.mc-body'), round: null, mine: null, out: false, timer: 0, end: false };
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
  if (!M) return;
  window.vedWakeCancel?.();
  clearInterval(M.timer);
  const r = M.root; M = null;
  if (fast) { r.remove(); return; }
  r.classList.add('out'); setTimeout(() => r.remove(), 500);
}
const set = (html) => { if (M) M.body.innerHTML = html; };
const rules = () => `<div class="mc-rules">${KINDS.map((k) => `<div>${icon(k)}<span><b>${NAME[k]}</b> slår ${NAME[BEATS[k]]}</span></div>`).join('')}</div>`;
function lobby() {
  set(`<p class="mc-big">Du er med.</p><p class="mc-sub">Vinnerne går videre. Finalen er best av tre.</p>${rules()}<p class="mc-sub">Venter på start.</p>`);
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
    const score = m.final ? `<div class="mc-score">FINALEN · ${iA ? sa : sb} – ${iA ? sb : sa} · BEST AV TRE</div>` : `<div class="mc-score">RUNDE ${m.r} AV ${m.of}</div>`;
    set(`${score}<div class="mc-vs"><p class="mc-big">mot ${esc(opp)}</p><span class="mc-time"></span></div>
      <div class="mc-moves">${KINDS.map((k) => `<button class="mc-move" data-k="${k}" style="--mc:${COLOR[k]}">${icon(k)}<span><b>${NAME[k]}</b><small>slår ${NAME[BEATS[k]]}</small></span></button>`).join('')}</div>`);
    M.body.querySelectorAll('.mc-move').forEach((b) => b.addEventListener('click', () => {
      M.body.querySelectorAll('.mc-move').forEach((x) => x.classList.toggle('on', x === b));
      send({ type: 'mpick', k: b.dataset.k }); buzz(12);
    }));
    tick(m.left, M.body.querySelector('.mc-time'));
    buzz([30, 40, 30]);
    return;
  }
  M.mine = null;
  if (m.bye === meId) { set(`<div class="mc-score">RUNDE ${m.r} AV ${m.of}</div><p class="mc-big">Du står over denne runden.</p><p class="mc-sub">Oddetall på banen. Du er videre.</p>${rules()}`); return; }
  // out, or joined too late: watch the TV
  set(`<div class="mc-score">${m.final ? 'FINALEN' : `RUNDE ${m.r} AV ${m.of}`}</div><p class="mc-big">${M.out ? 'Du er ute.' : 'Turneringen er i gang.'}</p>
    <p class="mc-sub">${M.out ? 'Se resten på TV-en.' : 'Se kampene på TV-en. Du er med i neste.'}</p>${rules()}`);
}

// ---------- the reveal ----------
function result(m) {
  if (!M) return;
  clearInterval(M.timer);
  const r = M.mine && (m.res || []).find((x) => x[0] === M.mine.mid);
  if (!r) return;
  const [, pa, pb, w, sa, sb, done] = r, iA = M.mine.iA, mine = iA ? pa : pb, theirs = iA ? pb : pa;
  const won = w === (iA ? 0 : 1), draw = w < 0;
  const head = draw ? '<p class="mc-res">Uavgjort.</p><p class="mc-sub">Velg igjen.</p>'
    : won ? `<p class="mc-res win">${done ? (m.final ? 'Du vant finalen.' : 'Du er videre.') : 'Du tok den.'}</p><p class="mc-sub">${NAME[mine]} slår ${NAME[theirs]}.</p>`
      : `<p class="mc-res lose">${done ? 'Du er ute.' : 'Den tok de.'}</p><p class="mc-sub">${NAME[theirs]} slår ${NAME[mine]}.</p>`;
  const score = m.final ? `<div class="mc-score">FINALEN · ${iA ? sa : sb} – ${iA ? sb : sa}</div>` : '';
  set(`${score}<div class="mc-duel">${icon(mine, draw ? '' : won ? 'win' : 'lose')}<i>mot</i>${icon(theirs, draw ? '' : won ? 'lose' : 'win')}</div>${head}`);
  if (done && !won) M.out = true;
  buzz(won ? [40, 40, 90] : draw ? 30 : 120);
}
function end(m) {
  if (!M) return;
  if (!m.name) return close();   // the talk closed it mid-tournament
  clearInterval(M.timer);
  const me = m.winner && m.winner === meId;
  const mine = (m.ranks || []).find((x) => x[0] === meId);
  const far = mine && mine[1] > 0 ? `<p class="mc-sub">Du røk ut i runde ${mine[1]} av ${m.of}.</p>` : '';
  set(`<div class="mc-score">MERGET TIL MAIN</div><p class="mc-res ${me ? 'win' : ''}">${me ? 'Du vant.' : `${esc(m.name)} vant.`}</p>${far}<p class="mc-sub">Se opp på skjermen.</p>`);
  if (me) buzz([80, 60, 80, 60, 300]);
  setTimeout(() => close(), 10000);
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
  if (m.type === 'state' && m.game?.type === 'mc') handle(m.game);
};
if (window.vedGameNow?.type === 'mc') handle(window.vedGameNow);
