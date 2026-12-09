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
  // haptics, as in arcade (room/public/play.html): navigator.vibrate on Android. iPhones have none, and since
  // iOS 26.5 the only tick a page can get is a real finger tap on a <label> wired to a switch (a scripted click
  // no longer ticks). So on an iPhone every button carries an invisible label with a hidden switch over it: the
  // tap clicks the label, the click bubbles on to the button as usual, and then, if the button's handler asked
  // for a buzz, the switch flips and ticks; otherwise the label's click is cancelled. One tick per tap, on the lift.
  const canVib = typeof navigator.vibrate === 'function';
  let want = 0, touchAt = 0;
  if (!canVib) {
    const st = document.createElement('style');
    st.textContent = '.vh-tap{position:absolute;inset:0;z-index:5;border-radius:inherit;background:transparent;-webkit-tap-highlight-color:transparent;margin:0;padding:0}.vh-tap input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px;margin:0}';
    document.head.append(st);
    const arm = (el) => {
      if (el.querySelector(':scope > .vh-tap')) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      const lab = document.createElement('label');
      lab.className = 'vh-tap'; lab.setAttribute('aria-hidden', 'true');
      lab.innerHTML = '<input type="checkbox" switch tabindex="-1">';
      // the switch's own click stays here; it took the focus when it flipped, so give it back (a clicker's keys, the lock)
      lab.addEventListener('click', (e) => { if (e.target !== lab) { e.stopPropagation(); setTimeout(() => e.target.blur(), 0); } });
      el.append(lab);
    };
    const scan = (n) => { if (n.nodeType !== 1) return; if (n.matches('button')) arm(n); n.querySelectorAll('button').forEach(arm); };
    new MutationObserver((ms) => ms.forEach((m) => {
      m.addedNodes.forEach(scan);
      const host = m.target.nodeType === 1 && m.target.closest?.('button'); // its content was replaced: put the label back
      if (host) arm(host);
    })).observe(document.documentElement, { childList: true, subtree: true });
    scan(document.body);
    addEventListener('touchstart', () => { touchAt = performance.now(); }, { capture: true, passive: true });
    // last in the click's way (after the button's own handlers), before the switch flips
    addEventListener('click', (e) => {
      if (!e.target.classList?.contains('vh-tap')) return;
      if (want && (want >= touchAt || performance.now() - want < 400)) want = 0; else e.preventDefault();
    });
  }
  const buzz = (p) => {
    if (canVib) { try { navigator.vibrate(p); } catch {} return; }
    want = performance.now();
  };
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
    if (m.type === 'remote-room') { S.room = m; renderRoom(); }
    if (m.type === 'mirror') tellFrame(m.m);
    if (m.type === 'mirror-snap') gotSnap(m.m);
    if (m.type === 'room-live') { S.people = m.list || []; renderPeople(); }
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
  // the slide itself, live: the phones' copy of the talk (/deck/) in preview mode, following step by step.
  // LIVE in the corner turns it off (the picture stays), and the choice is kept.
  const frame = $('.shot .slideframe'), lv = $('.shot .lv');
  let liveOn = store.get('remote-live') !== '0', ready = false, liveHash = '';
  // the live slide has no line to the relay: it gets what the TV gets, mirrored (src/engine/relay.js)
  const tellFrame = (m) => { try { if (ready) frame.contentWindow.postMessage({ type: 'mirror', m }, location.origin); } catch {} };
  const goHash = () => { const w = frame.contentWindow; if (w && w.location.hash !== liveHash) w.location.hash = liveHash; };
  // a (re)load: first the relay's snapshot (price, design, people, orders …) into sessionStorage, where the copy
  // reads it before its first slide renders; then the page. No answer within 1.5 s: load anyway.
  let snapWait = 0;
  function fresh() {
    ready = false;
    clearTimeout(snapWait);
    if (!send({ type: 'mirror-snap' }, true)) { load(); return; }
    snapWait = setTimeout(load, 1500);
  }
  function gotSnap(snap) {
    try { sessionStorage.setItem('remote-snap', JSON.stringify(snap)); } catch {}
    if (snapWait) { clearTimeout(snapWait); load(); }
  }
  function load() {
    snapWait = 0;
    frame.onload = () => { ready = true; frame.classList.add('on'); goHash(); };
    frame.src = `/deck/?view=preview&t=${Date.now()}${liveHash}`;
  }
  function setLive() {
    lv.classList.toggle('on', liveOn);
    if (!liveOn || !S.st) return;
    const h = `#/${S.st.id}/${S.st.step}`;
    // a fresh address every first load: Safari puts an iframe back at its old URL on reload, and a src that then
    // differs only in the # is a hash change with no load event, so the frame would never be shown
    // While it loads, only note the step: touching the hash of the half-loaded frame (still about:blank) cancels the load.
    liveHash = h;
    if (!frame.getAttribute('src')) { fresh(); return; }
    if (!ready) return;
    try { goHash(); } catch { fresh(); }
  }
  lv.addEventListener('click', (e) => {
    e.stopPropagation();
    liveOn = !liveOn; store.set('remote-live', liveOn ? '1' : '0');
    if (!liveOn) { frame.classList.remove('on'); frame.removeAttribute('src'); lv.classList.remove('on'); ready = false; } else setLive();
    toast(liveOn ? 'Live lysbilde' : 'Bare bildet (sparer batteri)');
  });
  function render(moved, first) {
    const st = S.st;
    $('.cur-n').textContent = String(st.index + 1).padStart(2, '0');
    $('.tot').textContent = String(st.total).padStart(2, '0');
    $('.part').textContent = st.part || ''; // the stage, short; nothing before the journey starts
    $('.title').textContent = st.title || st.id;
    $('.room').hidden = !st.room;
    $('.shot').classList.toggle('dark', !!st.black);
    $('.tool[data-a="black"]').classList.toggle('on', !!st.black);
    setLive();
    renderKeys();
    if (moved) {
      setShot(st.id);
      if (!first) { const f = $('.flip'); f.animate([{ opacity: .55 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' }); }
    }
    // the steps
    $('.steps').innerHTML = `<small>STEG</small>${Array.from({ length: st.steps }, (_, k) => `<i class="${k < st.step ? 'past' : k === st.step ? 'cur' : ''}"></i>`).join('')}`;
    // the notes: only the current step's (what comes next is on the NESTE card)
    const n = (st.notes || [])[st.step] || '';
    $('.notes').innerHTML = `<p class="on">${n ? esc(n) : '<span class="empty">Ingen notat</span>'}</p>${st.help ? `<div class="help">På skjermen: ${esc(st.help)}</div>` : ''}`;
    const on = $('.notes p.on');
    if (on) $('.notes').scrollTo({ top: 0, behavior: 'auto' });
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
  const sheet = $('.sheet:not(.room-sheet):not(.key-sheet)');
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
  $('.sheet-x', sheet).addEventListener('click', () => sheet.classList.remove('open'));
  $('.list').addEventListener('click', (e) => {
    const r = e.target.closest('.row');
    if (!r) return;
    if (cmd('goto', { index: Number(r.dataset.i), step: 0 })) { buzz(12); sheet.classList.remove('open'); }
  });

  // ---- Taster: the slide's own keys (R on go-live, S on the vote) and the resets, as if pressed on the MacBook.
  //      Anything that changes the room takes a short hold; a harmless key fires on a tap ----
  let autoLock = store.get('remote-autolock') !== '0'; // the pocket lock (below), switched in Taster; on by default
  const RESETS = [
    { k: 'x', label: 'Tøm bestillingene', sub: 'Telefonene går tilbake til butikken', done: 'Bestillingene er tømt' },
    { k: 'c', label: 'Steng butikken', sub: 'Telefonene viser «Åpner straks»', done: 'Butikken er stengt' },
    { k: 'v', label: 'Nullstill avstemningen', sub: 'Siden går tilbake til Varm peis', done: 'Avstemningen er nullstilt' },
    { k: 'n', label: 'Tøm salen', sub: 'Alle må skrive navnet sitt på nytt', done: 'Salen er tømt' },
  ];
  const keySheet = $('.key-sheet');
  const kbBtn = (x, own) => `<button class="kb${own ? ' own' : ''}" data-k="${esc(x.k)}" data-hold="${own && !x.hold ? '' : '1'}"><span class="hold"></span><kbd>${esc(x.k)}</kbd><span><b>${esc(x.label)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}${own && !x.hold ? '' : '<em>HOLD</em>'}</span></button>`;
  function renderKeys() {
    const own = S.st?.keys || [], b = $('.keys');
    b.classList.toggle('has', own.length > 0);
    b.dataset.n = own.length || '';
    if (keySheet.classList.contains('open')) fillKeys();
  }
  function fillKeys() {
    const own = S.st?.keys || [];
    $('.kb-wrap', keySheet).innerHTML = `<h4>Dette lysbildet</h4><div class="kb-list">${own.length ? own.map((x) => kbBtn(x, true)).join('') : '<p class="kb-none">Ingen egne taster her.</p>'}</div>
      <h4>Nullstill</h4><div class="kb-list">${RESETS.map((x) => kbBtn(x, false)).join('')}</div>
      <h4>Telefonen</h4><div class="kb-list"><button class="kb kb-lock${autoLock ? ' on' : ''}" role="switch" aria-checked="${autoLock}"><kbd><i></i></kbd><span><b>Autolås</b><small>${autoLock ? 'Låser etter 15 sekunder uten berøring' : 'Av: skjermen låses ikke'}</small></span></button></div>`;
    $('.kb-lock', keySheet).addEventListener('click', () => { setAutoLock(!autoLock); buzz(8); fillKeys(); });
    $$('.kb[data-k]', keySheet).forEach((el) => {
      const k = el.dataset.k, x = own.find((o) => o.k === k) || RESETS.find((o) => o.k === k);
      const fire = () => { if (cmd('key', { k })) { buzz([10, 30, 10]); toast(x.done || `${k.toUpperCase()} er sendt`); keySheet.classList.remove('open'); } };
      if (!el.dataset.hold) { el.addEventListener('click', fire); return; }
      holdable(el, 700, fire);
      el.addEventListener('tap', () => toast('Hold inne for å bekrefte'));
    });
  }
  $('.keys').addEventListener('click', () => { fillKeys(); keySheet.classList.add('open'); });
  $('.sheet-x', keySheet).addEventListener('click', () => keySheet.classList.remove('open'));

  // ---- the room: how many are here, and the activity that is open on their phones ----
  const ACT = { price: 'PRISEN', react: 'REAKSJONER', pick: 'VALGET', heal: 'FINN FEILENE', clicker: 'FJERNKONTROLLEN', frame: 'NETTSIDEN', vote: 'AVSTEMNING', arena: 'ARENAEN', tio: 'TOKEN.IO', mc: 'MERGE CONFLICT', watch: 'VAKTA' };
  function renderRoom() {
    const r = S.room || {}, p = r.people || { joined: 0, on: 0, room: 0 }, a = r.act;
    $('.ppl b').textContent = p.joined ?? '–'; // everyone who joined, as the console's Salen count
    $('.ppl').title = `${p.on} tilkoblet · ${p.room} i salen · ${p.joined} har vært med`;
    if ($('.room-sheet').classList.contains('open')) renderPeople();
    const box = $('.act');
    app.classList.toggle('has-act', !!a);
    if (!a) { box.hidden = true; box.innerHTML = ''; return; }
    let v = '', vs = '';
    if (a.kind === 'price') { v = a.value != null ? `${a.value} kr` : '–'; vs = `MEDIAN · ${a.n} SVAR`; }
    else if (['react', 'pick', 'vote'].includes(a.kind)) { v = `${a.n}<span style="color:var(--muted)">/${a.of}</span>`; vs = 'HAR SVART'; }
    else if (a.kind === 'heal') { v = `${a.n}/5`; vs = `FUNNET · ${a.tries} FORSØK`; }
    else if (a.kind === 'clicker') { v = ''; vs = ''; }
    else if (a.kind === 'watch') { v = String(a.n); vs = 'PÅ VAKT'; }
    const frac = a.of ? Math.min(1, a.n / a.of) : null;
    const title = a.kind === 'clicker' ? (a.who ? `${a.who} har fjernkontrollen` : 'Ingen har fjernkontrollen') : a.title;
    box.innerHTML = `<div class="h">SALEN · ${ACT[a.kind] || ''}</div>${v || vs ? `<div class="v">${v}<small>${vs}</small></div>` : ''}<div class="t">${esc(title)}</div>
      ${frac != null && a.kind !== 'price' ? `<div class="meter"><i style="width:${(frac * 100).toFixed(0)}%"></i></div>` : ''}
      ${a.top?.length || a.close ? `<div class="tops">${(a.top || []).map((t) => `<span>${esc(t.label)}<b>${t.n}</b></span>`).join('')}</div>` : ''}
      ${a.close ? '<button class="close" title="Hold for å lukke på telefonene"><span class="hold"></span>Hold: lukk</button>' : ''}`;
    box.hidden = false;
    const c = $('.close', box);
    if (c) holdable(c, 700, () => { if (send({ type: 'room-close' })) { buzz([10, 30, 10]); toast('Lukket på telefonene'); } });
  }

  // ---- Salen: everyone who joined, as in the console (in the room or online, spotlight, rename, remove) ----
  const roomSheet = $('.room-sheet');
  let editing = null, arming = null;
  function renderPeople() {
    const list = S.people || [], p = S.room?.people;
    $('.rs-count').textContent = list.length ? String(list.length) : '';
    const sum = p ? `<div class="rs-sum"><span><b>${p.on}</b>TILKOBLET</span><span><b>${p.room}</b>I SALEN</span><span><b>${p.joined}</b>MED I KVELD</span></div>` : '';
    if (!list.length) { $('.rs-list').innerHTML = `${sum}<p class="rs-empty">Ingen har blitt med ennå. Telefonene dukker opp her når de blir med på ved.atladeus.com.</p>`; return; }
    // connected first (awake before asleep), then in join order
    const order = [...list].sort((x, y) => (y.on - x.on) || (y.vis - x.vis) || (x.n - y.n));
    $('.rs-list').innerHTML = sum + order.map((q) => {
      const st = q.vis ? 'awake' : q.on ? 'sleep' : 'off';
      const nm = editing === q.id
        ? `<input class="rs-in" maxlength="18" value="${esc(q.name)}" enterkeyhint="done">`
        : `<span class="nm">${esc(q.name || 'Gjest')}${q.away ? '<em>PÅ NETT</em>' : ''}${q.made ? '<em>TILFELDIG NAVN</em>' : ''}</span>`;
      const acts = editing === q.id
        ? '<button data-a="save">Lagre</button><button data-a="cancel">Avbryt</button>'
        : `<button data-a="away" title="${q.away ? 'Følger på nett: ingen premier' : 'I salen'}">${q.away ? 'På nett' : 'I salen'}</button><button data-a="spot" ${q.on ? '' : 'disabled'}>Spotlight</button><button data-a="rename">Nytt navn</button><button data-a="remove" class="${arming === q.id ? 'arm' : ''}">${arming === q.id ? 'Sikker?' : 'Fjern'}</button>`;
      return `<div class="pr${q.on ? '' : ' off'}" data-id="${esc(q.id)}"><i class="d ${st}"></i><span class="n">${q.n}</span>${nm}<div class="acts">${acts}</div></div>`;
    }).join('');
    const inp = $('.rs-in');
    if (inp) { inp.focus(); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(inp.closest('.pr').dataset.id, inp.value); }); }
  }
  function save(id, v) { v = String(v || '').trim(); if (v) send({ type: 'person-rename', id, name: v }); editing = null; renderPeople(); }
  $('.ppl').addEventListener('click', () => { roomSheet.classList.add('open'); send({ type: 'room-live' }, true); renderPeople(); });
  $('.sheet-x', roomSheet).addEventListener('click', () => { roomSheet.classList.remove('open'); editing = null; arming = null; });
  $('.rs-list').addEventListener('click', (e) => {
    const b = e.target.closest('button'), row = e.target.closest('.pr');
    if (!b || !row) return;
    const id = row.dataset.id, a = b.dataset.a, q = (S.people || []).find((x) => x.id === id);
    if (a === 'away') { send({ type: 'person-away', id, away: !q?.away }); buzz(10); return; }
    if (a === 'spot') { if (send({ type: 'spotlight', id })) { toast(`${q?.name || 'Gjest'} på skjermen`); buzz(12); } return; }
    if (a === 'rename') { editing = id; arming = null; renderPeople(); return; }
    if (a === 'save') { save(id, $('.rs-in')?.value); return; }
    if (a === 'cancel') { editing = null; renderPeople(); return; }
    if (a === 'remove') {
      if (arming === id) { send({ type: 'person-remove', id }); arming = null; buzz([10, 30, 10]); }
      else { arming = id; setTimeout(() => { if (arming === id) { arming = null; renderPeople(); } }, 3000); }
      renderPeople();
    }
  });

  // ---- the pocket lock: 15 s untouched, it dims; the first tap only wakes it (a clicker still works) ----
  const lock = $('.lock');
  let idle = 0;
  const busy = () => $('.sheet.open') || document.activeElement?.tagName === 'INPUT' || gateNow;
  function arm() { clearTimeout(idle); if (!autoLock) return; idle = setTimeout(() => { if (!busy()) lock.hidden = false; else arm(); }, 15000); }
  function setAutoLock(on) { autoLock = on; store.set('remote-autolock', on ? '1' : '0'); if (!on) lock.hidden = true; arm(); }
  addEventListener('pointerdown', () => { if (lock.hidden) arm(); }, true);
  addEventListener('keydown', arm, true);
  lock.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); lock.hidden = true; buzz(8); arm(); });
  arm();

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
