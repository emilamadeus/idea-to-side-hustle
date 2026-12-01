// "Din kveld": at the end of the talk every phone gets a card about its own evening, from what this
// phone actually did (the relay keeps it as it happens). Only the lines that apply are shown; the
// last one is the tip they picked for tomorrow. Closing it shows the rest screen (and the question
// form); it stays closed after a reload. It sits above everything, a game's end card too.
//   relay → { type: 'recap', facts } · state.recap (a phone that reloads)
const THEME = { skog: 'Skog', nordisk: 'Nordisk', rask: 'Rask', peis: 'Peis' };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const store = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} } };

const css = document.createElement('style');
css.textContent = `
  .rc { position: fixed; inset: 0; z-index: 36; /* above a game's end card: the evening is the last word */ overflow: auto; color: #fff3e3; background: #16100b; font-family: 'Bricolage Grotesque', system-ui, sans-serif;
    padding: calc(22px + env(safe-area-inset-top)) 22px calc(22px + env(safe-area-inset-bottom)); animation: rc-in .6s cubic-bezier(.2,.8,.2,1) both; }
  .rc.out { transition: opacity .4s; opacity: 0; }
  @keyframes rc-in { from { opacity: 0; transform: translateY(16px); } }
  .rc::before { content: ''; position: fixed; inset: 0; pointer-events: none;
    background-image: linear-gradient(rgba(255,160,80,.07) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(255,160,80,.07) 1.5px, transparent 1.5px);
    background-size: 80px 80px; background-position: center; -webkit-mask-image: radial-gradient(120% 80% at 50% 30%, #000 30%, transparent 85%); mask-image: radial-gradient(120% 80% at 50% 30%, #000 30%, transparent 85%); }
  .rc > div { position: relative; max-width: 420px; margin: 0 auto; display: grid; gap: 18px; }
  .rc-eye { font: 700 11px 'Space Mono', monospace; letter-spacing: .22em; text-transform: uppercase; color: #ff5a1f; display: flex; align-items: center; gap: 10px; }
  .rc-eye::before { content: ''; width: 22px; height: 2px; background: currentColor; }
  .rc h2 { margin: -8px 0 0; font-weight: 800; font-size: clamp(40px, 12vw, 58px); line-height: .95; letter-spacing: -.045em; overflow-wrap: anywhere; }
  .rc-sub { margin: -6px 0 0; font: 700 12px 'Space Mono', monospace; letter-spacing: .14em; text-transform: uppercase; color: #c9ad92; }
  .rc ul { list-style: none; margin: 0; padding: 0; display: grid; border-top: 2px solid rgba(255,190,120,.3); }
  .rc li { display: grid; grid-template-columns: 30px 1fr; gap: 10px; align-items: baseline; padding: 12px 2px; border-bottom: 2px solid rgba(255,190,120,.14); font-size: 17px; line-height: 1.3; color: #dcc4a6;
    animation: rc-in .5s cubic-bezier(.2,.8,.2,1) both; }
  .rc li > span:first-child { text-align: center; font-size: 18px; }
  .rc li b { color: #fff3e3; }
  .rc-tip { padding: 16px 18px; border-radius: 16px; background: #241a13; box-shadow: inset 0 0 0 2px #ffd23f; }
  .rc-tip small { display: block; font: 700 11px 'Space Mono', monospace; letter-spacing: .18em; color: #ffd23f; margin-bottom: 6px; }
  .rc-tip b { font-size: 20px; line-height: 1.2; }
  .rc-medals { display: flex; flex-wrap: wrap; gap: 8px; }
  .rc-medals span { display: inline-flex; align-items: center; gap: 7px; padding: 7px 12px; border-radius: 99px; background: #ffd23f; color: #1a120c; font-weight: 800; font-size: 15px; box-shadow: 0 0 0 2px #1a120c; }
  .rc-close { justify-self: center; border: 1.5px solid rgba(255,190,120,.35); background: rgba(36,26,19,.8); color: #dcc4a6; border-radius: 99px; padding: 12px 22px;
    font: 700 15px 'Bricolage Grotesque', sans-serif; cursor: pointer; touch-action: manipulation; }
`;
document.head.append(css);

