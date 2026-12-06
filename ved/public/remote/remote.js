// The speaker's phone console (ved.atladeus.com/remote/#<token>). The presenter console's Telefon button
// shows a QR code with a token; the relay lets only that token drive the talk. Everything goes through the
// relay: the phone sends { type: 'cmd', action, … } (the same commands as the console's buttons), the deck
// answers with remote-deck (the slides), remote-state (slide, step, notes, next), remote-progress (the
// step's animation) and remote-pause (the break). See src/engine/remote.js for the deck side.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
  const thumb = (id) => `/deck/thumbs/${encodeURIComponent(id)}.jpg`;

  // ---- the token: from the QR code's #, then kept (the address bar loses the #, so a screenshot shows nothing) ----
  const fromHash = location.hash.slice(1);
  if (/^[A-Za-z0-9_-]{16,64}$/.test(fromHash)) { store.set('remote-token', fromHash); history.replaceState(null, '', location.pathname); }
  const token = store.get('remote-token');

  const app = $('.app'), gate = $('.gate');
  const S = { slides: [], st: null, p: 0, done: false, pause: { on: false, until: 0, game: '' } };

  // ---- the gate: what stands between the phone and the talk ----
  const GATES = {
    connecting: ['spin', 'Kobler til …', 'Konsollen i lomma.'],
    nodeck: ['spin', 'Venter på foredraget', 'Åpne presentasjonen på MacBooken. Telefonen kobler seg på av seg selv.'],
    pair: ['mark', 'Skann koden', 'Trykk Telefon i presentasjonskonsollen og skann QR-koden med kameraet.'],
    replaced: ['mark', 'Ny kode laget', 'Konsollen har laget en ny kode. Skann den for å styre herfra igjen.'],
  };
  let gateNow = null;
  function setGate(k) {
    if (gateNow === k) return;
    gateNow = k;
    if (!k) { gate.classList.add('gone'); return; }
    const [icon, h, p] = GATES[k];
    gate.innerHTML = `<div class="card">${icon === 'spin' ? '<div class="spin"></div>' : '<div class="mark"><svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3z"/></svg></div>'}<h1>${h}</h1><p>${p}</p></div>`;
    gate.classList.remove('gone');
  }

  let toastT = 0;
  function toast(t) {
    const el = $('.toast'); el.textContent = t; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1600);
  }

  // ---- the line to the relay ----
  let ws = null, opened = false, fails = 0, retry = 0, ping = 0, stop = false;
  const live = $('.live');
  function connect() {
    if (stop) return;
    if (!token) { setGate('pair'); return; }
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws?role=remote&token=${encodeURIComponent(token)}`;
    let was = false;
    try { ws = new WebSocket(url); } catch { schedule(); return; }
    live.className = 'live wait';
    ws.onopen = () => {
      was = true; opened = true; fails = 0;
      live.className = 'live on';
      send({ type: 'cmd', action: 'state' }, true); // the deck sends everything it knows
      clearInterval(ping); ping = setInterval(() => send({ type: 'ping' }, true), 20000);
      if (!S.st) setGate('nodeck');
    };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
    ws.onclose = (e) => {
      clearInterval(ping);
      live.className = 'live wait';
      if (e.code === 4001) { stop = true; setGate('replaced'); return; }
      if (!was) { fails += 1; if (fails >= 2 && !opened) setGate('pair'); }
      schedule();
    };
  }
  function schedule() { clearTimeout(retry); retry = setTimeout(connect, fails > 3 ? 5000 : 1200); }
  function send(m, quiet) {
    if (ws?.readyState === 1) { ws.send(JSON.stringify(m)); return true; }
    if (!quiet) toast('Ikke tilkoblet');
    return false;
  }
  const cmd = (action, extra = {}) => send({ type: 'cmd', action, ...extra });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (!ws || ws.readyState > 1)) { clearTimeout(retry); connect(); } });

  function onMsg(m) {
    if (m.type === 'remote-hello') { if (!m.deck && !S.st) setGate('nodeck'); }
    if (m.type === 'remote-deck') { S.slides = m.slides || []; renderList(); }
    if (m.type === 'remote-state') { const first = !S.st; const moved = !S.st || S.st.index !== m.index; S.st = m; setGate(null); render(moved, first); }
    if (m.type === 'remote-progress') { S.p = Number(m.p) || 0; S.done = !!m.done; renderProgress(); }
    if (m.type === 'remote-pause') { S.pause = { on: !!m.on, until: Number(m.until) || 0, game: m.game || '' }; renderPause(); }
  }

  // ---- the slide now ----
  let shotA = true;
  function setShot(id) {
    const imgs = $$('.shot img'), next = imgs[shotA ? 1 : 0], prev = imgs[shotA ? 0 : 1];
    next.onload = () => { next.classList.add('on'); prev.classList.remove('on'); };
    next.onerror = () => { next.classList.remove('on'); prev.classList.remove('on'); };
    next.src = thumb(id);
    shotA = !shotA;
  }
  function render(moved, first) {
    const st = S.st;
    $('.cur-n').textContent = String(st.index + 1).padStart(2, '0');
    $('.tot').textContent = String(st.total).padStart(2, '0');
    $('.part').textContent = st.part || 'Foredraget';
    $('.title').textContent = st.title || st.id;
    $('.room').hidden = !st.room;
    $('.shot').classList.toggle('dark', !!st.black);
    $('.tool[data-a="black"]').classList.toggle('on', !!st.black);
    if (moved) {
      setShot(st.id);
      if (!first) { const f = $('.flip'); f.animate([{ opacity: .55 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' }); }
    }
    // the steps
    $('.steps').innerHTML = `<small>STEG</small>${Array.from({ length: st.steps }, (_, k) => `<i class="${k < st.step ? 'past' : k === st.step ? 'cur' : ''}"></i>`).join('')}<span class="state"></span>`;
    // the notes: every step's, the current one large
    const notes = st.notes?.length ? st.notes : [''];
    $('.notes').innerHTML = notes.map((n, k) => `<p class="${k === st.step ? 'on' : k < st.step ? 'past' : ''}"><span class="k">STEG ${k + 1}</span>${n ? esc(n) : '<span class="empty">Ingen notat</span>'}</p>${k === st.step && st.help ? `<div class="help">På skjermen: ${esc(st.help)}</div>` : ''}`).join('');
    const on = $('.notes p.on');
    if (on) $('.notes').scrollTo({ top: Math.max(0, on.offsetTop - 8), behavior: first ? 'auto' : 'smooth' });
    // what is next
    const nx = st.next, box = $('.next');
    box.classList.toggle('end', !nx);
    if (nx) {
      $('img', box).src = thumb(nx.id);
      $('b', box).textContent = nx.index === st.index ? `Steg ${nx.step + 1} · ${nx.title || nx.id}` : nx.title || nx.id;
      $('span', box).textContent = nx.note || '';
    } else { $('b', box).textContent = 'Slutt'; $('span', box).textContent = ''; $('img', box).removeAttribute('src'); }
    $$('.row').forEach((r) => r.classList.toggle('cur', Number(r.dataset.i) === st.index));
    renderProgress();
  }
  function renderProgress() {
    const cur = $('.steps i.cur'), state = $('.steps .state'), go = $('.go');
    if (cur) { cur.style.setProperty('--p', S.p.toFixed(3)); cur.classList.toggle('ready', S.done); }
    if (state) { state.textContent = S.done ? 'KLAR' : 'SPILLER'; state.classList.toggle('ready', S.done); }
    go.classList.toggle('ready', S.done && !S.pause.on);
    $('.go-hint').textContent = S.pause.on ? 'PAUSE' : S.done ? 'KLAR' : '';
  }

  // ---- the break ----
  let pauseTick = 0;
  function renderPause() {
    app.classList.toggle('paused', S.pause.on);
    $('.tool[data-a="pause"]').classList.toggle('on', S.pause.on);
    $$('.pz-games button').forEach((b) => b.classList.toggle('on', !!S.pause.game && S.pause.game.toLowerCase().includes(b.dataset.g.slice(0, 4))));
    clearInterval(pauseTick);
    if (S.pause.on) { tickPause(); pauseTick = setInterval(tickPause, 500); }
    renderProgress();
  }
  const leftMs = () => Math.max(0, S.pause.until - Date.now());
  function tickPause() {
    const s = Math.ceil(leftMs() / 1000);
    $('.pz-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('.pz-left').textContent = s ? `${Math.ceil(s / 60)} min igjen` : 'Tiden er ute';
  }
  $$('.pz-min button').forEach((b) => b.addEventListener('click', () => {
    const now = Math.ceil(leftMs() / 60000), to = Math.max(0, Math.min(10, now + Number(b.dataset.d)));
    S.pause.until = Date.now() + to * 60000; tickPause(); // shown at once; the deck confirms
    cmd('pause-min', { min: to }); buzz(10);
  }));
  $$('.pz-games button').forEach((b) => b.addEventListener('click', () => { cmd('pause-arena', { game: b.dataset.g }); buzz(12); }));
  $('.pz-go').addEventListener('click', () => { cmd('next'); buzz(12); });
  $('.pz-end').addEventListener('click', () => { cmd('pause'); buzz([10, 40, 10]); });

  // ---- the drive ----
  let lastGo = 0;
  function press(btn, e, action) {
    const now = performance.now();
    if (now - lastGo < 180) return; // a double tap is one step, not two by accident
    lastGo = now;
    if (!cmd(action)) return;
    buzz(action === 'next' ? 14 : 8);
    const r = btn.getBoundingClientRect(), w = document.createElement('i');
    const size = Math.max(r.width, r.height) * 2;
    const x = (e?.clientX ?? r.left + r.width / 2) - r.left - size / 2, y = (e?.clientY ?? r.top + r.height / 2) - r.top - size / 2;
    w.className = 'wave'; Object.assign(w.style, { width: `${size}px`, height: `${size}px`, left: `${x}px`, top: `${y}px` });
    btn.append(w); setTimeout(() => w.remove(), 520);
  }
  $('.go').addEventListener('click', (e) => press($('.go'), e, 'next'));
  $('.back').addEventListener('click', (e) => press($('.back'), e, 'prev'));
  // swipe on the slide: left = next, right = back
  let sx = 0, sy = 0, st0 = 0;
  $('.now').addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st0 = performance.now(); }, { passive: true });
  $('.now').addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && performance.now() - st0 < 600) press(dx < 0 ? $('.go') : $('.back'), null, dx < 0 ? 'next' : 'prev');
  }, { passive: true });
  // a keyboard or a clicker paired with the phone
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input')) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); press($('.go'), null, 'next'); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); press($('.back'), null, 'prev'); }
    if (e.key === 'b' || e.key === 'B' || e.key === '.') cmd('black');
  });

  // ---- tools; "Telefoner" reloads every phone in the room, so it takes a short hold ----
  function holdable(el, ms, done) {
    let t = 0, a = null;
    const bar = $('.hold', el);
    const start = (e) => {
      e.preventDefault();
      a = bar?.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'linear', fill: 'forwards' });
      t = setTimeout(() => { t = 0; a?.cancel(); done(); }, ms);
    };
    const end = () => { if (t) { clearTimeout(t); t = 0; a?.cancel(); return true; } return false; };
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointerup', () => { if (end()) el.dispatchEvent(new CustomEvent('tap')); });
    el.addEventListener('pointerleave', end);
    el.addEventListener('pointercancel', end);
  }
  $$('.tool').forEach((b) => {
    const a = b.dataset.a;
    if (b.dataset.hold) {
      holdable(b, 700, () => { if (cmd(a)) { buzz([10, 30, 10]); toast('Telefonene oppdateres'); } });
      b.addEventListener('tap', () => toast('Hold for å oppdatere alle telefonene'));
      return;
    }
    b.addEventListener('click', () => {
      if (a === 'goto') { openSheet(); return; }
      if (cmd(a)) buzz(10);
      if (a === 'overview') toast('Zoom ut / inn');
    });
  });

  // ---- go to ----
  const sheet = $('.sheet');
  function renderList() {
    let part = null, html = '';
    S.slides.forEach((s, i) => {
      if (s.part !== part) { part = s.part; html += `<h4>${esc(part || 'Start')}</h4>`; }
      html += `<button class="row${s.divider ? ' div' : ''}" data-i="${i}"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="th"><img loading="lazy" src="${thumb(s.id)}" alt="" onerror="this.remove()"></span><span class="tx"><b>${esc(s.title || s.id)}</b><em>${[s.steps > 1 ? `${s.steps} STEG` : '', s.room ? 'SALEN' : ''].filter(Boolean).join(' · ')}</em></span></button>`;
    });
    $('.list').innerHTML = html;
    if (S.st) $$('.row').forEach((r) => r.classList.toggle('cur', Number(r.dataset.i) === S.st.index));
  }
  function openSheet() {
    if (!S.slides.length) { cmd('state'); toast('Henter lysbildene …'); return; }
    sheet.classList.add('open');
    requestAnimationFrame(() => $('.row.cur')?.scrollIntoView({ block: 'center' }));
  }
  $('.sheet-x').addEventListener('click', () => sheet.classList.remove('open'));
  $('.list').addEventListener('click', (e) => {
    const r = e.target.closest('.row');
    if (!r) return;
    if (cmd('goto', { index: Number(r.dataset.i), step: 0 })) { buzz(12); sheet.classList.remove('open'); }
  });

  // ---- the timer: tap to start or stop, hold to reset; it survives a reload ----
  const T = (() => { try { return JSON.parse(store.get('remote-timer')) || {}; } catch { return {}; } })();
  T.acc ??= 0; T.run ??= false; T.start ??= 0;
  const elapsed = () => T.acc + (T.run ? Date.now() - T.start : 0);
  const saveT = () => store.set('remote-timer', JSON.stringify(T));
  function drawT() {
    const s = Math.floor(elapsed() / 1000);
    $('.timer .t').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    $('.timer').classList.toggle('run', T.run);
    $('.timer').classList.toggle('idle', !T.run && !T.acc);
  }
  holdable($('.timer'), 700, () => { T.acc = 0; T.run = false; T.start = 0; saveT(); drawT(); buzz([10, 30, 10]); toast('Tiden nullstilt'); });
  $('.timer').addEventListener('tap', () => {
    if (T.run) { T.acc = elapsed(); T.run = false; } else { T.start = Date.now(); T.run = true; }
    saveT(); drawT(); buzz(10);
  });
  setInterval(drawT, 500); drawT();

  // ---- keep the screen on while the console is open ----
  const awake = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch {} };
  document.addEventListener('visibilitychange', awake);
  addEventListener('pointerdown', awake, { once: true });
  awake();

  setGate(token ? 'connecting' : 'pair');
  connect();
})();
