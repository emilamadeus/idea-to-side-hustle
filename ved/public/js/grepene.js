// Grepene (ved.atladeus.com/grepene): the talk's tips as cards to keep. The cards come from
// js/tips.js (the talk's src/engine/tips.js, copied by npm run ved:sync), each with the sheet's
// picture from the phones' copy of the talk (/deck/thumbs/<slide>.jpg). A tap on a picture opens
// that sheet of the talk itself (/deck/?view=phone&open=<slide>).
// The evening ("Din kveld") shows on top when the talk delivered this phone its parcel: the order
// page keeps it in localStorage ('ved-kveld'); the tip picked on 47 takeaways is marked on its card.
// It needs nothing from the relay, so it works after the talk.
import { TIPS, STAGES_ORDER } from './tips.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const kveld = read('ved-kveld');
const stages = STAGES_ORDER.filter((s) => TIPS.some((t) => t.stage === s));
const slug = (s) => s.toLowerCase().replace(/[^a-zæøå0-9]+/g, '-');
const vibrate = (p) => { try { navigator.vibrate?.(p); } catch {} };

const ICON = {
  sheets: '<svg class="sheets" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-7A2.5 2.5 0 0 0 4 5.5v9A2.5 2.5 0 0 0 6.5 17H8"/></svg>',
  tick: '<svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>',
  play: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5l7 4.5-7 4.5z" fill="currentColor"/></svg>',
  pencil: '<svg viewBox="0 0 16 16" fill="none" stroke="#ff8fb1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 13.5l1-3.5 7.5-7.5 2.5 2.5-7.5 7.5zM9.5 4l2.5 2.5"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
};

