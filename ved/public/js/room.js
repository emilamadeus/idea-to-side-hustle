// The room on the phone: joining (with a first name), the watchdog shift, the finale light-up
// and the evening's awards. Messages come through window.vedHook (chained after js/vote.js).
const $ = (s, r = document) => r.querySelector(s);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
const ACC = { skog: '#a8d08d', nordisk: '#d2693a', rask: '#ffd23f', peis: '#ff7a2f' };
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
const send = (m) => window.vedSend?.(m);

const css = document.createElement('style');
css.textContent = `
  .room-join, .room-alert, .room-award { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: 24px;
    background: rgba(12, 7, 4, .86); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); animation: r-in .4s var(--ease, ease) both; color: #fff3e3; text-align: center; }
  @keyframes r-in { from { opacity: 0; } }
  .room-card { width: min(380px, 100%); padding: 28px 24px; animation: r-card .6s var(--spring) both; }
  @keyframes r-card { from { transform: translateY(40px) scale(.94); opacity: 0; } }
  .room-card h2 { font: 800 31px/1.08 var(--font-display); letter-spacing: -.03em; margin: 8px 0 8px; padding: 0 .04em .06em; }
  .room-card p { color: #d9c6b0; font-size: 15px; }
  .room-eye { font: 700 12px var(--font-mono); letter-spacing: .2em; text-transform: uppercase; color: #ff7a2f; }
  .room-card input { width: 100%; margin: 18px 0 12px; padding: 16px 18px; border-radius: 16px; border: 1.5px solid rgba(255,228,200,.18); background: rgba(0,0,0,.38);
    color: #fff3e3; font: 700 18px var(--font-display); outline: none; text-align: center; box-shadow: inset 0 3px 8px rgba(0,0,0,.45), 0 1px 0 rgba(255,236,214,.08); transition: border-color .2s, box-shadow .2s; }
  .room-card input:focus { border-color: #ff7a2f; box-shadow: inset 0 3px 8px rgba(0,0,0,.45), 0 0 0 4px rgba(255,122,47,.18); }
  .room-go { width: 100%; margin-top: 4px; }
  /* where you follow from: in the room (the default) or on the network */
  .room-where { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 0 0 18px; padding: 5px; border-radius: 16px; background: rgba(0,0,0,.38); border: 1px solid rgba(255,228,200,.12); box-shadow: inset 0 2px 6px rgba(0,0,0,.45); }
  .room-where button { min-height: 44px; border: 0; border-radius: 12px; background: none; color: #a8917a; font: 700 15px var(--font-display); cursor: pointer; transition: background .25s, color .25s, transform .3s var(--spring), box-shadow .25s; }
  .room-where button.on { background: linear-gradient(180deg, #fffaf2, #f1dcc2); color: #1a0d07; box-shadow: inset 0 1.5px 0 #fff, 0 3px 0 #8a6a4a, 0 6px 14px -4px rgba(0,0,0,.6); transform: translateY(-1px); }
  .room-skip { margin-top: 12px; background: none; border: 0; color: #9c8670; font: 600 14px var(--font-display); cursor: pointer; }
  .room-me { display: grid; place-items: center; gap: 14px; }
  /* joining: you leave the phone as your dot, up off the top, and land in the TV's ring */
  .room-launch { position: fixed; inset: 0; z-index: 31; pointer-events: none; display: grid; place-items: center; }
  .room-launch .me { display: grid; place-items: center; gap: 14px; will-change: transform; }
  .room-launch .dot { width: 56px; height: 56px; border-radius: 50%; background: radial-gradient(circle at 36% 30%, #fff 0, var(--c, #fff3e3) 45%, color-mix(in srgb, var(--c, #fff3e3) 65%, #000) 100%); border: 3px solid #1a120c;
    box-shadow: 0 0 0 10px color-mix(in srgb, var(--c, #fff3e3) 22%, transparent), 0 0 60px 14px var(--c, #fff3e3); transition: background .3s, box-shadow .3s; }
  .room-launch b { font: 800 30px var(--font-display); letter-spacing: -.02em; color: var(--c, #fff3e3); transition: color .3s; }
  .room-launch .trail { position: absolute; left: 50%; top: 50%; width: 10px; height: 10px; margin: -5px; border-radius: 50%; background: var(--c, #fff3e3); }
  .room-dot { width: 64px; height: 64px; border-radius: 50%; background: radial-gradient(circle at 36% 30%, #fff 0, color-mix(in srgb, var(--c) 55%, #fff) 14%, var(--c) 48%, color-mix(in srgb, var(--c) 60%, #000) 100%);
    box-shadow: inset 0 -4px 0 rgba(0,0,0,.2), 0 0 0 3px #1a120c, 0 0 0 9px rgba(255,255,255,.06), 0 0 50px 10px var(--c); animation: vd-pop .6s var(--spring) both, r-pulse 1.8s .6s ease-in-out infinite; }
  @keyframes r-pulse { 50% { transform: scale(1.12); } }

  .room-shift { position: fixed; left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 15; max-width: 440px; margin: 0 auto;
    display: flex; align-items: center; gap: 12px; padding: 13px 16px; border-radius: 18px; background: linear-gradient(180deg, rgba(160,240,180,.12), rgba(20, 14, 10, .94) 60%);
    box-shadow: inset 0 1.5px 0 rgba(220,255,230,.3), 0 0 0 1.5px rgba(143,227,162,.4), 0 6px 0 -1px rgba(4,8,5,.7), 0 18px 34px -12px #000;
    color: #fff3e3; font: 600 14px var(--font-display); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); animation: r-up .6s var(--spring) both; }
  @keyframes r-up { from { transform: translateY(30px); opacity: 0; } }
  .room-shift i { width: 10px; height: 10px; border-radius: 50%; background: #8fe3a2; box-shadow: 0 0 12px #8fe3a2; animation: r-pulse 1.6s infinite; flex: none; }
  .room-shift b { font-weight: 800; }
  .room-alert { background: radial-gradient(circle at 50% 40%, rgba(255,60,60,.35), rgba(20,4,4,.94) 70%); animation: r-in .2s both, r-flash 1s ease-in-out infinite; }
  @keyframes r-flash { 50% { background-color: rgba(255,40,40,.12); } }
  .room-alert .room-card { --rim: #ff6f6f; animation: r-card .5s var(--spring) both, r-shake .5s .5s; }
  @keyframes r-shake { 20%, 60% { transform: translateX(-6px) rotate(-.6deg); } 40%, 80% { transform: translateX(6px) rotate(.6deg); } }
  .room-alert h2 { color: #ffd2d2; }
  .room-alert .room-go { margin-top: 18px; font-size: 22px; min-height: 68px; }

  .room-light { position: fixed; inset: 0; z-index: 40; background: #000; opacity: 0; transition: opacity .25s; pointer-events: auto; overflow: hidden; }
  .room-light.on { opacity: 1; }
  .room-light .bg { position: absolute; inset: 0; }
  .room-light canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .room-awards { list-style: none; margin: 6px 0 14px; padding: 0; display: grid; gap: 8px; }
  .room-awards li { font: 800 26px/1.1 'Bricolage Grotesque', system-ui, sans-serif; letter-spacing: -.02em; color: #fff3e3; animation: vd-rise .6s var(--spring) both; }
  .room-awards li:nth-child(1) { animation-delay: .5s; } .room-awards li:nth-child(2) { animation-delay: .62s; } .room-awards li:nth-child(3) { animation-delay: .74s; } .room-awards li:nth-child(n+4) { animation-delay: .86s; }
  .room-awards li::before { content: '★ '; color: #ffd23f; }
  .room-award { background: radial-gradient(80% 50% at 50% 40%, rgba(255,190,60,.22), transparent 70%), rgba(12, 7, 4, .9); }
  .room-award .room-card { --rim: #ffd23f; }
  .room-award::before { content: ''; position: absolute; left: 50%; top: 50%; width: 460px; height: 460px; margin: -330px 0 0 -230px; pointer-events: none;
    background: repeating-conic-gradient(rgba(255,210,63,.22) 0 8deg, transparent 8deg 24deg); -webkit-mask-image: radial-gradient(closest-side, #000 20%, transparent 75%); mask-image: radial-gradient(closest-side, #000 20%, transparent 75%);
    animation: r-rays 20s linear infinite; }
  @keyframes r-rays { to { transform: rotate(360deg); } }
  .room-medal { width: 104px; height: 104px; margin: -4px auto 8px; overflow: visible; filter: drop-shadow(0 6px 0 rgba(0,0,0,.35)) drop-shadow(0 0 24px rgba(255,210,63,.55));
    animation: r-pop 1s cubic-bezier(.3,1.6,.5,1) both; }
  @keyframes r-pop { 0% { transform: translateY(-80px) scale(.3) rotate(-200deg); opacity: 0; } 40% { opacity: 1; } }
`;
document.head.append(css);

