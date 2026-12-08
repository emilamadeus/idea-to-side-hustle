import './presenter.css';
import { createSync } from '../engine/sync.js';
import { relaySend, onRelay, relayState } from '../engine/relay.js';
import QRCode from 'qrcode';

/*
  Presenter console. Lives on the MacBook screen while the audience window
  is full-screen on the TV. Drives the audience window over BroadcastChannel.
*/
export function start(defs) {
  const app = document.getElementById('app');
  app.innerHTML = `
    <header>
      <div class="pos"><b class="cur">–</b><span>/ ${defs.length}</span><em class="stp"></em><span class="sprog" title="Hvor langt steget har kommet"><i></i></span><span class="sready"></span></div>
      <div class="title"></div>
      <div class="status"></div>
      <span class="zoom-btns"><button data-z="overview" title="Zoom ut: hele foredraget (Z / O)">Zoom ut</button></span>
      <span class="design" title="Utseendet på ved.atladeus.com og i lysbildene som viser siden">
        <em>Design</em>${[['skog', 'Skog', '#a8d08d'], ['nordisk', 'Nordisk', '#d2693a'], ['rask', 'Rask', '#ffd23f'], ['peis', 'Peis', '#ff7a2f']]
          .map(([k, n, c]) => `<button data-t="${k}" style="--c:${c}">${n}</button>`).join('')}
      </span>
      <button class="pause-btn" title="Pause (K): alle telefoner viser nedtellingen">Pause</button>
      <button class="pause-btn phone-btn" title="Styr foredraget fra telefonen: skann koden"><i class="ph-dot"></i>Telefon</button>
 <button class="pause-btn room-btn" title="Salen: alle som er med, hvem som er våkne, gi nytt navn, fjern, spotlight">Salen <b class="room-count">0</b></button>
      <button class="pause-btn sync-btn" title="Oppdater telefonene (U): de lastes på nytt og viser det dette steget skal vise">Oppdater telefoner</button>
      <button class="timer" title="Klikk for å starte eller stoppe, dobbeltklikk for å nullstille">00:00</button>
      <div class="clock"></div>
    </header>
    <main>
      <section class="now">
        <div class="cap">Now</div>
        <div class="frame"><iframe class="f-now" tabindex="-1"></iframe></div>
      </section>
      <section class="side">
        <div class="cap">Next</div>
        <div class="frame small"><iframe class="f-next" tabindex="-1"></iframe></div>
        <div class="cap">Notes</div>
        <div class="notes"></div>
      </section>
    </main>
    <footer class="list"></footer>
    <div class="room-panel">
      <div class="rp-head"><div class="rp-cap">Salen</div><div class="rp-stats"></div><button class="rp-x">Lukk</button></div>
      <div class="rp-list"></div>
    </div>
    <div class="phone-panel">
      <div class="php-card">
        <div class="php-qr"></div>
        <div class="php-text">
          <div class="rp-cap">Telefon</div>
          <h3>Styr foredraget fra telefonen</h3>
          <p>Skann koden med kameraet. Laget for iPhone, stående. Telefonen blir en fjernkontroll med notatene, neste lysbilde, pause og alt konsollen har.</p>
          <p class="php-status">Ingen telefon tilkoblet.</p>
          <div class="php-acts"><button class="php-new" title="Lag en ny kode: telefonen som er koblet til nå mister tilgangen">Ny kode</button><button class="php-x">Lukk</button></div>
        </div>
      </div>
    </div>
    <div class="pause-panel">
      <div class="pp-cap">Pause</div>
      <div class="pp-time">5:00</div>
      <input class="pp-range" type="range" min="0" max="10" step="1" value="5" aria-label="Minutter igjen">
      <div class="pp-scale"><span>0</span><span>5</span><span>10 min</span></div>
      <div class="pp-row">
        <button class="pp-arena">Åpne arenaen</button>
        <button class="pp-tio">Åpne Token.io</button>
        <button class="pp-mc">Åpne Merge Conflict</button>
        <button class="pp-go">Start kampen / ny runde (→)</button>
        <button class="pp-end">Fortsett foredraget (K)</button>
      </div>
      <p class="pp-hint">Telefonene viser nedtellingen. Arenaen spilles over pausen og lukkes med A; foredraget venter der du var.</p>
    </div>
    <div class="nolink">
      <p>No audience window connected.</p>
      <button class="open">Open audience window</button>
      <p class="hint">Drag it to the TV, click it, press F for full screen. Then come back here.</p>
    </div>`;

  const $ = (s) => app.querySelector(s);
  const sync = createSync();
  const base = `${location.pathname}?view=preview`;
  const fNow = $('.f-now'), fNext = $('.f-next');
  fNow.src = `${base}#/${defs[0].id}/0`;
  fNext.src = `${base}#/${defs[Math.min(1, defs.length - 1)].id}/0`;

  $('.list').innerHTML = defs.map((d, i) =>
    `<button data-i="${i}"><i>${String(i + 1).padStart(2, '0')}</i>${d.title ?? d.id}</button>`).join('');
  $('.list').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) sync.send({ type: 'cmd', action: 'goto', index: Number(b.dataset.i), step: 0 });
  });
  // the design switch: sets the look for everyone (the site on the phones, and the slides that
  // show it); the active one follows the relay, so a vote's winner lights up here too
  const design = $('.design');
  const markDesign = (t) => design.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  design.addEventListener('click', (e) => {
    const t = e.target.closest('button')?.dataset.t;
    if (t) { relaySend({ type: 'theme-set', theme: t }); markDesign(t); }
  });
  markDesign(relayState.theme);
  onRelay((m) => { if (m.theme) markDesign(m.theme); });

  // "Salen": everyone who joined, whether their phone is on and in front, and three actions each:
  // spotlight (their phone lights up, the TV shows the name), a new name (sticks), remove (they can
  // join again with a new name). The relay sends the list on every change (room-live).
  let room = [];
  const roomPanel = $('.room-panel'), roomList = $('.rp-list');
  const escH = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let editing = null, arming = null, armT = 0;
  const renderRoom = () => {
    const on = room.filter((p) => p.on).length, awake = room.filter((p) => p.vis).length;
    $('.room-count').textContent = String(room.length);
    const net = room.filter((p) => p.away).length;
    $('.rp-stats').innerHTML = `<span><b>${room.length - net}</b> i salen</span>${net ? `<span><b>${net}</b> på nett</span>` : ''}<span><b>${on}</b> tilkoblet</span><span class="${awake < on ? 'warn' : ''}"><b>${awake}</b> våkne</span>`;
    if (!roomPanel.classList.contains('open')) return;
    roomList.innerHTML = room.length ? room.map((p) => {
      const st = p.vis ? 'awake' : p.on ? 'sleep' : 'off';
      const name = editing === p.id
        ? `<span class="rp-who"><input class="rp-in" maxlength="18" value="${escH(p.name)}"><button data-a="save">Lagre</button><button data-a="cancel">Avbryt</button></span>`
        : `<span class="rp-who"><span class="rp-name">${escH(p.name || 'Gjest')}</span>${p.made ? '<em>tilfeldig navn</em>' : ''}${p.lock ? '<em>endret</em>' : ''}${p.away ? '<em class="rp-away">på nett</em>' : ''}</span>`;
      return `<div class="rp-row" data-id="${p.id}"><i class="rp-dot ${st}" title="${{ awake: 'Våken', sleep: 'Tilkoblet, i bakgrunnen', off: 'Ikke tilkoblet' }[st]}"></i><span class="rp-n">${p.n}</span>${name}
        <span class="rp-acts">${editing === p.id ? '' : `<button data-a="away" title="${p.away ? 'Følger på nett: ingen premier, ikke valgt til fjernkontrollen eller SMS-en' : 'I salen'}">${p.away ? 'På nett' : 'I salen'}</button><button data-a="spot" ${p.on ? '' : 'disabled'}>Spotlight</button><button data-a="rename">Nytt navn</button><button data-a="remove" class="${arming === p.id ? 'arm' : ''}">${arming === p.id ? 'Sikker?' : 'Fjern'}</button>`}</span></div>`;
    }).join('') : '<p class="rp-empty">Ingen har blitt med ennå. Telefonene dukker opp her når de blir med på ved.atladeus.com.</p>';
    roomList.querySelector('.rp-in')?.focus();
  };
  onRelay((m) => { if (m.type === 'room-live') { room = m.list || []; renderRoom(); } });
  relaySend({ type: 'room-live' });
  $('.room-btn').addEventListener('click', () => {
    roomPanel.classList.toggle('open');
    // under the header, however many lines it wraps to (the Salen button stays reachable)
    roomPanel.style.top = `${$('header').getBoundingClientRect().bottom}px`;
    if (roomPanel.classList.contains('open')) relaySend({ type: 'room-live' });
    renderRoom();
  });
  $('.rp-x').addEventListener('click', () => { roomPanel.classList.remove('open'); editing = null; });

  // the speaker's phone console: a QR code with a token the relay checks (ved.atladeus.com/remote/).
  // The token is kept here, so the console can be reloaded without pairing the phone again.
  const SITE = import.meta.env.VITE_VED_SITE || 'https://ved.atladeus.com';
  const phonePanel = $('.phone-panel');
  const newToken = () => { const b = crypto.getRandomValues(new Uint8Array(18)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  let token = null;
  try { token = localStorage.getItem('remote-token'); } catch {}
  const pair = (fresh) => {
    if (fresh || !token) { token = newToken(); try { localStorage.setItem('remote-token', token); } catch {} }
    relaySend({ type: 'remote-pair', token });
    const url = `${SITE}/remote/#${token}`;
    const code = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
    const n = code.size;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (code.data[r * n + c]) d += `M${c} ${r}h1v1h-1z`;
    $('.php-qr').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff3e3"/><path d="${d}" fill="#1a120c"/></svg>`;
    $('.php-qr').title = url;
  };
  if (token) pair(false); // the relay may have been reset: tell it the token this console uses
  let phones = 0;
  const showPhones = () => {
    $('.phone-btn').classList.toggle('linked', phones > 0);
    $('.php-status').textContent = phones ? 'Telefonen er tilkoblet. Du kan lukke dette.' : 'Ingen telefon tilkoblet.';
    $('.php-status').classList.toggle('ok', phones > 0);
  };
  onRelay((m) => { if (m.type === 'remote-on') { phones = Number(m.n) || 0; showPhones(); } });
  $('.phone-btn').addEventListener('click', () => {
    const open = !phonePanel.classList.contains('open');
    phonePanel.classList.toggle('open', open);
    phonePanel.style.top = `${$('header').getBoundingClientRect().bottom}px`;
    if (open) pair(false);
  });
  $('.php-new').addEventListener('click', () => pair(true));
  $('.php-x').addEventListener('click', () => phonePanel.classList.remove('open'));
  roomList.addEventListener('click', (e) => {
    const b = e.target.closest('button'), row = e.target.closest('.rp-row');
    if (!b || !row) return;
    const id = row.dataset.id, a = b.dataset.a;
    if (a === 'away') { const p = room.find((x) => x.id === id); relaySend({ type: 'person-away', id, away: !p?.away }); return; }
    if (a === 'spot') { relaySend({ type: 'spotlight', id }); b.textContent = 'Sendt'; setTimeout(renderRoom, 1500); return; }
    if (a === 'rename') { editing = id; arming = null; }
    if (a === 'cancel') editing = null;
    if (a === 'save') { const v = row.querySelector('.rp-in').value.trim(); if (v) relaySend({ type: 'person-rename', id, name: v }); editing = null; }
    if (a === 'remove') {
      if (arming === id) { relaySend({ type: 'person-remove', id }); arming = null; }
      else { arming = id; clearTimeout(armT); armT = setTimeout(() => { arming = null; renderRoom(); }, 3000); }
    }
    renderRoom();
  });
  roomList.addEventListener('keydown', (e) => {
    if (!e.target.classList.contains('rp-in')) return;
    e.stopPropagation(); // typing a name never drives the talk
    if (e.key === 'Enter') e.target.parentElement.querySelector('[data-a="save"]').click();
    if (e.key === 'Escape') { editing = null; renderRoom(); }
  });
  app.querySelector('.zoom-btns').addEventListener('click', (e) => {
    const z = e.target.closest('button')?.dataset.z;
    if (z) sync.send({ type: 'cmd', action: z });
  });

  let linked = false;
  let state = { index: 0, step: 0 };
  // step progress: fills while the step's animation plays; "KLAR" when it is time to click
  const sbar = $('.sprog i'), sready = $('.sready');
  const showProgress = (p, done) => {
    sbar.style.width = `${Math.round(p * 100)}%`;
    sbar.parentElement.classList.toggle('done', done);
    sready.textContent = done ? 'KLAR' : '';
  };
  // the break: mirrors the audience window's pause; drag the slider to set the minutes left
  let pause = { on: false, until: 0, game: '' };
  const pp = $('.pause-panel'), ppTime = $('.pp-time'), ppRange = $('.pp-range');
  const two = (n) => String(n).padStart(2, '0');
  let dragging = false;
  const showPause = () => {
    document.body.classList.toggle('paused', pause.on);
    $('.pause-btn:not(.sync-btn)').classList.toggle('on', pause.on);
    $('.pp-arena').textContent = pause.game === 'arena' ? 'Lukk arenaen (A)' : 'Åpne arenaen (A)';
    $('.pp-tio').textContent = pause.game === 'tokenio' ? 'Lukk Token.io (T)' : 'Åpne Token.io (T)';
    $('.pp-mc').textContent = pause.game === 'merge' ? 'Lukk Merge Conflict (M)' : 'Åpne Merge Conflict (M)';
    $('.pp-go').style.display = pause.game ? '' : 'none';
  };
  setInterval(() => {
    if (!pause.on) return;
    const ms = Math.max(0, pause.until - Date.now()), sec = Math.ceil(ms / 1000);
    ppTime.textContent = `${Math.floor(sec / 60)}:${two(sec % 60)}`;
    if (!dragging) ppRange.value = Math.round(ms / 60000);
  }, 250);
  ppRange.addEventListener('pointerdown', () => { dragging = true; });
  window.addEventListener('pointerup', () => { dragging = false; });
  ppRange.addEventListener('input', () => sync.send({ type: 'cmd', action: 'pause-min', min: Number(ppRange.value) }));
  $('.pause-btn:not(.sync-btn)').addEventListener('click', () => sync.send({ type: 'cmd', action: 'pause' }));
  $('.sync-btn').addEventListener('click', () => sync.send({ type: 'cmd', action: 'phones-sync' }));
  $('.pp-end').addEventListener('click', () => sync.send({ type: 'cmd', action: 'pause' }));
  $('.pp-arena').addEventListener('click', () => sync.send({ type: 'cmd', action: 'pause-arena', game: 'arena' }));
  $('.pp-tio').addEventListener('click', () => sync.send({ type: 'cmd', action: 'pause-arena', game: 'tokenio' }));
  $('.pp-mc').addEventListener('click', () => sync.send({ type: 'cmd', action: 'pause-arena', game: 'merge' }));
  $('.pp-go').addEventListener('click', () => sync.send({ type: 'cmd', action: 'next' }));

  sync.on((m) => {
    if (m.type === 'pause') { pause = m; showPause(); return; }
    if (m.type === 'progress') { showProgress(m.p, m.done); return; }
    if (m.type !== 'state') return;
    linked = true;
    document.body.classList.add('linked');
    state = m;
    render();
    if (!timer.running && !timer.elapsed && (m.index > 0 || m.step > 0)) timer.toggle();
  });
  sync.send({ type: 'hello' });
  setInterval(() => { if (!linked) sync.send({ type: 'hello' }); }, 1000);
  $('.open').addEventListener('click', () => window.open(`${location.pathname}${location.hash}`, 'audience'));

  function stepsOf(i) { return Math.max(1, defs[i]?.steps ?? 1); }

  function render() {
    const { index, step } = state;
    const def = defs[index];
    $('.cur').textContent = index + 1;
    $('.stp').textContent = stepsOf(index) > 1 ? `step ${step + 1}/${stepsOf(index)}` : '';
    $('.title').textContent = def.title ?? def.id;
    $('.status').textContent = state.black ? 'SVART SKJERM' : '';
    document.body.classList.toggle('black', !!state.black);

    setHash(fNow, def.id, step);
    let ni = index, ns = step + 1;
    if (ns >= stepsOf(index)) { ni = index + 1; ns = 0; }
    if (ni < defs.length) setHash(fNext, defs[ni].id, ns);
    $('.side .frame.small').classList.toggle('end', ni >= defs.length);

    const notes = Array.isArray(def.notes) ? def.notes : [def.notes ?? ''];
    $('.notes').innerHTML = notes.map((n, i) =>
      `<p class="${i === step ? 'on' : i < step ? 'past' : ''}">${n || '<span class="empty">—</span>'}</p>`).join('');
    $('.notes p.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    app.querySelectorAll('.list button').forEach((b, i) => b.classList.toggle('on', i === index));
    app.querySelector('.list button.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }

  function setHash(frame, id, step) {
    const h = `#/${id}/${step}`;
    try {
      if (frame.contentWindow?.location.hash !== h) frame.contentWindow.location.hash = h;
    } catch { frame.src = `${base}${h}`; }
  }

  // Timer
  const timer = {
    running: false, elapsed: 0, t0: 0,
    toggle() {
      if (this.running) this.elapsed += Date.now() - this.t0;
      else this.t0 = Date.now();
      this.running = !this.running;
    },
    reset() { this.running = false; this.elapsed = 0; },
    value() { return this.elapsed + (this.running ? Date.now() - this.t0 : 0); },
  };
  $('.timer').addEventListener('click', () => timer.toggle());
  $('.timer').addEventListener('dblclick', () => timer.reset());
  const fmt = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  setInterval(() => {
    $('.timer').textContent = fmt(timer.value());
    $('.timer').classList.toggle('paused', !timer.running);
    $('.clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, 250);

  // Keys: same as the audience window, forwarded as commands.
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const send = (action) => { e.preventDefault(); sync.send({ type: 'cmd', action }); };
    if (e.target?.closest?.('input')) return;
    if (e.key === 'k' || e.key === 'K') { send('pause'); return; }
    if (e.key === 'u' || e.key === 'U') { send('phones-sync'); return; }
    if (pause.on) {
      // paused: arrows set the minutes, A opens/closes the arena, → starts its fight
      if (e.key === 'a' || e.key === 'A') send('pause-arena');
      else if (e.key === 't' || e.key === 'T') { e.preventDefault(); sync.send({ type: 'cmd', action: 'pause-arena', game: 'tokenio' }); }
      else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); sync.send({ type: 'cmd', action: 'pause-arena', game: 'merge' }); }
      else if (e.key === 'Escape' && pause.game) { e.preventDefault(); sync.send({ type: 'cmd', action: 'pause-arena', game: pause.game }); } // back to the pause sheet
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const min = Math.round(Math.max(0, pause.until - Date.now()) / 60000) + (e.key === 'ArrowUp' ? 1 : -1);
        sync.send({ type: 'cmd', action: 'pause-min', min: Math.max(0, Math.min(10, min)) });
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') send('next');
      return;
    }
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': send('next'); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': send('prev'); break;
      case 'b': case 'B': case '.': send('black'); break;
      case 'o': case 'O': send('overview'); break;
      case 'z': send('zoom-out'); break;
      case 'Z': send('zoom-in'); break;
      case 'Escape': send('zoom-close'); break;
      case 't': case 'T': timer.toggle(); break;
    }
  });
}
