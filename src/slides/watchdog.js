import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { codeApp } from '../engine/console.js';
import { relaySend, onRelay } from '../engine/relay.js';
import { glow, lit, burst } from '../engine/juice.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));

/*
  Tip: a watchdog checks every session every 10 minutes. Shown in the Claude Code app: the
  master session runs the check, the sidebar shows what each session is doing. Night shift.
    0. Asked in plain words in the master session. The clock starts at 22:00.
    1. 23:40 two sessions wait for each other. The master breaks the tie.
    2. 02:20 one session has gone quiet. Told to continue.
    3. 03:30 RAM lock: a session can't run its tests; finished sessions still hold dev servers.
    4. 04:20 Varsler (opened) reaches 400k and auto-compacts, instead of a new session.
    5. 05:10 a helper finished without saying so; the master tells its lead.
    6. 06:00 everything done.

  The room keeps watch too (live only): step 0 hands every joined phone a session
  (Varsler, Kamera-API, Tester). At steps 1, 2 and 5 that session's phones get an alarm with
  a Fortsett button; the card under the clock shows who answered first and how fast, or that
  nobody did. Step 6 ends the shift.

  The night is drawn, not just counted: a window under the title goes from moon and stars to dawn
  as the clock runs. Each round a flashlight beam sweeps the session rows; the problem shows as a
  sign on its row (a padlock between two rows that wait on each other, zzz, a red RAM gauge, an
  unread envelope from a helper) and leaves when the master has sorted it. The log comments.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    window     x 80–520, y 268–438 (the night outside)
    signs      on the sidebar rows, x 760–806 (rows y 236 / 294 / 352 / 410, 50 tall)
    clock      x 80–520, y 470–610 (time + round) · the night's progress bar y 618–628
    room card  x 80–520, y 640–760 (live only): the last alarm, who answered and how fast, and the
               room's watch list (who answered most, fastest first) on one line
    app        x 560–1480, y 150–760
*/

const AX = 560, AY = 150, AW = 920, AH = 610;
const ROUNDS = [22 * 60, 23 * 60 + 40, 26 * 60 + 20, 27 * 60 + 30, 28 * 60 + 20, 29 * 60 + 10, 30 * 60];
const OK = '#8fe3a2', WARN = '#ffd23f';