// ---------- joining ----------
let joined = store.get('ved-joined') === '1';
let me = null;
// the room's reset counter this phone joined under (the relay bumps it when the room is emptied)
const gen = () => Number(store.get('ved-room-gen') || 0);
// following from the room or on the network (Teams): prizes and room picks are for the room
const away = () => store.get('ved-away') === '1';
function join(name) {
  if (typeof window.vedRoomGen === 'number') store.set('ved-room-gen', String(window.vedRoomGen)); // joining now, under the current counter
  store.set('ved-name', name || '');
  store.set('ved-joined', '1');
  joined = true;
  const tryJoin = () => { if (!send({ type: 'join', name: name || '', gen: gen(), away: away() })) setTimeout(tryJoin, 500); };
  tryJoin();
  const f = $('#nameInput'); if (f && name && !f.value) f.value = name; // the order form gets the name too
}
function askJoin() {
  const o = document.createElement('div');
  o.className = 'room-join';
  o.innerHTML = `<div class="room-card vd-card"><p class="room-eye">Bli med</p><h2 class="vd-gold">Hva heter du?</h2><p>Fornavnet ditt vises på skjermen. Hopper du over, får du et navn av oss.</p>
    <input type="text" maxlength="18" autocomplete="given-name" placeholder="Fornavn">
    <div class="room-where" role="radiogroup" aria-label="Hvor følger du med fra?"><button type="button" role="radio" data-away="0">I salen</button><button type="button" role="radio" data-away="1">På nett</button></div>
    <button class="room-go vd-btn fire" type="button">Bli med</button><button class="room-skip" type="button">Hopp over</button></div>`;
  document.body.append(o);
  const input = $('input', o);
  const mark = () => o.querySelectorAll('.room-where button').forEach((b) => { const on = (b.dataset.away === '1') === away(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  o.querySelectorAll('.room-where button').forEach((b) => b.addEventListener('click', () => { store.set('ved-away', b.dataset.away); mark(); }));
  mark();
  const go = (name) => { join(name.trim()); launch(name.trim()); o.remove(); navigator.vibrate?.(20); };
  $('.room-go', o).addEventListener('click', () => go(input.value));
  $('.room-skip', o).addEventListener('click', () => go(''));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(input.value); });
}
// you, as your dot with your name, shrink out of the card and shoot up off the top of the phone;
// the TV's dot comes up out of the room a moment later (00-title.js). The colour is the room's
// colour for you, as soon as the relay has said who you are.
function launch(name) {
  const o = document.createElement('div');
  o.className = 'room-launch';
  const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  o.innerHTML = `<div class="me"><div class="dot"></div><b>${esc(name)}</b></div>`;
  document.body.append(o);
  const me_ = $('.me', o), label = $('b', o);
  const paint = () => { if (!me) return false; o.style.setProperty('--c', DOT[(me.n - 1) % DOT.length]); if (!name && me.name) label.textContent = me.name; return true; };
  const poll = setInterval(() => { if (paint()) clearInterval(poll); }, 60);
  const H = window.innerHeight;
  me_.animate([
    { transform: 'translateY(0) scale(.4)', opacity: 0, easing: 'ease-out' },
    { transform: 'translateY(10px) scale(1.08)', opacity: 1, offset: 0.25, easing: 'ease-in-out' },
    { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.45, easing: 'cubic-bezier(.5,0,.9,.4)' },
    { transform: `translateY(${-H * 0.8}px) scale(.7)`, opacity: 1 },
  ], { duration: 1100, fill: 'forwards' });
  // a short trail of sparks behind it on the way up
  launching = true;
  setTimeout(() => { launching = false; if (pendingWelcome) { welcome(pendingWelcome); pendingWelcome = null; } }, 1500);
  setTimeout(() => {
    for (let k = 0; k < 7; k++) setTimeout(() => {
      const t = document.createElement('i');
      t.className = 'trail';
      o.append(t);
      t.animate([{ transform: `translateY(${-H * 0.12 * k}px) scale(1)`, opacity: 0.8 }, { transform: `translateY(${-H * 0.12 * k + 30}px) scale(.2)`, opacity: 0 }], { duration: 600, fill: 'forwards' });
    }, k * 55);
  }, 560);
  navigator.vibrate?.([10, 40, 30]);
  setTimeout(() => { clearInterval(poll); o.remove(); }, 1500);
}
let launching = false, pendingWelcome = null;
function welcome(m) {
  if (launching) { pendingWelcome = m; return; } // after your dot has left the phone
  const o = document.createElement('div');
  o.className = 'room-join';
  const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  o.innerHTML = m.made
    // no name given: say the one the room gave you, big, so you can find yourself on the screen
    ? `<div class="room-card vd-card room-me"><div class="room-dot" style="--c:${DOT[(m.n - 1) % DOT.length]}"></div><p class="room-eye">I dag heter du</p><h2 class="vd-gold">${esc(m.name)}</h2><p>Det er deg på skjermen. Hold siden åpen.</p></div>`
    : `<div class="room-card vd-card room-me"><div class="room-dot" style="--c:${DOT[(m.n - 1) % DOT.length]}"></div><h2>Du er med${m.name ? `, <span class="vd-gold">${esc(m.name)}</span>` : ''}.</h2><p>Se opp på skjermen, og hold siden åpen.</p></div>`;
  document.body.append(o);
  setTimeout(() => window.vedBurst?.($('.room-dot', o), { n: 24, coins: 4, colors: [DOT[(m.n - 1) % DOT.length], '#ffd23f', '#fff3e3', '#ff5a1f'] }), 380);
  setTimeout(() => { o.style.transition = 'opacity .5s'; o.style.opacity = '0'; setTimeout(() => o.remove(), 500); }, m.made ? 5200 : 3200);
}

// ---------- the watchdog shift ----------
let shift = null, alertEl = null;
function onShift(m) {
  shift?.remove();
  shift = document.createElement('div');
  shift.className = 'room-shift';
  shift.innerHTML = `<i></i><span>Du er vakt for <b>${m.session}</b></span>`;
  document.body.append(shift);
}
function onAlert(m) {
  window.vedWake?.('Vakten din');
  alertEl?.remove();
  alertEl = document.createElement('div');
  alertEl.className = 'room-alert';
  alertEl._k = m.k;
  alertEl.innerHTML = `<div class="room-card vd-card"><p class="room-eye" style="color:#ff8a8a">Vakt · ${m.session}</p><h2>${m.session} står stille!</h2><p>${m.text || 'Den venter på deg.'}</p><button class="room-go vd-btn ok" type="button">Fortsett</button></div>`;
  document.body.append(alertEl);
  const buzz = setInterval(() => navigator.vibrate?.([200, 100, 200]), 900);
  navigator.vibrate?.([200, 100, 200]);
  $('.room-go', alertEl).addEventListener('click', (e) => { send({ type: 'watch-ack', k: m.k }); e.currentTarget.disabled = true; e.currentTarget.textContent = 'Sendt'; navigator.vibrate?.(25); }, { once: true });
  alertEl._buzz = buzz;
}
function closeAlert(by, master) {
  if (!alertEl) return;
  clearInterval(alertEl._buzz);
  const card = $('.room-card', alertEl);
  card.innerHTML = `<p class="room-eye" style="color:#8fe3a2">Fortsetter</p><h2>${by ? `${String(by).replace(/[&<>"]/g, "")} tok den.` : master ? 'Master tok den.' : 'Tatt.'}</h2>`;
  card.style.setProperty('--rim', '#8fe3a2'); window.vedPop?.(card, { bump: true });
  window.vedBurst?.(card, { n: 18, coins: 2, colors: ['#8fe3a2', '#c9f5d3', '#fff3e3', '#ffd23f'] });
  alertEl.style.animation = 'none'; alertEl.style.background = 'radial-gradient(circle at 50% 40%, rgba(80,200,120,.25), rgba(4,14,8,.92) 70%)'; alertEl.style.transition = 'background .4s';
  window.vedWakeCancel?.();
  setTimeout(() => { alertEl?.remove(); alertEl = null; }, 1600);
}

// ---------- the finale: the room lights up ----------
// The screen pulses in the site's colours on the relay's clock (a wave in join order), and a
// mirror ball drops in on its string, turns, throws beams and spots, and glints.
let light = null;
function onLight(m) {
  if (light && light._start === m.start) return; // the same light-up again (a reconnect): it is already running
  stopLight(true);
  light = document.createElement('div');
  light._start = m.start;
  light.className = 'room-light';
  light.innerHTML = '<div class="bg"></div><canvas></canvas>';
  document.body.append(light);
  const bg = $('.bg', light), cv = $('canvas', light), cx = cv.getContext('2d');
  const off = (m.now || Date.now()) - Date.now();          // server clock offset
  const acc = ACC[m.theme] || '#ff7a2f';
  const palette = [acc, '#ffd23f', '#ff5a1f', '#fff3e3', acc];
  const wave = ((m.n - 1) / Math.max(1, m.total)) * 2400;  // the wave rolls through the room in join order
  const t0 = m.start + wave, end = m.start + m.dur;
  let W = 0, H = 0, dpr = 1;
  const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);
  const ball = mirrorBall();
  const spots = Array.from({ length: 26 }, (_, k) => ({ a: Math.random() * 6.28, d: 0.25 + Math.random() * 0.75, r: 3 + Math.random() * 6, ph: Math.random() * 6.28 }));
  let shown = 0;
  const frame = () => {
    if (!light || light._cv !== cv) return;
    const now = Date.now() + off;
    if (now >= end) { stopLight(); return; }
    if (now >= t0) {
      if (!shown) { shown = now; light.classList.add('on'); navigator.vibrate?.([60, 40, 60]); }
      // everyone pulses in phase off the shared clock; the colour walks through the palette
      const ph = ((now - m.start) % 1200) / 1200;
      const c = palette[Math.floor((now - m.start) / 2400) % palette.length];
      bg.style.background = `radial-gradient(120% 85% at 50% 38%, ${c} 10%, color-mix(in srgb, ${c} 45%, #000) 100%)`;
      bg.style.filter = `brightness(${0.7 + 0.35 * Math.sin(ph * Math.PI * 2) ** 2}) saturate(1.15)`;
      const t = (now - shown) / 1000;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, W, H);
      const R = Math.min(W, H) * 0.24;
      // the ball drops in on its string and settles with a little swing
      const drop = Math.min(1, t / 1.1), ease = 1 - (1 - drop) ** 3;
      const swing = Math.sin(t * 1.6) * 0.035 * Math.exp(-t * 0.25);
      const ox = W / 2 + Math.sin(swing) * H * 0.38, oy = (H * 0.38) * ease - R * (1 - ease) * 2;
      // beams: white light sweeping the room, strongest near the ball
      cx.globalCompositeOperation = 'lighter';
      const L = Math.hypot(W, H);
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * Math.PI * 2 + t * 0.5, w = 0.05 + (k % 3) * 0.02;
        const g = cx.createRadialGradient(ox, oy, R * 0.6, ox, oy, L * 0.8);
        g.addColorStop(0, `rgba(255,248,232,${0.28 * ease})`); g.addColorStop(1, 'rgba(255,248,232,0)');
        cx.fillStyle = g;
        cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(ox + Math.cos(a - w) * L, oy + Math.sin(a - w) * L); cx.lineTo(ox + Math.cos(a + w) * L, oy + Math.sin(a + w) * L); cx.fill();
      }
      // spots thrown on the walls, turning with the ball
      for (const sp of spots) {
        const a = sp.a + t * 0.5, d = sp.d * L * 0.55;
        const x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d * 0.9;
        cx.fillStyle = `rgba(255,248,232,${(0.35 + 0.5 * Math.max(0, Math.sin(t * 2 + sp.ph))) * ease})`;
        cx.beginPath(); cx.arc(x, y, sp.r, 0, 7); cx.fill();
      }
      cx.globalCompositeOperation = 'source-over';
      // string
      cx.strokeStyle = 'rgba(255,243,227,.7)'; cx.lineWidth = 2;
      cx.beginPath(); cx.moveTo(W / 2, 0); cx.lineTo(ox, oy - R); cx.stroke();
      ball(cx, ox, oy, R, t, c);
    }
    requestAnimationFrame(frame);
  };
  light._cv = cv;
  requestAnimationFrame(frame);
  light.addEventListener('click', () => stopLight(), { once: true });
}
function stopLight(now) { if (!light) return; const l = light; light = null; l.classList.remove('on'); setTimeout(() => l.remove(), now ? 0 : 300); }

// A mirror ball on a 2D canvas: facets projected on a turning, slightly tilted sphere, lit from
// the top left, tinted by the room's colour, with the odd facet flashing and throwing a glint.
function mirrorBall() {
  const LAT = 12, LON = 24, TILT = 0.32, K = 0.93;
  const Lv = (() => { const v = [-0.55, 0.65, 0.55]; const l = Math.hypot(...v); return v.map((c) => c / l); })();
  const facets = [];
  for (let i = 0; i < LAT; i++) for (let j = 0; j < LON; j++) facets.push({ i, j, ph: Math.random() * 1000, sp: 0.6 + Math.random() * 1.4, jit: (Math.random() - 0.5) * 0.3, col: Math.random() < 0.12 });
  const glints = [];
  const proj = (phi, lam, rot) => {
    const x = Math.cos(phi) * Math.sin(lam + rot), y = Math.sin(phi), z = Math.cos(phi) * Math.cos(lam + rot);
    return [x, y * Math.cos(TILT) + z * Math.sin(TILT), z * Math.cos(TILT) - y * Math.sin(TILT)];
  };
  const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  return (cx, ox, oy, R, t, tint) => {
    const [tr, tg, tb] = hex(tint);
    const rot = t * 0.6;
    // glow and grout
    const glow = cx.createRadialGradient(ox, oy, R * 0.8, ox, oy, R * 2.2);
    glow.addColorStop(0, 'rgba(255,248,232,.35)'); glow.addColorStop(1, 'rgba(255,248,232,0)');
    cx.fillStyle = glow; cx.beginPath(); cx.arc(ox, oy, R * 2.2, 0, 7); cx.fill();
    cx.save();
    cx.beginPath(); cx.arc(ox, oy, R, 0, 7); cx.clip();
    cx.fillStyle = '#4a3f36'; cx.fillRect(ox - R, oy - R, R * 2, R * 2);
    for (const f of facets) {
      const p0 = -Math.PI / 2 + f.i / LAT * Math.PI, p1 = -Math.PI / 2 + (f.i + 1) / LAT * Math.PI;
      const l0 = f.j / LON * Math.PI * 2, l1 = (f.j + 1) / LON * Math.PI * 2;
      const pm = (p0 + p1) / 2, lm = (l0 + l1) / 2;
      const n = proj(pm, lm, rot);
      if (n[2] < 0.02) continue;
      const lam = Math.max(0, n[0] * Lv[0] + n[1] * Lv[1] + n[2] * Lv[2]);
      const spark = Math.max(0, Math.sin(t * f.sp + f.ph)) ** 40;
      const v = Math.max(0, Math.min(1, 0.25 + 0.6 * lam + f.jit + spark));
      // silver mirrors reflecting the room: mix toward the current colour in the mid tones; a few catch it fully
      const mix = f.col ? 0.75 : 0.35 * (1 - Math.abs(v - 0.5) * 2);
      const r = Math.round((70 + 185 * v) * (1 - mix) + tr * mix), g = Math.round((60 + 185 * v) * (1 - mix) + tg * mix), b = Math.round((52 + 170 * v) * (1 - mix) + tb * mix);
      cx.fillStyle = `rgb(${r},${g},${b})`;
      cx.beginPath();
      [[p0, l0], [p0, l1], [p1, l1], [p1, l0]].forEach(([a, c], k) => {
        const q = proj(pm + (a - pm) * K, lm + (c - lm) * K, rot);
        const x = ox + q[0] * R, y = oy - q[1] * R;
        k ? cx.lineTo(x, y) : cx.moveTo(x, y);
      });
      cx.fill();
      if (spark > 0.6 && glints.length < 3 && !glints.some((q) => t - q.t < 0.3)) glints.push({ t, x: n[0], y: n[1] });
    }
    // shading: a soft highlight top left, darkness at the rim
    const sh = cx.createRadialGradient(ox - R * 0.3, oy - R * 0.35, R * 0.1, ox, oy, R);
    sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)');
    cx.fillStyle = sh; cx.fillRect(ox - R, oy - R, R * 2, R * 2);
    cx.restore();
    cx.strokeStyle = '#1a120c'; cx.lineWidth = 3; cx.beginPath(); cx.arc(ox, oy, R, 0, 7); cx.stroke();
    // glints: four-point stars
    for (let k = glints.length - 1; k >= 0; k--) {
      const q = glints[k], a = (t - q.t) / 0.6;
      if (a > 1) { glints.splice(k, 1); continue; }
      const s = Math.sin(a * Math.PI) * R * 0.3, x = ox + q.x * R, y = oy - q.y * R;
      cx.save(); cx.translate(x, y); cx.rotate(a * 0.8);
      cx.fillStyle = `rgba(255,250,236,${Math.sin(a * Math.PI)})`;
      cx.beginPath(); cx.moveTo(0, -s); cx.lineTo(s * 0.18, -s * 0.18); cx.lineTo(s, 0); cx.lineTo(s * 0.18, s * 0.18); cx.lineTo(0, s); cx.lineTo(-s * 0.18, s * 0.18); cx.lineTo(-s, 0); cx.lineTo(-s * 0.18, -s * 0.18); cx.closePath(); cx.fill();
      cx.restore();
    }
  };
}

