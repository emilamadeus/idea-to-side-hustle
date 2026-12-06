import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { attempt, rr, wrap } from '../engine/props.js';
import { codeApp } from '../engine/console.js';
import { onRelay, relaySend, relayControl } from '../engine/relay.js';
import { glow, lit, floor, burst, slam, card3d, goldText } from '../engine/juice.js';
import { relayState } from '../engine/relay.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));
const land = (tl, node, x, y, at, o = {}) => { const h = slam(tl, node, x, y, at, o); if (o.burst !== false) hush(node.parentNode.lastElementChild); return h; };

/*
  Tip: let it notify you, and reach it from anywhere. Shown in the Claude Code app on the
  laptop, and on your phone.
    0. Attempt 1, no notifications: Kamera-API stops on a question. The phone stays dark;
       the wait runs to 2 h 40 min.
    1. Attempt 2 (new session), notifications: same question; the phone lights up, you open
       it there and answer "Ja"; the laptop session carries on.
    2. Cloud sessions when the machine isn't running: the phone sends the task, then you lock it.
       The cloud works through five slow stages: klon (ping to GitHub, pong back), rett, test,
       commit (ping to GitHub, the commit lands), varsle (ping to the phone, which wakes and
       vibrates). Then the cloud idles, its spinner still turning.
    3. The remote goes to the room: one random phone gets a big Neste button. When that person
       taps it, the deck moves on by itself. The presenter can still click on at any time.
       card x 560–1480, y 230–620: label y 300, name y 420, line y 480, status y 560

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    phone      x 126–394, y 248–768 (screen inset 8; status bar y +24–40; home bar y PH-18)
    attempt    x 560–960, y 120–154
    app        x 560–1480, y 170–760
    step 2     task arrow x 404–500 (y 440), notify arrow back (y 612); cloud x 470–1110, y 240–650:
               spinner y 360–470, status y 524, stage pills x 600–992 y 556–592, bar y 604;
               ping/pong arrows x 1084–1194 (y 440 out, y 500 back); GitHub x 1206–1480, y 330–600;
               the laptop, closed and off, x 1250–1450, y 636–780 (label y 768)
    step 1     link phone → laptop session x 402–554, y 464 ("SAMME SESSION" above); the Ja travels it
*/

const AX = 560, AY = 170, AW = 920, AH = 590;
const PX = 130, PY = 248, PW = 260, PH = 520;
const OK = '#8fe3a2', WARN = '#ffd23f', FG = '#f3e9da', MUTED = '#9a8a78';
const TIP0 = 'Få <em>varsel</em> når sessionen<br>trenger deg.';
const TIP2 = '<em>Cloud sessions</em> når<br>maskinen ikke kjører.';
const TIP3 = 'Fjernkontrollen<br>til <em>salen</em>.';
const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];