export default {
  id: 'watchdog',
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: 'Vakta',
  steps: 7,
  notes: [
    'For å unngå at agenten slutter å jobbe, start en vakt som sjekker inn hvert 10. minutt. Start den i master-sessionen, så håndterer den alle de andre.',
    'To sessions venter på hverandre. Master bryter låsen.',
    'En session har stoppet uten å si fra. Den får beskjed om å fortsette.',
    'RAM-lås: testene får ikke kjøre, ferdige sessions holder fortsatt dev-servere. Master stopper dem.',
    'Konteksten fylles. Auto-compact ved 400k i stedet for ny session.',
    'Hjelperen ble ferdig uten å si fra. Master sier fra til leaden.',
    'Med vakta gående kan du trygt legge deg uten å være redd for at agenten ikke har jobbet gjennom natten. Om det ikke var for den automatiske oppdateringen som startet ti minutter etter at du tok kvelden.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Sessions</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.2)">La en vakt gå runden<br>hvert <em>10. minutt</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1000, cy: 440 });
    const tip = ctx.$('.tip');
    let P = {};

    // the room's watch: a card under the clock, live only
    const SESS = ['Varsler', 'Kamera-API', 'Tester'];
    const card = document.createElement('div');
    card.style.cssText = `position:absolute;left:calc(var(--u)*5);top:calc(var(--u)*40);width:calc(var(--u)*27.5);padding:calc(var(--u)*1) calc(var(--u)*1.4);
      border-radius:calc(var(--u)*0.8);border:2px solid var(--deco);background:#1d1510;font:700 calc(var(--u)*1.25)/1.35 var(--font-mono);color:var(--fg);opacity:0`;
    card.dataset.unit = '';
    el.append(card);
    // a layer over the card for its bursts (the card is HTML over the slide's svg)
    const top = D.el('svg', { viewBox: '0 0 1600 900', class: 'draw full', preserveAspectRatio: 'xMidYMid meet', style: 'pointer-events: none' }, el);
    const W = { k: null, timer: null, board: {} };
    const say = (html, color = 'var(--deco)', pop = false) => {
      card.innerHTML = html; card.style.borderColor = color;
      card.style.boxShadow = `0 calc(var(--u)*.5) 0 #070403, 0 0 calc(var(--u)*1.6) ${color === 'var(--deco)' ? 'transparent' : color}55`;
      if (pop) gsap.fromTo(card, { opacity: 0, y: 14, scale: 1.08 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(2.2)' });
      else gsap.fromTo(card, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' });
    };
    // the room's watch list: who answered most alarms, fastest first
    const ranking = () => {
      const r = Object.entries(W.board).sort((a, b) => b[1].n - a[1].n || a[1].best - b[1].best).slice(0, 3);
      if (!r.length) return '';
      return `<div style="margin-top:calc(var(--u)*.4);font-size:.85em;color:var(--muted)">${r.map(([name, v], k) =>
        `<span style="color:${k ? 'var(--fg)' : WARN}">${k + 1}. ${name}${v.n > 1 ? ` ×${v.n}` : ''}</span>`).join(' &nbsp;·&nbsp; ')}</div>`;
    };
    const alarm = (k, text, live) => {
      if (!live) return;
      relaySend({ type: 'watch-alert', k, text });
      W.k = k;
      say(`<span style="color:${WARN}">● SALEN · ${SESS[k].toUpperCase()}</span><br>Vakta i salen har fått alarm …${ranking()}`, WARN);
      gsap.fromTo(card, { x: -5 }, { x: 5, duration: 0.06, repeat: 7, yoyo: true, ease: 'sine.inOut', onComplete: () => gsap.set(card, { x: 0 }) });
      clearTimeout(W.timer);
      W.timer = setTimeout(() => { if (W.k === k) { W.k = null; relaySend({ type: 'watch-calm' }); say(`<span style="color:var(--muted)">○ ${SESS[k].toUpperCase()}</span><br>Ingen i salen svarte. Master tok den.${ranking()}`); } }, 15000);
    };
    const offRelay = onRelay((m) => {
      if (m.type === 'watch-roster' && m.roster) {
        const n = m.roster.reduce((a, r) => a + r.length, 0);
        if (n) say(`<span style="color:${OK}">● SALEN HOLDER VAKT</span><br>${SESS.map((s, k) => `${s} ${m.roster[k]?.length || 0}`).join(' · ')}`, OK);
      }
      if (m.type === 'watch-acked' && m.k === W.k) {
        W.k = null; clearTimeout(W.timer);
        const b = (W.board[m.name] ||= { n: 0, best: Infinity });
        b.n += 1; b.best = Math.min(b.best, m.ms);
        say(`<span style="color:${OK}">✓ ${SESS[m.k].toUpperCase()}</span><br><b class="wd-who" style="display:inline-block;font-family:var(--font-display);font-size:1.5em">${m.name}</b> trykket Fortsett · ${(m.ms / 1000).toFixed(1).replace('.', ',')} s${ranking()}`, OK, true);
        const who = card.querySelector('.wd-who');
        if (who) gsap.fromTo(who, { scale: 1.5, transformOrigin: '0% 70%' }, { scale: 1, duration: 0.7, delay: 0.15, ease: 'elastic.out(1, 0.4)' });
        const tl = ctx.track(gsap.timeline());
        boom(tl, top, 300, 690, 0.15, { n: 24, spread: 260, coins: 4 });
        D.milestone(1);
      }
    });

    const reset = () => { svg.innerHTML = ''; top.innerHTML = ''; delete svg.__k; delete top.__k; P = {}; };

    // ---- the night outside: a window that goes from moon and stars to dawn ----
    const WX = 80, WY = 268, WW = 440, WH = 170;
    const progress = (k) => (ROUNDS[k] - ROUNDS[0]) / (ROUNDS[6] - ROUNDS[0]);
    function windowArt() {
      const g = D.g(svg, { 'data-unit': '' });
      const id = `wd-sky-${Math.random().toString(36).slice(2, 7)}`;
      D.el('rect', { x: WX, y: WY, width: WW, height: WH }, D.el('clipPath', { id }, g));
      const sky = D.g(g, { 'clip-path': `url(#${id})` });
      D.el('rect', { x: WX, y: WY, width: WW, height: WH, style: 'fill: #0b1428' }, sky);
      const grad = D.el('linearGradient', { id: `${id}-d`, x1: 0, y1: 1, x2: 0, y2: 0 }, D.el('defs', {}, g));
      D.el('stop', { offset: 0, 'stop-color': '#ff8a3d' }, grad); D.el('stop', { offset: 0.45, 'stop-color': '#c9705a' }, grad); D.el('stop', { offset: 1, 'stop-color': '#2b3a5e' }, grad);
      const mg = D.el('radialGradient', { id: `${id}-m` }, grad.parentNode);
      D.el('stop', { offset: 0, 'stop-color': '#fff3c4', 'stop-opacity': 0.45 }, mg); D.el('stop', { offset: 1, 'stop-color': '#fff3c4', 'stop-opacity': 0 }, mg);
      P.dawn = D.el('rect', { x: WX, y: WY, width: WW, height: WH, style: `fill: url(#${id}-d)`, opacity: 0 }, sky);
      P.stars = D.g(sky);
      [[112, 296, 2.2], [168, 330, 1.6], [236, 290, 2], [300, 318, 1.5], [372, 300, 2.2], [430, 336, 1.7], [488, 296, 1.5], [140, 372, 1.4], [460, 380, 1.6]]
        .forEach(([cx, cy, r]) => D.el('circle', { cx, cy, r, style: 'fill: #fff3e3' }, P.stars));
      P.moon = D.g(sky);
      D.el('circle', { cx: 4, cy: 4, r: 46, style: `fill: url(#${id}-m)` }, P.moon);
      D.p(P.moon, 'M0 -22 a22 22 0 1 0 22 26 a18 18 0 1 1 -22 -26 Z', '', { style: 'fill: #ffd23f; filter: drop-shadow(0 0 6px rgba(255,210,63,.8))' });
      // the sun, under the horizon until morning
      P.sun = D.g(sky, { opacity: 0 });
      D.el('circle', { cx: WX + WW * 0.7, cy: WY + 150, r: 60, style: `fill: url(#${id}-m)` }, P.sun);
      D.el('circle', { cx: WX + WW * 0.7, cy: WY + 150, r: 26, style: 'fill: #ffcf5a; filter: drop-shadow(0 0 10px rgba(255,190,80,.9))' }, P.sun);
      // rooftops on the horizon
      D.p(sky, `M${WX} ${WY + WH} V${WY + 140} l40 -18 l40 18 V${WY + 128} h60 v12 l30 -14 l30 14 V${WY + WH} Z M${WX + 300} ${WY + WH} V${WY + 132} l36 -16 l36 16 v8 h68 V${WY + WH} Z`, '', { style: 'fill: #120c08' });
      D.el('rect', { x: WX - 4, y: WY - 4, width: WW + 8, height: WH + 8, rx: 6, style: 'fill: none; stroke: #6b4a30', 'stroke-width': 8 }, g);
      D.el('rect', { x: WX - 4, y: WY - 4, width: WW + 8, height: WH + 8, rx: 6, style: 'fill: none; stroke: #b98a5e', 'stroke-width': 2.5 }, g);
      D.p(g, `M${WX + WW / 2} ${WY} V${WY + WH} M${WX} ${WY + WH / 2} H${WX + WW}`, '', { style: 'fill: none; stroke: #6b4a30', 'stroke-width': 6, 'data-bg': '' });
      D.p(g, `M${WX + 8} ${WY + 6} L${WX + 90} ${WY + 6} L${WX + 8} ${WY + 70} Z`, '', { style: 'fill: #fff; opacity: .05', 'data-bg': '' });
      // the window sill
      D.el('rect', { x: WX - 14, y: WY + WH + 4, width: WW + 28, height: 10, rx: 3, style: `fill: ${lit(svg, '#8a6040', { hi: 0.4, lo: 0.3 })}; stroke: #1a120c`, 'stroke-width': 2, 'data-bg': '' }, g);
      return g;
    }
    const moonAt = (p) => [WX + 60 + p * (WW - 120), WY + 70 - Math.sin(p * Math.PI) * 30];
    function sky(tl, k, at, d) {
      const p = progress(k), [mx, my] = moonAt(p);
      tl.to(P.moon, { x: mx, y: my + (p > 0.85 ? 60 : 0), duration: d, ease: 'power1.inOut' }, at);
      tl.to(P.stars, { opacity: Math.max(0, 1 - Math.max(0, p - 0.55) / 0.35), duration: d }, at);
      tl.to(P.dawn, { opacity: Math.max(0, (p - 0.6) / 0.4), duration: d }, at);
      if (P.sun) tl.to(P.sun, { opacity: p >= 1 ? 1 : 0, y: p >= 1 ? -50 : 0, duration: d * 1.2, ease: 'power2.out' }, at + d * 0.3);
      if (P.bar) tl.to(P.bar, { attr: { width: Math.max(10, 440 * p) }, duration: d, ease: 'power1.inOut' }, at);
    }

    // ---- the round: a flashlight beam down the session rows, and signs on the rows ----
    const ROWY = { master: 236, varsler: 294, kamera: 352, tester: 410 };
    function sweep(tl, at) {
      const b = D.el('rect', { x: 570, y: ROWY.master - 4, width: 234, height: 50, rx: 8, style: 'fill: #ffd23f; filter: blur(4px)', opacity: 0, 'data-bg': '', 'data-overlap-ok': '' }, svg);
      tl.to(b, { opacity: 0.28, duration: 0.15 }, at);
      tl.to(b, { attr: { y: ROWY.tester - 4 }, duration: 0.9, ease: 'none' }, at);
      tl.to(b, { opacity: 0, duration: 0.25, onComplete: () => b.remove() }, at + 0.9);
    }
    function sign(kind, key) {
      const g = D.g(svg, { 'data-overlap-ok': '', opacity: 0 });
      const x = 784, y = ROWY[key] + 21;
      g.dataset.o = kind === 'lock' ? `${x} ${(ROWY.varsler + ROWY.kamera) / 2 + 25}` : `${x} ${y}`;
      if (kind === 'lock') {
        // between Varsler and Kamera-API: a padlock on a chain that ties the two rows
        const ly = (ROWY.varsler + ROWY.kamera) / 2 + 25;
        D.p(g, `M${x} ${ROWY.varsler + 30} V${ROWY.kamera + 20}`, '', { style: `fill: none; stroke: ${WARN}`, 'stroke-width': 3, 'stroke-dasharray': '5 4' });
        D.p(g, `M${x - 7} ${ly - 4} v-6 a7 7 0 0 1 14 0 v6`, '', { style: `fill: none; stroke: ${WARN}`, 'stroke-width': 3 });
        D.el('rect', { x: x - 11, y: ly - 4, width: 22, height: 17, rx: 3, style: `fill: ${WARN}; stroke: #1a120c`, 'stroke-width': 2 }, g);
      }
      if (kind === 'zzz') D.text(g, x - 14, y + 6, 'zzz', 'zz', { style: `font: 800 20px var(--font-display); fill: ${WARN}` });
      if (kind === 'ram') {
        D.el('rect', { x: x - 16, y: y - 9, width: 32, height: 14, rx: 3, style: 'fill: #1d1510; stroke: #ff6f9c', 'stroke-width': 2 }, g);
        D.el('rect', { x: x - 14, y: y - 7, width: 28, height: 10, rx: 2, style: 'fill: #ff6f9c' }, g);
        D.text(g, x, y + 22, 'RAM', 'rm', { 'text-anchor': 'middle', style: 'font: 700 11px var(--font-mono); fill: #ff6f9c' });
      }
      if (kind === 'mail') {
        D.el('rect', { x: x - 15, y: y - 10, width: 30, height: 21, rx: 3, style: `fill: #fff3e3; stroke: #1a120c`, 'stroke-width': 2 }, g);
        D.p(g, `M${x - 15} ${y - 9} L${x} ${y + 2} L${x + 15} ${y - 9}`, '', { style: 'fill: none; stroke: #1a120c', 'stroke-width': 2 });
        D.el('circle', { cx: x + 14, cy: y - 10, r: 6, style: 'fill: #ff6f9c; stroke: #1a120c', 'stroke-width': 1.5 }, g);
      }
      return g;
    }
    // signs sit a size up from their drawing (TV), and pop in on their own row
    const show = (tl, g, at) => tl.fromTo(g, { opacity: 0, scale: 2.6, svgOrigin: g.dataset.o }, { opacity: 1, scale: 1.35, svgOrigin: g.dataset.o, duration: 0.55, ease: 'elastic.out(1, 0.5)' }, at);
    const hide = (tl, g, at) => tl.to(g, { opacity: 0, scale: 0.6, svgOrigin: g.dataset.o, duration: 0.35, ease: 'back.in(2)' }, at);
    const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
    const showTime = (m) => {
      P.time.textContent = hhmm(m);
      P.round.textContent = `RUNDE ${Math.floor((m - ROUNDS[0]) / 10)}`;
    };
    const night = (tl, k, at, d = 1.4) => {
      sky(tl, k, at, d);
      const s = { m: ROUNDS[k - 1] };
      tl.to(s, { m: ROUNDS[k], duration: d, ease: 'power1.inOut', onUpdate: () => showTime(s.m) }, at);
      tl.call(() => showTime(ROUNDS[k]), null, at + d);
      tl.fromTo(P.time, { scale: 1.12, svgOrigin: '80 530' }, { scale: 1, svgOrigin: '80 530', duration: 0.5, ease: 'elastic.out(1, 0.45)', immediateRender: false }, at + d);
    };

    const play = (i, instant) => {
      const tl = gsap.timeline();
      const live = !instant && !ctx.deck?.instant;
      // an alarm belongs to its step: moving on, the master takes one nobody answered
      if (W.k !== null) { W.k = null; clearTimeout(W.timer); relaySend({ type: 'watch-calm' }); }
      const S = P.app?.sessions;
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        // clock
        const ck = D.g(svg, { 'data-unit': '' });
        P.time = D.text(ck, 80, 548, '22:00', 'tm', { style: 'font: 800 72px var(--font-display); fill: var(--fg)' });
        P.round = D.text(ck, 84, 604, 'RUNDE 0', 'rd', { style: 'font: 700 20px var(--font-mono); letter-spacing: .14em; fill: var(--accent-2)' });
        // the night's progress: 22:00 to 06:00
        const bar = D.g(svg, { 'data-bg': '' });
        D.el('rect', { x: 80, y: 618, width: 440, height: 10, rx: 5, style: 'fill: #0e0906; stroke: #4a3c30', 'stroke-width': 2 }, bar);
        P.bar = D.el('rect', { x: 80, y: 618, width: 10, height: 10, rx: 5, style: `fill: ${lit(svg, '#ffd23f', { hi: 0.4, lo: 0.3 })}; filter: drop-shadow(0 0 5px rgba(255,210,63,.6))` }, bar);
        tl.fromTo(bar, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.6);
        tl.fromTo(ck, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5);
        const win = windowArt();
        const [mx, my] = moonAt(0);
        gsap.set(P.moon, { x: mx, y: my });
        tl.fromTo(win, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.4);
        // the app: a master session and three working sessions
        const app = codeApp(svg, AX, AY, AW, AH, { size: 18 });
        tl.fromTo(app.root, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5 }, 0.2);
        const m = app.session('master', 'Master', 'work');
        [['varsler', 'Varsler'], ['kamera', 'Kamera-API'], ['tester', 'Tester']].forEach(([k, n]) => app.session(k, n, 'work'));
        app.show(tl, 'master', 0.2);
        m.user(tl, 'Sjekk alle sessions hvert 10. minutt.', 0.8);
        m.say(tl, 'Ok. Første runde 22:10.', 1.5);
        m.ctx(tl, 40, 0.8, 0.5);
        // inside Varsler (opened in step 4)
        const v = app.sessions.varsler;
        v.user(tl, 'Lag varsler.', 0);
        v.tool(tl, 'Edit', 'src/varsler/push.ts', '+64 −8', 0);
        v.tool(tl, 'Bash', 'npm test', '18 bestått', 0);
        v.ctx(tl, 340, 0, 0.1);
        P.app = app; P.m = m;
        if (live) W.board = {};
        tl.call(() => relaySend({ type: 'watch-start', sessions: SESS }, live), null, 1.5);
      }

      if (i === 1) {
        // 23:40 two sessions wait for each other
        night(tl, 1, 0);
        sweep(tl, 0.4);
        S.varsler.state(tl, 'block', 0.8); S.kamera.state(tl, 'block', 1.0);
        const lock = sign('lock', 'varsler'); show(tl, lock, 1.1); hide(tl, lock, 3.2);
        P.m.fadeOld(tl, 1.4);
        P.m.say(tl, 'Runde 10: Varsler og Kamera-API venter på hverandre.', 1.6, { color: WARN });
        tl.call(() => alarm(0, 'Venter på Kamera-API.', live), null, 1.6);
        P.m.say(tl, '→ Varsler: ta migreringen først.', 2.6);
        S.varsler.state(tl, 'work', 3.2); S.kamera.state(tl, 'work', 3.8);
      }

      if (i === 2) {
        // 02:20 one session has gone quiet
        night(tl, 2, 0);
        sweep(tl, 0.4);
        S.tester.state(tl, 'idle', 0.8);
        const z = sign('zzz', 'tester'); show(tl, z, 1.0); hide(tl, z, 3.0);
        tl.to(z, { y: -4, duration: 0.6, yoyo: true, repeat: 2, ease: 'sine.inOut' }, 1.3);
        P.m.fadeOld(tl, 1.2);
        P.m.say(tl, 'Runde 26: Tester har stått stille siden 02:14.', 1.4, { color: WARN });
        tl.call(() => alarm(2, 'Stått stille siden 02:14.', live), null, 1.4);
        P.m.say(tl, '→ Tester: fortsett.', 2.4);
        S.tester.state(tl, 'work', 3.0);
      }

      if (i === 3) {
        // 03:30 RAM lock
        night(tl, 3, 0);
        sweep(tl, 0.4);
        S.kamera.state(tl, 'block', 0.8);
        const ram = sign('ram', 'kamera'); show(tl, ram, 1.0); hide(tl, ram, 3.9);
        P.m.fadeOld(tl, 1.2);
        P.m.say(tl, 'Runde 33: Kamera-API får ikke kjørt testene. For lite ledig minne.', 1.4, { color: WARN });
        P.m.tool(tl, 'Bash', 'ps: 2 dev-servere fra ferdige sessions', '6,1 GB', 2.4);
        P.m.tool(tl, 'Bash', 'kill 4121 4388', '6,1 GB frigjort', 3.2, { tone: OK });
        S.kamera.state(tl, 'work', 3.9);
      }

      if (i === 4) {
        // 04:20 Varsler fills its context; auto-compact at 400k
        night(tl, 4, 0);
        const v = S.varsler;
        P.app.show(tl, 'varsler', 0.4);
        P.mk = P.app.mark(400);
        tl.fromTo(P.mk, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.8);
        v.fadeOld(tl, 0.8);
        v.ctx(tl, 400, 1.0, 1.2);
        const sp = v.spin(tl, 'Compacting conversation', 2.2, { from: 0, to: 14, dur: 1.0 });
        sp.end(tl, 3.3, '✓ Komprimert: 400k → 60k', 'ok');
        v.ctx(tl, 60, 3.3, 0.5);
        v.say(tl, 'Fortsetter med push-varsler.', 4.0);
      }

      if (i === 5) {
        // 05:10 a helper finished and never said so
        night(tl, 5, 0);
        P.app.show(tl, 'master', 0.4);
        tl.to(P.mk, { opacity: 0, duration: 0.3 }, 0.4);
        sweep(tl, 0.5);
        S.kamera.state(tl, 'block', 0.9);
        const mail = sign('mail', 'kamera'); show(tl, mail, 1.1); hide(tl, mail, 3.2);
        P.m.fadeOld(tl, 1.2);
        P.m.say(tl, 'Runde 43: hjelperen til Kamera-API ble ferdig 04:32 uten å si fra.', 1.4, { color: WARN });
        tl.call(() => alarm(1, 'Hjelperen ble ferdig 04:32 uten å si fra.', live), null, 1.4);
        P.m.say(tl, '→ Kamera-API: hent resultatet.', 2.6);
        S.kamera.state(tl, 'work', 3.2);
      }

      if (i === 6) {
        // 06:00 morning
        night(tl, 6, 0, 1.0);
        ['varsler', 'kamera', 'tester'].forEach((k, n) => S[k].state(tl, 'done', 1.0 + n * 0.35));
        P.m.fadeOld(tl, 1.8);
        P.m.say(tl, '06:00. Alt ferdig.', 2.2, { color: OK });
        S.master.state(tl, 'done', 2.4);
        boom(tl, svg, 300, 360, 1.4, { n: 30, spread: 300, coins: 4 });
        tl.call(() => D.milestone(1.2), null, 1.4);
        if (live) tl.call(() => { if (Object.keys(W.board).length) say(`<span style="color:${OK}">☀ MORGEN · VAKTLISTA</span>${ranking()}`, OK, true); }, null, 2.4);
        tl.call(() => relaySend({ type: 'watch-end' }, live), null, 2.4);
      }
      // focus: the session this round is about stays lit in the sidebar; the others step back
      // (master stays lit while it speaks; in step 4 Varsler is open, so master steps back too)
      const HOT = { 1: ['varsler', 'kamera'], 2: ['tester'], 3: ['kamera'], 4: ['varsler'], 5: ['kamera'] };
      if (HOT[i]) ctx.dim(tl, () => ['master', 'varsler', 'kamera', 'tester'].filter((k) => !HOT[i].includes(k) && (k !== 'master' || i === 4)).map((k) => P.app.sessions[k].row), 0.7);
      return tl;
    };

    const st = D.stepper(ctx, { reset, play });
    return { ...st, dispose() { offRelay(); clearTimeout(W.timer); relaySend({ type: 'watch-end' }); } };
  },
};