// ---------- awards ----------
// The card stays until the talk moves on (awards-end), so nobody misses it.
const NUM = ['', 'én', 'to', 'tre', 'fire', 'fem', 'seks'];
function onAward(m) {
  const n = (m.titles || []).length;
  if (!n) return;
  window.vedWake?.(n > 1 ? `Du fikk ${NUM[n] || n} priser` : 'Du fikk en pris');
  document.querySelector('.room-award')?.remove();
  const o = document.createElement('div');
  o.className = 'room-award';
  o.innerHTML = `<div class="room-card vd-card"><svg class="room-medal" viewBox="0 0 96 96">
      <defs><radialGradient id="rmG" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffd23f"/><stop offset=".8" stop-color="#e88a0c"/><stop offset="1" stop-color="#a8550a"/></radialGradient>
        <linearGradient id="rmR" x1="0" x2="1"><stop offset="0" stop-color="#ff7a2f"/><stop offset=".5" stop-color="#ff5a1f"/><stop offset="1" stop-color="#c23d0e"/></linearGradient></defs>
      <path d="M34 6h28l-6 30H40z" fill="url(#rmR)" stroke="#1a120c" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="48" cy="61" r="30" fill="#8a4a08"/><circle cx="48" cy="58" r="30" fill="url(#rmG)" stroke="#1a120c" stroke-width="4"/>
      <circle cx="48" cy="58" r="20" fill="none" stroke="#b8650b" stroke-width="3"/><path d="M48 44l4 9 10 1-7.5 6.5 2.5 9.5-9-5-9 5 2.5-9.5L34 54l10-1z" fill="#fff3c0" stroke="#b8650b" stroke-width="1.5" stroke-linejoin="round"/>
      <ellipse cx="38" cy="42" rx="9" ry="5" fill="#fff" opacity=".5" transform="rotate(-30 38 42)"/></svg>
    <p class="room-eye" style="color:#ffd23f">${n > 1 ? `Du vant ${NUM[n] || n} priser` : 'Du vant'}</p>
    ${n > 1 ? `<ul class="room-awards">${m.titles.map((t) => `<li>${t}</li>`).join('')}</ul>` : `<h2 class="vd-gold">${m.titles[0]}</h2>`}<p>Se opp på skjermen.</p></div>`;
  document.body.append(o);
  // the medal lands, then the card bursts: confetti, coins, and a second round a moment later
  setTimeout(() => window.vedBurst?.($('.room-medal', o), { n: 34, coins: 8, spread: 1.3, party: true }), 650);
  setTimeout(() => window.vedBurst?.($('.room-medal', o), { n: 18, coins: 6, spread: 1.6, ring: false, party: true }), 1100);
  navigator.vibrate?.([80, 60, 80, 60, 240]);
}
function awardEnd() {
  const o = document.querySelector('.room-award');
  if (!o) return;
  window.vedWakeCancel?.();
  o.style.transition = 'opacity .45s'; o.style.opacity = '0';
  setTimeout(() => o.remove(), 450);
}