export default {
  id: 'remote',
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: 'Varsler og fjernstyring',
  steps: 4,
  notes: [
    'Uten varsler: sessionen spør om noe og venter. Du er et annet sted. To timer og førti minutter.',
    'Med varsler: telefonen lyser opp, du svarer ja derfra, sessionen går videre.',
    'Maskinen er av? Start en cloud session fra telefonen og lås den. Den kloner, retter, tester, committer, og varselet vekker telefonen.',
    'Nå får en av dere fjernkontrollen. Du bestemmer når vi går videre. (Klikk selv om det drøyer.)',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Fjernstyring</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*2.8)">${TIP0}</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 900, cy: 470 });
    const tip = ctx.$('.tip');
    let P = {};
    let loops = [];

    const reset = () => { loops.forEach((l) => l.kill()); loops = []; clearTimeout(spin.t); spin.on = false; svg.innerHTML = ''; delete svg.__k; P = {}; tip.innerHTML = TIP0; gsap.set(tip, { opacity: 1 }); };
    // step 3: one phone in the room holds the next button
    let holding = false;
    const endClicker = () => { if (holding) { holding = false; relaySend({ type: 'clicker-end' }); } };
    const offRelay = onRelay((m) => {
      if (!P.rc) return;
      if (m.type === 'clicker-holder') {
        spin.target = m.p || null;
        if (!spin.on) reveal();
      }
      if (m.type === 'clicker-next' && holding && relayControl) {
        holding = false;
        P.rc.status.textContent = `${m.p?.name || 'Salen'} klikket.`;
        const tl = ctx.track(gsap.timeline());
        tl.fromTo(P.rc.status, { opacity: 0, scale: 1.6, svgOrigin: '1020 553' }, { opacity: 1, scale: 1, svgOrigin: '1020 553', duration: 0.5, ease: 'back.out(3)' });
        boom(tl, svg, 1020, 420, 0.05, { n: 34, spread: 380, coins: 6 });
        tl.call(() => D.milestone(1.2), null, 0.05);
        setTimeout(() => { if (P.rc) ctx.deck?.next?.(); }, 900);
      }
    });
    const mono = (wt, sz, c) => ({ style: `font: ${wt} ${sz}px var(--font-mono); fill: ${c}` });
    // who gets the remote: the room's names flick past, slowing down, and the chosen one lands
    const spin = { on: false, t: 0, target: undefined };
    const NAME = (c) => `font: 800 96px var(--font-display); letter-spacing: -.04em; fill: ${c}`;
    function roulette() {
      const names = (relayState.people || []).map((q) => q).filter((q) => q?.name);
      if (names.length < 2 || !P.rc) return;
      spin.on = true;
      let k = 0, wait = 55;
      const t0 = Date.now();
      const tick = () => {
        if (!P.rc) { spin.on = false; return; }
        const q = names[k++ % names.length];
        P.rc.name.textContent = q.name;
        P.rc.name.setAttribute('style', `${NAME(DOT[((q.n || 1) - 1) % DOT.length])}; opacity: .75`);
        gsap.fromTo(P.rc.name, { y: -18 }, { y: 0, duration: Math.min(0.2, wait / 1000), ease: 'power2.out' });
        wait *= 1.13;
        if (Date.now() - t0 > 1700 && spin.target !== undefined) { spin.on = false; reveal(); return; }
        spin.t = setTimeout(tick, wait);
      };
      tick();
    }
    function reveal() {
      if (!P.rc) return;
      const p = spin.target;
      if (p) {
        P.rc.name.textContent = p.name;
        P.rc.name.setAttribute('style', NAME(DOT[((p.n || 1) - 1) % DOT.length]));
        P.rc.line.textContent = 'har neste klikk.';
        const tl = ctx.track(gsap.timeline());
        gsap.set(P.rc.name, { y: 0 });
        land(tl, P.rc.name, 1020, 390, 0, { from: 1.9, shake: P.rc.g, burst: { n: 30, spread: 340, coins: 5 }, milestone: 1 });
        tl.fromTo(P.rc.line, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'back.out(2)' }, 0.5);
      } else {
        P.rc.name.textContent = 'Ingen telefoner';
        P.rc.name.setAttribute('style', NAME('#ffd23f'));
        P.rc.line.textContent = 'er koblet til.';
      }
    }

    // your phone: lock screen, notifications, and the session opened remotely
    function phone() {
      const g = D.g(svg, { 'data-unit': '' });
      const base = D.g(g, { 'data-bg': '' });
      floor(base, PX + PW / 2, PY + PH + 26, PW * 0.6);
      D.el('rect', { x: PX + 4, y: PY + 12, width: PW - 8, height: PH, rx: 40, style: 'fill: #050302; stroke: rgba(255,190,120,.18)', 'stroke-width': 2 }, base);
      // side buttons, behind the body
      [[PX - 4, PY + 104, 30], [PX - 4, PY + 146, 46], [PX - 4, PY + 200, 46]].forEach(([x, y, h]) => D.el('rect', { x, y, width: 6, height: h, rx: 2, style: 'fill: #4b4f57' }, g));
      D.el('rect', { x: PX + PW - 2, y: PY + 160, width: 6, height: 74, rx: 2, style: 'fill: #4b4f57' }, g);
      D.el('rect', { x: PX, y: PY, width: PW, height: PH, rx: 40, style: 'fill: #0a0705; stroke: #8b8f96', 'stroke-width': 3, 'data-body': '' }, g);
      // screen with a warm wallpaper
      const gid = `wp-${Math.random().toString(36).slice(2, 7)}`;
      const defs = D.el('defs', {}, g);
      const lg = D.el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0.4, y2: 1 }, defs);
      D.el('stop', { offset: '0%', 'stop-color': '#3a2416' }, lg);
      D.el('stop', { offset: '100%', 'stop-color': '#120c09' }, lg);
      D.el('rect', { x: PX + 8, y: PY + 8, width: PW - 16, height: PH - 16, rx: 33, style: `fill: url(#${gid})` }, g);
      const appBg = D.el('rect', { x: PX + 8, y: PY + 8, width: PW - 16, height: PH - 16, rx: 33, style: 'fill: #1c140e', opacity: 0 }, g);
      // dynamic island
      D.el('rect', { x: PX + PW / 2 - 42, y: PY + 18, width: 84, height: 24, rx: 12, style: 'fill: #000' }, g);
      // status bar: time (when unlocked), signal, wifi, battery
      const sbTime = D.text(g, PX + 40, PY + 36, '14:05', 'sbt', { style: 'font: 700 14px var(--font-display); fill: #f3e9da', opacity: 0 });
      const ix = PX + PW - 84;
      [0, 1, 2, 3].forEach((k) => D.el('rect', { x: ix + k * 5, y: PY + 36 - (4 + k * 2.5), width: 3.5, height: 4 + k * 2.5, rx: 1, style: 'fill: #f3e9da' }, g));
      D.p(g, `M${ix + 26} ${PY + 30} q7 -6 14 0 M${ix + 29} ${PY + 33} q4 -3 8 0`, '', { style: 'fill: none; stroke: #f3e9da', 'stroke-width': 2, 'stroke-linecap': 'round' });
      D.el('circle', { cx: ix + 33, cy: PY + 35.5, r: 1.6, style: 'fill: #f3e9da' }, g);
      D.el('rect', { x: ix + 46, y: PY + 27, width: 22, height: 11, rx: 3, style: 'fill: none; stroke: #f3e9da', 'stroke-width': 1.5 }, g);
      D.el('rect', { x: ix + 48, y: PY + 29, width: 14, height: 7, rx: 1.5, style: 'fill: #f3e9da' }, g);
      // lock screen
      const lock = D.g(g);
      D.el('rect', { x: PX + PW / 2 - 7, y: PY + 62, width: 14, height: 11, rx: 2, style: 'fill: #f3e9da' }, lock);
      D.p(lock, `M${PX + PW / 2 - 4.5} ${PY + 62} v-4 a4.5 4.5 0 0 1 9 0 v4`, '', { style: 'fill: none; stroke: #f3e9da', 'stroke-width': 2 });
      D.text(lock, PX + PW / 2, PY + 98, 'torsdag 10. desember', 'pd', { 'text-anchor': 'middle', style: 'font: 600 15px var(--font-display); fill: #e6d8c6' });
      const time = D.text(lock, PX + PW / 2, PY + 164, '14:05', 'pt', { 'text-anchor': 'middle', style: 'font: 800 66px var(--font-display); fill: #f3e9da' });
      [[PX + 46, 'M-5 -8 h10 l-2 6 v10 h-6 v-10 Z'], [PX + PW - 46, 'M-9 -5 h4 l2 -3 h6 l2 3 h4 v12 h-18 Z']].forEach(([cx, d]) => {
        D.el('circle', { cx, cy: PY + PH - 62, r: 21, style: 'fill: #2c2119' }, lock);
        D.p(lock, d, '', { transform: `translate(${cx} ${PY + PH - 62})`, style: 'fill: none; stroke: #f3e9da', 'stroke-width': 1.8, 'stroke-linejoin': 'round' });
      });
      // the session, opened on the phone
      const app = D.g(g, { opacity: 0 });
      D.text(app, PX + 26, PY + 70, '‹ Sessions', 'pb', { style: 'font: 600 15px var(--font-display); fill: var(--accent)' });
      D.text(app, PX + 26, PY + 100, 'Kamera-API', 'ph', { style: 'font: 800 22px var(--font-display); fill: #f3e9da' });
      D.p(app, `M${PX + 20} ${PY + 114} H${PX + PW - 20}`, '', { style: 'fill: none; stroke: #33271d', 'stroke-width': 2 });
      D.p(app, rr(PX + 18, PY + PH - 92, PW - 36, 38, [19, 19, 19, 19]), '', { style: 'fill: #241b15; stroke: #4a3c30', 'stroke-width': 2 });
      D.text(app, PX + 36, PY + PH - 67, 'Svar til Claude …', 'pc', mono(400, 14, MUTED));
      // home indicator
      D.el('rect', { x: PX + PW / 2 - 52, y: PY + PH - 20, width: 104, height: 5, rx: 2.5, style: 'fill: #f3e9da' }, g);
      // the glass: a soft diagonal sheen
      D.p(g, `M${PX + 10} ${PY + 60} Q${PX + 10} ${PY + 10} ${PX + 60} ${PY + 10} H${PX + PW * 0.66} L${PX + 10} ${PY + PH * 0.48} Z`, '', { style: 'fill: #fff; opacity: .045; pointer-events: none', 'data-bg': '' });
      return { g, lock, time, app, appBg, sbTime };
    }
    // a notification banner with the app icon
    function notif(parent, y, title, body) {
      const n = D.g(parent);
      D.p(n, rr(PX + 16, y, PW - 32, 118, [18, 18, 18, 18]), '', { style: 'fill: #3a2c22; stroke: #5a4636', 'stroke-width': 2 });
      D.p(n, rr(PX + 28, y + 12, 26, 26, [7, 7, 7, 7]), '', { style: 'fill: #d97757' });
      D.text(n, PX + 41, y + 31, '✻', 'ni', { 'text-anchor': 'middle', style: 'font: 700 17px var(--font-mono); fill: #fff3e3' });
      D.text(n, PX + 62, y + 30, 'Claude', 'nl', { style: 'font: 700 14px var(--font-display); fill: #e6d8c6' });
      D.text(n, PX + PW - 30, y + 30, 'nå', 'nn', { 'text-anchor': 'end', style: 'font: 400 13px var(--font-display); fill: #b9a88f' });
      D.text(n, PX + 28, y + 62, title, 'nt', { style: 'font: 700 16px var(--font-display); fill: #f3e9da' });
      wrap(body, 22).forEach((l, i) => D.text(n, PX + 28, y + 84 + i * 20, l, 'nb', { style: 'font: 400 15px var(--font-display); fill: #e6d8c6' }));
      return n;
    }
    // a fingertip on the phone: a dot lands, a ring spreads and fades
    function tap(tl, cx, cy, at) {
      const g = D.g(P.ph.g, { 'data-bg': '' });
      const ring = D.el('circle', { cx, cy, r: 16, style: 'fill: none; stroke: #fff3e3', 'stroke-width': 3, opacity: 0 }, g);
      const dot = D.el('circle', { cx, cy, r: 13, style: 'fill: #fff3e3', opacity: 0 }, g);
      tl.to(dot, { opacity: 0.55, duration: 0.08 }, at);
      tl.to(dot, { opacity: 0, duration: 0.25 }, at + 0.22);
      tl.fromTo(ring, { opacity: 0.8, scale: 1, svgOrigin: `${cx} ${cy}` }, { opacity: 0, scale: 2.6, svgOrigin: `${cx} ${cy}`, duration: 0.5, ease: 'power2.out', immediateRender: false }, at + 0.05);
      tl.call(() => g.remove(), null, at + 0.7);
    }
    // the app on the laptop, with Kamera-API stopping on a question
    function laptop(tl, at) {
      const app = codeApp(svg, AX, AY, AW, AH, { size: 18, sidebar: 200 });
      tl.fromTo(app.root, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5 }, at);
      app.session('varsler', 'Varsler', 'done');
      const k = app.session('kamera', 'Kamera-API', 'work');
      app.show(tl, 'kamera', at);
      k.user(tl, 'Lag kamera-API.', at + 0.4);
      k.tool(tl, 'Bash', 'npm run db:migrate', 'Endrer tabellen cameras', at + 0.9);
      const ask = k.ask(tl, 'Kjøre migreringen mot prod?', ['Ja', 'Nei'], at + 1.5);
      k.state(tl, 'wait', at + 1.5);
      k.ctx(tl, 140, at + 0.4, 1.0);
      return { app, k, ask };
    }

    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.att = attempt(svg, 560, 120);
        P.att.show(tl, 'FORSØK 1 · UTEN VARSLER', 0.3);
        P.ph = phone();
        tl.fromTo(P.ph.g, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.L = laptop(tl, 0.3);
        // nothing reaches you; the wait goes on
        const w = P.L.k.spin(tl, 'Venter på svar', 2.2, { from: 0, to: 2 * 3600 + 40 * 60, dur: 3.6 });
        const clock = { m: 14 * 60 + 5 };
        tl.to(clock, { m: 16 * 60 + 45, duration: 3.6, ease: 'none', onUpdate: () => { P.ph.time.textContent = `${Math.floor(clock.m / 60)}:${String(Math.floor(clock.m % 60)).padStart(2, '0')}`; } }, 2.2);
        P.wait = w;
      }

      if (i === 1) {
        // attempt 2, a new session: the phone lights up, you answer from there
        P.att.show(tl, 'FORSØK 2 · NY SESSION, MED VARSLER', 0);
        tl.to(P.L.app.root, { opacity: 0, duration: 0.4 }, 0);
        tl.call(() => { P.ph.time.textContent = '14:05'; }, null, 0.2);
        P.L = laptop(tl, 0.5);
        const n = notif(P.ph.g, PY + 214, 'Kamera-API venter på deg', 'Kjøre migreringen mot prod?');
        tl.fromTo(n, { opacity: 0, y: -60, scale: 0.92, svgOrigin: `${PX + PW / 2} ${PY + 214}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${PX + PW / 2} ${PY + 214}`, duration: 0.6, ease: 'back.out(2.2)' }, 2.3);
        tl.to(P.ph.g, { x: 4, duration: 0.05, repeat: 7, yoyo: true }, 2.4);
        // the phone is a remote control: a line to the very session on the laptop
        const LY = PY + 216;
        const link = D.g(svg, { 'data-bg': '' });
        D.p(link, `M${PX + PW + 8} ${LY} H${AX - 6}`, '', { style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 3, 'stroke-dasharray': '7 6' });
        D.text(link, (PX + PW + AX) / 2, LY - 14, 'SAMME SESSION', 'lk', { 'text-anchor': 'middle', style: 'font: 700 11px var(--font-mono); letter-spacing: .12em; fill: var(--accent-2)' });
        tl.set(link, { opacity: 1 }, 2.4);
        tl.add(D.drawOn(link.firstChild, { duration: 0.45, ease: 'power2.out' }), 2.4);
        tl.fromTo(link.lastChild, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 2.7);
        P.link = link;
        // tap the notification: it presses in, then the app opens on the same session
        tap(tl, PX + PW / 2, PY + 273, 2.85);
        tl.to(n, { scale: 0.96, svgOrigin: `${PX + PW / 2} ${PY + 273}`, duration: 0.1, yoyo: true, repeat: 1 }, 2.9);
        const a = P.ph.app;
        const qbox = D.p(a, rr(PX + 18, PY + 132, PW - 36, 116, [14, 14, 14, 14]), '', { style: `fill: #2a2412; stroke: ${WARN}`, 'stroke-width': 2.5 });
        ['Kjøre migreringen', 'mot prod?'].forEach((l, k) => D.text(a, PX + 34, PY + 162 + k * 24, l, 'pq', mono(700, 16, WARN)));
        const yes = D.g(a);
        D.p(yes, rr(PX + 34, PY + 198, 80, 36, [18, 18, 18, 18]), '', { style: 'fill: var(--accent)' });
        const yesT = D.text(yes, PX + 74, PY + 222, 'Ja', 'py', { 'text-anchor': 'middle', style: 'font: 700 16px var(--font-display); fill: #1a120c' });
        const no = D.g(a);
        D.p(no, rr(PX + 124, PY + 198, 80, 36, [18, 18, 18, 18]), '', { style: 'fill: #3a2f18; stroke: #6b5a2a', 'stroke-width': 2 });
        D.text(no, PX + 164, PY + 222, 'Nei', 'pn', { 'text-anchor': 'middle', style: 'font: 700 16px var(--font-display); fill: #f3e9da' });
        tl.to([P.ph.lock, n], { opacity: 0, duration: 0.3 }, 3.2);
        tl.to([a, P.ph.appBg, P.ph.sbTime], { opacity: 1, duration: 0.3 }, 3.4);
        // tap Ja: the question answers back (green edge, ✓ Ja, Nei steps back)
        tap(tl, PX + 74, PY + 216, 3.95);
        tl.to(yes, { scale: 0.92, transformOrigin: '50% 50%', duration: 0.1, yoyo: true, repeat: 1 }, 4.0);
        tl.call(() => { yesT.textContent = '✓ Ja'; qbox.setAttribute('style', `fill: #1f2a20; stroke: ${OK}`); }, null, 4.2);
        tl.to(no, { opacity: 0.3, duration: 0.3 }, 4.2);
        // the answer travels the line to the laptop
        const pk = D.g(svg, { 'data-bg': '', opacity: 0 });
        D.p(pk, rr(-22, -13, 44, 26, [13, 13, 13, 13]), '', { style: `fill: ${lit(svg, '#ff5a1f', { hi: 0.4, lo: 0.25 })}; filter: drop-shadow(0 0 10px rgba(255,90,31,.8))` });
        D.text(pk, 0, 5, 'Ja', 'pk', { 'text-anchor': 'middle', style: 'font: 800 14px var(--font-display); fill: #1a120c' });
        tl.fromTo(pk, { x: PX + PW + 30, y: LY, opacity: 0 }, { opacity: 1, duration: 0.12, immediateRender: false }, 4.25);
        tl.to(pk, { x: AX - 30, duration: 0.45, ease: 'power2.in' }, 4.25);
        tl.to(pk, { opacity: 0, scale: 1.8, duration: 0.18 }, 4.7);
        const hit = D.el('circle', { cx: AX + 4, cy: LY, r: 10, style: 'fill: none; stroke: #ff7a2f', 'stroke-width': 4, opacity: 0, 'data-bg': '' }, svg);
        tl.fromTo(hit, { opacity: 1, attr: { r: 8 } }, { opacity: 0, attr: { r: 60 }, duration: 0.6, ease: 'power2.out', immediateRender: false }, 4.7);
        const you = D.g(a);
        D.p(you, rr(PX + PW - 18 - 64, PY + 262, 64, 34, [16, 16, 4, 16]), '', { style: 'fill: #3a2d22' });
        D.text(you, PX + PW - 50, PY + 285, 'Ja', 'pu', { 'text-anchor': 'middle', style: 'font: 400 16px var(--font-display); fill: #f3e9da' });
        tl.fromTo(you, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 4.3);
        // the laptop session gets the answer and carries on
        P.L.k.user(tl, 'Ja (fra telefonen)', 4.75);
        P.L.k.state(tl, 'work', 4.85);
        P.run = P.L.k.spin(tl, 'Migrerer', 5.05, { from: 0, to: 30, dur: 1.0 });
        P.run.end(tl, 6.15, '✓ Migrert', 'ok');
        P.L.k.tool(tl, 'Bash', 'npm test', 'Kjører …', 6.45);
        P.n = n;
        // focus: while the phone buzzes and you answer, the phone is the step; the laptop steps
        // back until the answer reaches it
        ctx.focus(tl, [P.ph.g, P.att.g, link], 2.2);
        ctx.focus(tl, [P.ph.g, P.att.g, P.L.app.root, link, pk], 4.2);
      }

      if (i === 2) {
        // cloud sessions: started from the phone, run in the cloud, delivered to GitHub
        tl.to(tip, { opacity: 0, duration: 0.25 }, 0);
        tl.call(() => { tip.innerHTML = TIP2; }, null, 0.25);
        tl.to(tip, { opacity: 1, duration: 0.35 }, 0.3);
        tl.to([P.L.app.root, P.att.g, P.link].filter(Boolean), { opacity: 0, duration: 0.4 }, 0);
        // the laptop is still there, in the corner: its screen goes dark, the lid closes. Nothing
        // runs at home this time.
        const lap = D.g(svg, { 'data-unit': '' });
        const LX = 1250, LB = 728;
        const lid = D.g(lap);
        D.p(lid, rr(LX + 14, LB - 92, 172, 92, [8, 8, 0, 0]), '', { style: 'fill: #2a221c; stroke: var(--deco)', 'stroke-width': 3 });
        const scr = D.el('rect', { x: LX + 26, y: LB - 82, width: 148, height: 76, rx: 3, style: 'fill: #3a3e46' }, lid);
        D.p(lap, rr(LX, LB, 200, 14, [2, 2, 8, 8]), '', { style: 'fill: #2a221c; stroke: var(--deco)', 'stroke-width': 3 });
        const pw = D.g(lap, { opacity: 0 });
        D.p(pw, `M${LX + 100} ${LB - 40} m-9 -6 a13 13 0 1 0 18 0`, '', { style: 'fill: none; stroke: var(--muted)', 'stroke-width': 3, 'stroke-linecap': 'round' });
        D.p(pw, `M${LX + 100} ${LB - 52} v12`, '', { style: 'fill: none; stroke: var(--muted)', 'stroke-width': 3, 'stroke-linecap': 'round' });
        const offT = D.text(lap, LX + 100, LB + 40, 'MASKINEN: AV', 'mo', { 'text-anchor': 'middle', style: 'font: 700 13px var(--font-mono); letter-spacing: .12em; fill: var(--muted)', opacity: 0 });
        tl.fromTo(lap, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3);
        tl.to(scr, { attr: { style: 'fill: #0a0908' }, duration: 0.4 }, 0.8);
        tl.to(lid, { scaleY: 0.12, svgOrigin: `${LX + 100} ${LB}`, duration: 0.5, ease: 'power2.in' }, 1.3);
        tl.to([pw, offT], { opacity: 1, duration: 0.3 }, 1.8);
        tl.set(pw, { y: 34 }, 1.8); // the power mark sits on the closed lid
        P.lap = lap;
        // the phone: a new session, in the cloud
        const a = P.ph.app;
        tl.to([...a.children].slice(5), { opacity: 0, duration: 0.3 }, 0.3);
        const ph = D.g(a);
        const head = D.text(ph, PX + 26, PY + 100, 'Varsel-feil', 'ph2', { style: 'font: 800 22px var(--font-display); fill: #f3e9da' });
        D.p(ph, rr(PX + 18, PY + 130, 110, 28, [14, 14, 14, 14]), '', { style: 'fill: #22303a; stroke: #6fa8c8', 'stroke-width': 2 });
        D.text(ph, PX + 73, PY + 149, 'i skyen', 'pc', { 'text-anchor': 'middle', ...mono(700, 14, '#9fd3ff') });
        const bub = D.g(ph);
        D.p(bub, rr(PX + 54, PY + 176, PW - 72, 60, [16, 16, 4, 16]), '', { style: 'fill: #3a2d22' });
        ['Fiks varsel-feilen', 'og commit.'].forEach((l, k) => D.text(bub, PX + 68, PY + 200 + k * 22, l, 'pu2', { style: 'font: 400 16px var(--font-display); fill: #f3e9da' }));
        tl.to(a.children[1], { opacity: 0, duration: 0.2 }, 0.3);
        tl.fromTo([head, ...[...ph.children].slice(1, 3)], { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.5);
        tl.fromTo(bub, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3 }, 0.8);
        // timing: the task goes out, the phone is locked a little later, then five slow stages
        const S = 2.6;                 // seconds per stage
        const T0 = 3.0;                // the stages start
        const ST = (k) => T0 + k * S;  // start of stage k (0 klon, 1 rett, 2 test, 3 commit, 4 varsle)
        const END = ST(5);
        // arrows (each one way, shown when used)
        const arrow = (x1, x2, y) => {
          const g = D.g(svg, { 'data-bg': '' });
          const dir = x2 > x1 ? 1 : -1;
          D.p(g, `M${x1} ${y} H${x2 - dir * 12}`, '', { style: 'fill: none; stroke: #6fa8c8', 'stroke-width': 3, 'stroke-dasharray': '8 7' });
          D.p(g, `M${x2 - dir * 14} ${y - 8} L${x2} ${y} L${x2 - dir * 14} ${y + 8} Z`, '', { style: 'fill: #6fa8c8' });
          return g;
        };
        // a message travelling along an arrow, once
        const packet = (label, x1, x2, y, at, dur = 1.0) => {
          const w = label.length * 9 + 22;
          const g = D.g(svg, { 'data-bg': '', opacity: 0 });
          D.p(g, rr(-w / 2, -13, w, 26, [13, 13, 13, 13]), '', { style: 'fill: #e6f2fa' });
          D.text(g, 0, 5, label, 'pk', { 'text-anchor': 'middle', style: 'font: 700 14px var(--font-mono); fill: #121a20' });
          tl.fromTo(g, { x: x1, y, opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, at);
          tl.fromTo(g, { x: x1 }, { x: x2, duration: dur, ease: 'power1.inOut', immediateRender: false }, at);
          tl.to(g, { opacity: 0, duration: 0.15 }, at + dur);
          return g;
        };
        // the task goes to the cloud
        const aUp = arrow(PX + PW + 14, 500, 440);
        tl.fromTo(aUp, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 1.1);
        packet('oppgave', PX + PW + 50, 470, 440, 1.3, 1.0);
        // then you lock the phone (the screen goes dark)
        const off = D.el('rect', { x: PX + 8, y: PY + 8, width: PW - 16, height: PH - 16, rx: 33, style: 'fill: #000', opacity: 0 }, P.ph.g);
        tl.to(off, { opacity: 1, duration: 0.5 }, 2.6);
        tl.set([a, P.ph.appBg, P.ph.sbTime], { opacity: 0 }, 3.1);
        tl.to(aUp, { opacity: 0.25, duration: 0.4 }, 2.6);
        // the cloud
        const sky = D.g(svg, { 'data-bg': '' });
        const CLOUD = 'M560 640 C480 640 470 540 540 520 C510 420 600 350 690 382 C700 270 860 240 900 320 C950 240 1080 270 1070 370 C1110 380 1110 470 1080 510 C1110 560 1100 650 1040 640 Z';
        floor(sky, 790, 668, 300);
        D.p(sky, CLOUD, '', { style: `fill: ${lit(svg, '#16222b', { hi: 0.12, lo: 0.3 })}; stroke: #6fa8c8; filter: drop-shadow(0 0 18px rgba(111,168,200,.35))`, 'stroke-width': 3 });
        D.p(sky, 'M600 420 C640 370 700 372 720 392 M880 300 C920 268 990 280 1010 320', '', { style: 'fill: none; stroke: #e6f2fa; opacity: .3; stroke-linecap: round', 'stroke-width': 5 });
        tl.fromTo(sky, { opacity: 0, scale: 0.8, y: 30, transformOrigin: '50% 60%' }, { opacity: 1, scale: 1, y: 0, duration: 0.8, ease: 'back.out(1.8)' }, 1.6);
        // GitHub, waiting with the last commit
        const gh = D.g(svg, { 'data-unit': '' });
        D.p(gh, rr(1208, 340, 270, 270, [12, 12, 12, 12]), '', { style: 'fill: #000', 'data-bg': '' });
        D.p(gh, rr(1206, 330, 274, 270, [12, 12, 12, 12]), '', { style: `fill: ${lit(svg, '#161b22', { hi: 0.1, lo: 0.3 })}; stroke: #b98a5e`, 'stroke-width': 2.5 });
        D.text(gh, 1224, 366, 'GitHub', 'gh', { style: 'font: 800 22px var(--font-display); fill: #f3e9da' });
        D.text(gh, 1224, 390, 'kamera-api · main', 'gr', mono(400, 15, MUTED));
        D.p(gh, 'M1218 406 H1468', '', { style: 'fill: none; stroke: #30363d', 'stroke-width': 2 });
        const oldC = D.g(gh);
        D.text(oldC, 1224, 436, 'e81b2d0', 'go1', mono(700, 15, MUTED));
        D.text(oldC, 1224, 460, 'Forrige endring', 'go2', { style: 'font: 600 16px var(--font-display); fill: #9a8a78' });
        const newC = D.g(gh, { opacity: 0 });
        D.p(newC, rr(1224, 486, 96, 26, [13, 13, 13, 13]), '', { style: 'fill: #238636' });
        D.text(newC, 1272, 504, 'a3f9c12', 'gn', { 'text-anchor': 'middle', style: 'font: 700 14px var(--font-mono); fill: #fff' });
        D.text(newC, 1224, 536, 'Fiks varsel-feilen', 'gt', { style: 'font: 700 17px var(--font-display); fill: #f3e9da' });
        D.text(newC, 1224, 564, '✓ 41 tester bestått', 'gc', mono(700, 15, OK));
        tl.fromTo(gh, { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.4 }, 1.9);
        // inside the cloud: Claude at work
        const GL = ['✻', '✶', '✳', '✢', '✳', '✶'];
        const work = D.g(svg, { 'data-unit': '' });
        const star = D.text(work, 790, 446, '✻', 'cs', { 'text-anchor': 'middle', style: 'font: 700 100px var(--font-mono); fill: #ff7a2f' });
        const say = D.text(work, 790, 524, 'Starter …', 'cw', { 'text-anchor': 'middle', style: 'font: 700 24px var(--font-mono); fill: #ff7a2f' });
        tl.fromTo(work, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 1.9);
        const STAGES = [['klon', 'Kloner kamera-api'], ['rett', 'Retter varsler.ts'], ['test', 'Kjører testene'], ['commit', 'Committer'], ['varsle', 'Sender varsel']];
        const pills = STAGES.map(([l], k) => {
          const x = 600 + k * 80, y = 556;
          const sg = D.g(svg, { 'data-unit': '' });
          const pill = D.p(sg, rr(x, y, 72, 36, [18, 18, 18, 18]), '', { style: 'fill: #121a20; stroke: #4a6a80', 'stroke-width': 2.5 });
          const label = D.text(sg, x + 36, y + 24, l, 'cl', { 'text-anchor': 'middle', style: 'font: 700 14px var(--font-display); fill: #9fb8c8' });
          tl.fromTo(sg, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 2.0 + k * 0.08);
          return { pill, label };
        });
        const bar = D.g(svg, { 'data-bg': '' });
        D.p(bar, rr(600, 604, 392, 8, [4, 4, 4, 4]), '', { style: 'fill: #1c2a34' });
        const fill = D.el('rect', { x: 600, y: 604, width: 0, height: 8, rx: 4, style: 'fill: #ff7a2f' }, bar);
        tl.fromTo(bar, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 2.0);
        const paint = (t) => {
          const k = Math.min(4, Math.floor(t / S));
          star.textContent = GL[Math.floor(t * 3) % GL.length];
          star.setAttribute('transform', `scale(${1 + 0.05 * Math.sin(t * 2.2)})`);
          star.setAttribute('transform-origin', '790 412');
          say.textContent = `${STAGES[k][1]} … ${Math.floor(t * 0.7)}m`;
          fill.setAttribute('width', 392 * Math.min(1, t / (5 * S)));
          pills.forEach((p, n) => {
            const on = n === k, done = n < k;
            p.pill.setAttribute('style', on ? 'fill: #2a1d12; stroke: #ff7a2f' : done ? `fill: #142218; stroke: ${OK}` : 'fill: #121a20; stroke: #4a6a80');
            p.label.setAttribute('style', `font: 700 14px var(--font-display); fill: ${on ? '#ffb08a' : done ? OK : '#9fb8c8'}`);
          });
        };
        const run = { t: 0 };
        tl.fromTo(run, { t: 0 }, { t: 5 * S - 0.01, duration: 5 * S, ease: 'none', immediateRender: false, onUpdate: () => paint(run.t) }, T0);
        // clone: ping to GitHub, pong back
        const aGo = arrow(1084, 1194, 440), aBack = arrow(1194, 1084, 500);
        tl.fromTo([aGo, aBack], { opacity: 0 }, { opacity: 0.35, duration: 0.3 }, ST(0));
        tl.to(aGo, { opacity: 1, duration: 0.2 }, ST(0) + 0.2);
        packet('ping', 1100, 1170, 440, ST(0) + 0.3, 0.9);
        tl.to(aGo, { opacity: 0.35, duration: 0.2 }, ST(0) + 1.2);
        tl.to(aBack, { opacity: 1, duration: 0.2 }, ST(0) + 1.3);
        packet('pong', 1178, 1108, 500, ST(0) + 1.4, 0.9);
        tl.to(aBack, { opacity: 0.35, duration: 0.2 }, ST(0) + 2.3);
        // commit: ping to GitHub, the new commit lands
        tl.to(aGo, { opacity: 1, duration: 0.2 }, ST(3) + 0.2);
        packet('commit', 1104, 1166, 440, ST(3) + 0.3, 1.0);
        tl.to(aGo, { opacity: 0.35, duration: 0.2 }, ST(3) + 1.3);
        tl.to(oldC, { opacity: 0.35, duration: 0.3 }, ST(3) + 1.3);
        tl.fromTo(newC, { opacity: 0, y: -30 }, { opacity: 1, y: 0, duration: 0.6, ease: 'bounce.out' }, ST(3) + 1.3);
        const cr = D.el('circle', { cx: 1272, cy: 499, r: 10, style: 'fill: none; stroke: #8fe3a2', 'stroke-width': 4, opacity: 0, 'data-bg': '' }, svg);
        tl.fromTo(cr, { opacity: 1, attr: { r: 10 } }, { opacity: 0, attr: { r: 70 }, duration: 0.7, ease: 'power2.out', immediateRender: false }, ST(3) + 1.7);
        // notify: ping to the phone, which wakes up
        const aDown = arrow(486, PX + PW + 14, 612);
        tl.fromTo(aDown, { opacity: 0 }, { opacity: 1, duration: 0.3 }, ST(4) + 0.2);
        packet('varsel', 470, PX + PW + 50, 612, ST(4) + 0.3, 1.0);
        const WAKE = ST(4) + 1.3;
        tl.call(() => { P.ph.time.textContent = '18:32'; }, null, WAKE - 0.1);
        tl.set(P.ph.lock, { opacity: 1 }, WAKE - 0.1);
        tl.to(off, { opacity: 0, duration: 0.3 }, WAKE - 0.1);
        const nb = notif(P.ph.g, PY + 214, 'Varsel-feil er fikset', 'Committet a3f9c12 til main.');
        tl.fromTo(nb, { opacity: 0, y: -60, scale: 0.92, svgOrigin: `${PX + PW / 2} ${PY + 214}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${PX + PW / 2} ${PY + 214}`, duration: 0.6, ease: 'back.out(2.2)' }, WAKE + 0.1);
        boom(tl, svg, PX + PW / 2, PY + 270, WAKE + 0.4, { n: 18, spread: 200, coins: 2 });
        tl.to(P.ph.g, { x: 2, duration: 0.04, repeat: 9, yoyo: true }, WAKE + 0.15);
        tl.set(P.ph.g, { x: 0 }, WAKE + 0.6);
        // done: the cloud idles, still alive, waiting for the next task
        tl.call(() => {
          paint(5 * S);
          pills.forEach((p) => { p.pill.setAttribute('style', `fill: #142218; stroke: ${OK}`); p.label.setAttribute('style', `font: 700 14px var(--font-display); fill: ${OK}`); });
          fill.setAttribute('style', `fill: ${OK}`); fill.setAttribute('width', 392);
          say.textContent = 'Ferdig · venter på neste oppgave';
          say.setAttribute('style', `font: 700 20px var(--font-mono); fill: ${OK}`);
          const idle = { t: 0 };
          loops.push(gsap.to(idle, { t: 1000, duration: 1000, ease: 'none', onUpdate: () => {
            star.textContent = GL[Math.floor(idle.t * 1.2) % GL.length];
            star.setAttribute('transform', `scale(${1 + 0.05 * Math.sin(idle.t * 1.5)})`);
          } }));
        }, null, END);
      }
      if (i === 3) {
        const live = !instant && !ctx.deck?.instant;
        tl.to(tip, { opacity: 0, duration: 0.25 }, 0);
        tl.call(() => { tip.innerHTML = TIP3; }, null, 0.25);
        tl.to(tip, { opacity: 1, duration: 0.35 }, 0.3);
        tl.to([...svg.children], { opacity: 0, duration: 0.4 }, 0);
        const g = D.g(svg, { 'data-unit': '' });
        const panel = card3d(g, 600, 230, 840, 390, { color: '#ffd23f', rx: 22, depth: 14, glow: 0.35, stroke: 3, unit: false });
        floor(D.g(g, { 'data-bg': '' }), 1020, 650, 380);
        g.insertBefore(g.lastChild, g.firstChild);
        D.text(g, 1020, 300, 'FJERNKONTROLLEN', 'rl', { 'text-anchor': 'middle', style: 'font: 700 18px var(--font-mono); letter-spacing: .22em; fill: #9a8a78' });
        const name = D.text(g, 1020, 420, live ? 'Velger …' : 'Salen', 'rn', { 'text-anchor': 'middle', style: 'font: 800 96px var(--font-display); letter-spacing: -.04em; fill: #ffd23f' });
        const line = D.text(g, 1020, 480, live ? '' : 'har neste klikk.', 'rk', { 'text-anchor': 'middle', style: 'font: 700 30px var(--font-display); fill: #f3e9da' });
        const status = D.text(g, 1020, 560, '', 'rs', { 'text-anchor': 'middle', style: `font: 700 20px var(--font-mono); fill: ${OK}` });
        P.rc = { g, name, line, status, panel };
        tl.fromTo(g, { opacity: 0, y: 50, scale: 0.94, svgOrigin: '1020 620' }, { opacity: 1, y: 0, scale: 1, svgOrigin: '1020 620', duration: 0.8, ease: 'back.out(1.7)' }, 0.4);
        // while it waits for a click: the panel's rim breathes
        loops.push(gsap.to(panel.face, { filter: 'drop-shadow(0 0 34px rgba(255,210,63,.6))', duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 1.2 }));
        if (live) { holding = true; tl.call(() => { spin.target = undefined; relaySend({ type: 'clicker-start' }); roulette(); }, null, 0.6); }
      }
      return tl;
    };

    const st = D.stepper(ctx, { reset, play });
    return { ...st, dispose() { loops.forEach((l) => l.kill()); clearTimeout(spin.t); offRelay(); endClicker(); } };
  },
};