// the premium layer, the same as the phones' page: lit glass cards on a slab, lettering with depth,
// glossy medals, springy entrances, and a pop when a prompt is copied
const css = document.createElement('style');
css.textContent = `
  h1 { background: linear-gradient(180deg, #fffaf0 0%, #ffeaa6 18%, #ffd23f 42%, #ff9a2e 60%, #ffc04a 76%, #ffe7a0 88%, #e2560f 100%); -webkit-background-clip: text; background-clip: text;
    color: transparent; -webkit-text-fill-color: transparent; padding: 0 .04em .06em 0;
    filter: drop-shadow(0 1px 0 rgba(255,250,230,.9)) drop-shadow(0 3px 0 #8a3208) drop-shadow(0 2px 0 #1a0d07) drop-shadow(0 0 26px rgba(255,120,40,.45)); }
  .card, .kveld { border: 0; background: linear-gradient(180deg, rgba(255,196,140,.12), #1d1510 120px);
    box-shadow: inset 0 1.5px 0 rgba(255,236,214,.3), 0 0 0 1.5px rgba(255,170,90,.3), 0 8px 0 -2px rgba(8,4,2,.75), 0 30px 50px -26px #000; }
  .card { transition: opacity .7s var(--ease), transform .8s cubic-bezier(.3,1.45,.5,1), box-shadow .3s; }
  .card:target, .card.flash { box-shadow: inset 0 1.5px 0 rgba(255,246,200,.5), 0 0 0 2.5px #ffd23f, 0 8px 0 -2px rgba(8,4,2,.75), 0 0 50px -8px rgba(255,210,63,.6); }
  .shot { box-shadow: inset 0 -1.5px 0 rgba(255,170,90,.25); }
  .prompt { box-shadow: inset 0 3px 10px rgba(0,0,0,.5); border-color: rgba(255,190,120,.12); }
  .copy { transition: background .2s, color .2s, transform .14s cubic-bezier(.3,1.45,.5,1); }
  .copy:active { transform: translateY(2px); }
  .copy.done { background: linear-gradient(180deg, rgba(143,227,162,.16), rgba(143,227,162,.04)); }
  .copy.done .tick { animation: gp-tick .45s cubic-bezier(.3,1.6,.5,1) both; }
  @keyframes gp-tick { from { transform: scale(.3) rotate(-30deg); } }
  .medals span { background: linear-gradient(180deg, #fff3b0, #ffd23f 50%, #f29a12); box-shadow: inset 0 1.5px 0 rgba(255,255,255,.7), 0 0 0 2px #1a120c, 0 3px 0 2px #1a120c, 0 8px 18px -6px rgba(255,190,40,.6);
    animation: gp-pop .55s cubic-bezier(.3,1.5,.5,1) both; }
  .medals span:nth-child(2) { animation-delay: .08s; } .medals span:nth-child(3) { animation-delay: .16s; }
  .medals i { background: radial-gradient(circle at 36% 30%, #fff6c0, #e8a93a 60%, #b8650b); }
  @keyframes gp-pop { from { transform: scale(.5); opacity: 0; } }
  .chosen { background: linear-gradient(180deg, rgba(255,230,140,.16), #241a13); box-shadow: inset 0 1.5px 0 rgba(255,246,200,.35), inset 0 0 0 2px #ffd23f, 0 5px 0 #0c0704; transition: transform .14s; }
  .chosen:active { transform: translateY(3px); }
  .stop.on i { background: radial-gradient(circle at 36% 30%, #fff6cf, #ffd23f 55%, #e88a0c); box-shadow: 0 0 0 5px rgba(255,210,63,.18), 0 0 14px rgba(255,210,63,.6); }
  .route-done { background: linear-gradient(180deg, #ffb25e, #ff5a1f); box-shadow: 0 0 10px rgba(255,90,31,.6); }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;
document.head.append(css);

// [what you fill in] stands out in the prompt; the copy keeps the brackets
const promptHtml = (p) => esc(p).replace(/\[([^\]]+)\]/g, '<mark>[$1]</mark>');

// the sheet numbers come from the talk's own order (the copy of the talk carries it)
let sheetOf = {};
const numbers = fetch('/deck/thumbs/index.json').then((r) => r.json()).then((ids) => { ids.forEach((id, i) => { sheetOf[id] = i + 1; }); }).catch(() => {});

// ---------- the evening ----------
function renderKveld() {
  if (!kveld) return;
  const THEME = { skog: 'Skog', nordisk: 'Nordisk enkel', rask: 'Rask levering', peis: 'Varm peis' };
  const dot = (c) => `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="${c}" stroke="#1a120c" stroke-width="2"/></svg>`;
  const ls = [];
  const add = (c, html) => ls.push(`<li>${dot(c)}<span>${html}</span></li>`);
  const f = kveld;
  if (f.vote) add('#a8d08d', `Du stemte på <b>${esc(THEME[f.vote] || f.vote)}</b>.${f.theme && f.theme !== f.vote ? ` Salen valgte ${esc(THEME[f.theme] || f.theme)}.` : ' Den vant.'}`);
  if (f.price) add('#ffd23f', `Du satte prisen til <b>${f.price} kr</b>. Salen landet på ${f.roomPrice} kr.`);
  if (f.orders) add('#c89a5b', `Du bestilte <b>${f.orders.sacks} ${f.orders.sacks === 1 ? 'sekk' : 'sekker'}</b> ved${f.orders.sted ? ` til ${esc(f.orders.sted)}` : ''}.`);
  if (f.healMs) add('#8fe3a2', `Du fant en feil på <b>${(f.healMs / 1000).toFixed(1).replace('.', ',')} s</b>.`);
  if (f.trust) add('#ff8fb1', 'Du stolte på AI-en da den sa «Alt fungerer».');
  if (f.arena) add('#7fd0ff', f.arena.rank === 1 ? '<b>Du vant arenaen.</b>' : `<b>${f.arena.rank}. plass</b> i arenaen.`);
  const picked = f.pick && TIPS.find((t) => t.tip === f.pick);
  $('#kveld').innerHTML = `<div class="kveld">
    <p class="eye">Din kveld</p>
    <h2>${esc(f.name || 'Gjest')}</h2>
    <p class="sub">Nr. ${f.n || '–'} av ${f.total || '–'} i salen</p>
    ${f.awards?.length ? `<div class="medals">${f.awards.map((a) => `<span><i></i>${esc(a)}</span>`).join('')}</div>` : ''}
    ${ls.length ? `<ul>${ls.join('')}</ul>` : ''}
    ${picked ? `<a class="chosen" href="#${picked.id}"><span><small>Grepet du valgte</small><b>${esc(picked.do || picked.tip)}</b></span>${ICON.arrow}</a>` : ''}
  </div>`;
}

// ---------- the cards ----------
function card(t) {
  const mine = kveld?.pick && kveld.pick === t.tip;
  return `<article class="card" id="${t.id}">
    ${mine ? '<span class="mine">Du valgte denne</span>' : ''}
    <button class="shot" type="button" data-slide="${t.slide}" aria-label="Se lysbildet fra foredraget">
      <img src="/deck/thumbs/${t.slide}.jpg" alt="" loading="lazy" decoding="async">
      <span class="ark" data-ark="${t.slide}"></span><span class="play">${ICON.play}Se sliden</span>
    </button>
    <div class="body">
      <h3>${esc(t.do || t.tip)}</h3>
      <p class="when"><span class="label">Når</span><span>${esc(t.when)}</span></p>
      ${t.prompt ? `<div class="prompt"><span class="label">Skriv</span><pre>${promptHtml(t.prompt)}</pre>
        <button class="copy" type="button" data-id="${t.id}">${ICON.sheets}${ICON.tick}<span>${t.copy ? 'Kopier hele prompten' : 'Kopier'}</span></button></div>` : ''}
      ${t.how ? `<p class="how">${ICON.pencil}<span>${esc(t.how)}</span></p>` : ''}
    </div>
  </article>`;
}
function render() {
  $('#count').textContent = `${TIPS.length} grep`;
  $('#cards').innerHTML = stages.map((s) => {
    const list = TIPS.filter((t) => t.stage === s);
    return `<section id="del-${slug(s)}" data-stage="${esc(s)}"><div class="stage"><h2>${esc(s)}</h2><span>${list.length} grep</span></div>${list.map(card).join('')}</section>`;
  }).join('');
  $('.stops').innerHTML = stages.map((s) => `<button class="stop" type="button" data-stage="${esc(s)}" aria-label="${esc(s)}"><i></i><span>${esc(s)}</span></button>`).join('');
  numbers.then(() => document.querySelectorAll('[data-ark]').forEach((el) => { const n = sheetOf[el.dataset.ark]; if (n) el.textContent = `Slide ${String(n).padStart(2, '0')}`; }));
}

// ---------- copy ----------
let toastT = 0;
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800);
}
async function copy(btn) {
  const t = TIPS.find((x) => x.id === btn.dataset.id);
  const text = t.copy || t.prompt; // the card shows the short version; the copy is the full prompt
  const label = (btn.dataset.label ||= btn.querySelector('span').textContent);
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    // older browsers: a hidden field and the copy command
    const a = document.createElement('textarea');
    a.value = text; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0';
    document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch {} a.remove();
  }
  if (!ok) { toast('Hold fingeren på teksten for å kopiere'); return; }
  vibrate(12);
  btn.classList.add('done'); btn.querySelector('span').textContent = 'Kopiert';
  toast(text.includes('[') ? 'Kopiert. Fyll inn det som står i klammer.' : 'Kopiert');
  clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove('done'); btn.querySelector('span').textContent = label; }, 2200);
}

// ---------- a sheet of the talk ----------
function openSheet(slide) {
  const s = document.createElement('div');
  s.className = 'sheet';
  s.innerHTML = `<iframe title="Sliden fra foredraget" src="/deck/?view=phone&open=${encodeURIComponent(slide)}"></iframe><button type="button">Lukk</button>`;
  s.querySelector('button').addEventListener('click', () => { s.remove(); document.documentElement.classList.remove('sheet-on'); });
  s.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.documentElement.classList.add('sheet-on');
  document.body.append(s);
}

// ---------- the route: lights the stage you are in, the truck follows the scroll ----------
function route() {
  const secs = [...document.querySelectorAll('section[data-stage]')];
  const stops = [...document.querySelectorAll('.stop')];
  const track = $('.route-track'), truck = $('.truck'), done = $('.route-done');
  const navH = () => $('.route').offsetHeight + 8;
  let raf = 0;
  const update = () => {
    raf = 0;
    const y = window.scrollY + navH() + window.innerHeight * 0.25;
    let k = 0;
    secs.forEach((s, i) => { if (s.offsetTop <= y) k = i; });
    // progress inside the current section, so the truck moves smoothly between stops
    const s = secs[k], next = secs[k + 1];
    const end = next ? next.offsetTop : s.offsetTop + s.offsetHeight;
    const frac = Math.max(0, Math.min(1, (y - s.offsetTop) / Math.max(1, end - s.offsetTop)));
    const atEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 4;
    const pos = atEnd ? secs.length - 1 : Math.min(secs.length - 1, k + (next ? frac : 0));
    const w = track.clientWidth - 16 - 4; // the line runs 8 px in from each side; stops are 20 px wide
    const x = 8 + 2 + (w * pos) / Math.max(1, secs.length - 1);
    truck.style.left = `${x}px`;
    done.style.width = `${x - 8}px`;
    const cur = atEnd ? secs.length - 1 : k; // the stage you are reading in; the truck itself moves on between stops
    stops.forEach((b, i) => { b.classList.toggle('past', i < cur); b.classList.toggle('on', i === cur); });
  };
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  window.addEventListener('resize', update);
  stops.forEach((b, i) => b.addEventListener('click', () => { secs[i].scrollIntoView({ behavior: 'smooth', block: 'start' }); vibrate(6); }));
  update();
}

// cards rise in as they come into view (once)
function reveal() {
  if (!('IntersectionObserver' in window)) { document.querySelectorAll('.card').forEach((c) => c.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.card').forEach((c) => io.observe(c));
}

// ---------- share ----------
async function share() {
  const data = { title: 'Grepene', text: 'Grepene fra «Fra idé til lansering, med AI».', url: `${location.origin}/grepene/` };
  if (navigator.share) { try { await navigator.share(data); } catch {} return; }
  try { await navigator.clipboard.writeText(data.url); toast('Lenken er kopiert'); } catch { toast(data.url); }
}

render();
renderKveld();
document.addEventListener('click', (e) => {
  const c = e.target.closest('.copy'); if (c) return copy(c);
  const s = e.target.closest('.shot'); if (s) return openSheet(s.dataset.slide);
});
$('#share').addEventListener('click', share);
route();
reveal();
// a link to one tip (#interview) lands on it and lights it for a moment
if (location.hash) {
  const t = document.getElementById(location.hash.slice(1));
  if (t?.classList.contains('card')) { t.classList.add('in', 'flash'); setTimeout(() => t.classList.remove('flash'), 2400); }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.chosen'); if (!a) return;
  const t = document.getElementById(a.getAttribute('href').slice(1));
  if (t) { e.preventDefault(); t.classList.add('in', 'flash'); t.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => t.classList.remove('flash'), 2400); }
});