// ---------- messages ----------
const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  // the room was emptied while this phone was away (locked, closed): forget the join, as on a live reset
  if (typeof m.roomGen === 'number') {
    if (joined && m.roomGen !== gen()) forget();
    store.set('ved-room-gen', String(m.roomGen));
  }
  if (m.type === 'state' && joined) send({ type: 'join', name: store.get('ved-name') || '', gen: gen(), away: away() }); // every (re)connect
  if ((m.type === 'me' || m.type === 'state') && m.me && typeof m.me.away === 'boolean') store.set('ved-away', m.me.away ? '1' : '0'); // the presenter may have moved you
  // the lobby greets you itself, so the welcome card is only for phones past it
  if (m.type === 'me') { const first = !me; me = m.me; if (first && sessionStorage.getItem('ved-welcomed') !== '1' && !document.documentElement.classList.contains('lobby-on')) { sessionStorage.setItem('ved-welcomed', '1'); welcome(m.me); } }
  if (m.type === 'watch') onShift(m);
  if (m.type === 'watch-alert') onAlert(m);
  if (m.type === 'watch-done') closeAlert(m.by, m.master);
  if (m.type === 'watch-end') { shift?.remove(); shift = null; closeAlert(); }
  if (m.type === 'light') onLight(m);
  // a phone that (re)connects while the finale's light-up runs joins in, on the beat
  if (m.type === 'state') { if (m.light) onLight(m.light); else if (light) stopLight(); }
  if (m.type === 'light-off') stopLight();
  if (m.type === 'award') onAward(m);
  if (m.type === 'awards-end' || m.type === 'room-reset' || m.type === 'reset') awardEnd();
  if (m.type === 'room-reset' && joined) forget(); // the presenter emptied the room
};
// forget we joined, and ask for a name again
function forget() {
  store.set('ved-joined', ''); try { sessionStorage.removeItem('ved-welcomed'); } catch {}
  joined = false; me = null; shift?.remove(); shift = null; closeAlert(); stopLight();
  if (!document.querySelector('.room-join')) askJoin();
}
// the first state may have come before this script loaded
if (joined && typeof window.vedRoomGen === 'number' && window.vedRoomGen !== gen()) { store.set('ved-room-gen', String(window.vedRoomGen)); joined = false; store.set('ved-joined', ''); }
if (joined) { const n = store.get('ved-name'); const tryJoin = () => { if (!joined) return; if (!send({ type: 'join', name: n || '', gen: gen(), away: away() })) setTimeout(tryJoin, 600); }; tryJoin(); const f = $('#nameInput'); if (f && n && !f.value) f.value = n; }
else askJoin();
// a light-up that was already running when this phone connected (the first state came before this script)
if (window.vedLightNow) onLight(window.vedLightNow);