let el = null;

// the evening as sentences: only what this phone actually did
function lines(f) {
  const out = [];
  const add = (icon, html) => out.push(`<li><span>${icon}</span><span>${html}</span></li>`);
  if (f.vote) add('🎨', `Du stemte på <b>${THEME[f.vote] || f.vote}</b>.${f.theme && f.theme !== f.vote ? ` Salen valgte ${THEME[f.theme] || f.theme}.` : ' Den vant.'}`);
  if (f.chops) add('🪓', `Du hogg <b>${f.chops}</b> ${f.chops === 1 ? 'gang' : 'ganger'} i finalen om designet.`);
  if (f.price) add('🏷️', `Du satte prisen til <b>${f.price} kr</b>. Salen landet på ${f.roomPrice} kr.`);
  if (f.orders) add('🪵', `Du bestilte <b>${f.orders.sacks} ${f.orders.sacks === 1 ? 'sekk' : 'sekker'}</b> ved${f.orders.sted ? ` til ${esc(f.orders.sted)}` : ''}.`);
  if (f.healMs) add('🔍', `Du fant feilen på <b>${(f.healMs / 1000).toFixed(1).replace('.', ',')} s</b>.`);
  if (f.trust) add('👍', 'Du stolte på AI-en: 👍 til «Alt fungerer».');
  if (f.arena) add('🎯', f.arena.rank === 1 ? '<b>Du vant arenaen.</b>' : `<b>${f.arena.rank}. plass</b> av ${f.arena.total} i arenaen.`);
  if (f.tio) add('🪙', `<b>${f.tio.place}. plass</b> i Token.io, ${f.tio.score}k tokens.`);
  if (f.mc) add('⚔️', f.mc.out === 0 ? '<b>Du vant Merge Conflict.</b>' : `Merge Conflict: ute i <b>runde ${f.mc.out}</b> av ${f.mc.of}.`);
  return out;
}

function show(f) {
  if (!f || store.get('ved-recap-closed') === '1') return;
  el?.remove();
  el = document.createElement('div');
  el.className = 'rc';
  const ls = lines(f);
  el.innerHTML = `<div>
    <p class="rc-eye">Din kveld</p>
    <h2>${esc(f.name || 'Gjest')}</h2>
    <p class="rc-sub">Nr. ${f.n} av ${f.total} i salen · 10.12.2026</p>
    ${f.awards?.length ? `<div class="rc-medals">${f.awards.map((t) => `<span>🏅 ${esc(t)}</span>`).join('')}</div>` : ''}
    ${ls.length ? `<ul>${ls.join('')}</ul>` : '<p class="rc-sub">Takk for at du var med.</p>'}
    ${f.pick ? `<div class="rc-tip"><small>I MORGEN PRØVER DU</small><b>${esc(f.pick)}</b></div>` : ''}
    <button class="rc-close" type="button">Lukk</button></div>`;
  el.querySelectorAll('li').forEach((li, i) => { li.style.animationDelay = `${0.15 + i * 0.07}s`; });
  el.querySelector('.rc-close').addEventListener('click', () => { store.set('ved-recap-closed', '1'); hide(); });
  document.body.append(el);
  try { navigator.vibrate?.([30, 50, 30]); } catch {}
}
function hide() {
  if (!el) return;
  const e = el; el = null;
  e.classList.add('out'); setTimeout(() => e.remove(), 450);
}

const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  if (m.type === 'recap') show(m.facts);
  if (m.type === 'state' && m.recap) show(m.recap);
  if (m.type === 'room-reset') { try { sessionStorage.removeItem('ved-recap-closed'); } catch {} hide(); }
};
if (window.vedRecapNow) show(window.vedRecapNow);
