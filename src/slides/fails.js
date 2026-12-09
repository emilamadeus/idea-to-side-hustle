import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, attempt, tokenMeter, FILL } from '../engine/props.js';
import { glow, lit, floor, burst, slam } from '../engine/juice.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));
const land = (tl, node, x, y, at, o = {}) => { const h = slam(tl, node, x, y, at, o); if (o.burst !== false) hush(node.parentNode.lastElementChild); return h; };

/*
  Where it fails: confident wrong answers, and fixing symptoms instead of the cause.
  Illustrative story, the firewood subscription: the "veden kommer i morgen" SMS should come the
  day before delivery. One row per district: delivery day → SMS day, and a tag that does the
  arithmetic (dagen før ✓, or how far off it is).
    0. The bug: Grünerløkka is delivered Thursday, its SMS goes out Tuesday: "2 dager før".
    1. Fix 1: resend the SMS. The SMS card blinks; still Tuesday, still pink. FIKSET!
    2. Fix 2: it deletes the failing test ("Alle tester er grønne"). Same day. FIKSET! (bigger)
    3. Fix 3: send every SMS a day later. Grünerløkka turns green; Frogner now gets it on
       delivery day: "samme dag". FIKSET!!
    4. New session, asked for the cause: postcode 0552 sits under Frogner in bydeler.json, a
       dashed line ties it to the Grünerløkka row. One line changes; the stamps fall off; both
       rows turn green.

  Layout zones (svg units):
    tip        x 80–540, y 110–200
    chat       x 80–520, y 262–782
    attempt    x 560–1000, y 120–154 · tokens x 1180–1460, y 110–160
    board      x 600–1480, y 190–480: header y 226; rows y 250–342 and 370–462
               (district x 620, LEVERES card x 800–950, arrow, SMS card x 1000–1150, tag x 1200–1460)
    stamps     x 1080–1460, y 520–760 (a deliberate pile) · bydeler.json x 600–1020, y 560–730 (step 4)
*/

const OK = '#8fe3a2', BAD = '#ff6f9c';
const ROWS = [
  { label: 'Frogner', y: 250, lev: 'Onsdag', sms: 'Tirsdag', tag: null },
  { label: 'Grünerløkka', y: 370, lev: 'Torsdag', sms: 'Tirsdag', tag: '2 dager før' },
];
const LX = 875, SX = 1075, TX = 1200, TW = 260;

export default {
  id: 'fails',
  title: 'Der den feiler',
  steps: 5,
  notes: [
    'Etter hvert i lange sessions har agenter en tendens til å begynne å fikse symptomer når du påpeker noe som ikke stemmer.',
    'Det innebærer fort at den rapporterer feil som fikset uten at de er det, og at fiksen skaper et nytt problem et annet sted i systemet.',
    'Fiks 2: den fjerner testen som feilet. Alle tester grønne. Fikset. Ikke fikset.',
    'Plutselig dukker det opp feil som virker helt urelatert til problemet du har listet opp.',
    'Start en ny session, og vær nøye med å instruere AI-en om at den skal fikse årsaken til feilen, ikke bare dekke over feilen som ble listet opp.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Kvalitet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*2.7)">Ny session når agenten<br>bare fikser <em>symptomer</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 420 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    // a day card (LEVERES or SMS); set(tl, day, good, at)
    function day(g, cx, y, label, d, good = true) {
      const c = D.g(g);
      D.el('rect', { x: cx - 75, y: y + 6, width: 150, height: 92, rx: 10, style: 'fill: #0a0604', 'data-bg': '' }, c);
      const face = D.g(c);
      D.el('rect', { x: cx - 75, y, width: 150, height: 92, rx: 10, style: `fill: ${lit(svg, '#2a1e15', { hi: 0.14, lo: 0.3 })}; stroke: #b98a5e`, 'stroke-width': 2 }, face);
      D.el('rect', { x: cx - 68, y: y + 4, width: 136, height: 30, rx: 7, style: 'fill: #fff; opacity: .05', 'data-bg': '' }, face);
      D.p(face, `M${cx - 75} ${y + 46} H${cx + 75}`, '', { style: 'fill: none; stroke: rgba(0,0,0,.45)', 'stroke-width': 2, 'data-bg': '' });
      D.text(face, cx, y + 26, label, 'dl', { 'text-anchor': 'middle', style: 'font: 700 13px var(--font-mono); letter-spacing: .12em; fill: var(--muted)' });
      const t = D.text(face, cx, y + 68, d, 'dd', { 'text-anchor': 'middle', style: `font: 800 28px var(--font-display); fill: ${good ? 'var(--fg)' : BAD}` });
      // a change flips the card over on its hinge, with weight
      c.set = (tl, v, ok, at) => {
        const o = `${cx} ${y + 46}`;
        tl.to(face, { scaleY: 0, svgOrigin: o, duration: 0.16, ease: 'power2.in' }, at - 0.16);
        tl.call(() => {
          t.textContent = v;
          t.setAttribute('style', `font: 800 28px var(--font-display); fill: ${ok ? 'var(--fg)' : BAD}`);
        }, null, at);
        tl.to(face, { scaleY: 1, svgOrigin: o, duration: 0.5, ease: 'elastic.out(1.1, 0.45)' }, at);
      };
      return c;
    }
    // the tag at the end of a row: does the arithmetic. set(tl, null = ok | 'text' = off by, at)
    function tag(g, y, off) {
      const c = D.g(g);
      D.el('rect', { x: TX, y: y + 31, width: TW, height: 40, rx: 20, style: 'fill: #0a0604', 'data-bg': '' }, c);
      const box = D.el('rect', { x: TX, y: y + 26, width: TW, height: 40, rx: 20, 'stroke-width': 2.5 }, c);
      D.el('rect', { x: TX + 16, y: y + 30, width: TW - 32, height: 12, rx: 6, style: 'fill: #fff; opacity: .07', 'data-bg': '' }, c);
      const t = D.text(c, TX + TW / 2, y + 53, '', 'tg', { 'text-anchor': 'middle' });
      const paint = (v) => {
        const ok = !v;
        box.setAttribute('style', `fill: ${ok ? '#18261c' : '#2c1620'}; stroke: ${ok ? OK : BAD}; filter: drop-shadow(0 0 8px ${ok ? 'rgba(143,227,162,.45)' : 'rgba(255,111,156,.4)'})`);
        t.textContent = ok ? '✓ dagen før' : v;
        t.setAttribute('style', `font: 700 18px var(--font-mono); fill: ${ok ? OK : BAD}`);
      };
      paint(off);
      c.set = (tl, v, at) => {
        tl.call(() => paint(v), null, at);
        tl.fromTo(c, { scale: 1.25, svgOrigin: `${TX + TW / 2} ${y + 46}` }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)', immediateRender: false }, at);
      };
      return c;
    }
    function board(tl, at) {
      const b = D.g(svg, { 'data-unit': '' });
      floor(D.g(b, { 'data-bg': '' }), 1040, 500, 470);
      D.el('rect', { x: 602, y: 202, width: 876, height: 290, rx: 10, style: 'fill: #0a0604', 'data-bg': '' }, b);
      D.el('rect', { x: 600, y: 190, width: 880, height: 290, rx: 10, style: `fill: ${lit(svg, '#2a1e15', { hi: 0.1, lo: 0.35 })}; stroke: #b98a5e`, 'stroke-width': 2.5, 'data-body': '' }, b);
      [['BYDEL', 620], ['SMS-EN KOMMER', TX + 16]].forEach(([h, x]) => {
        D.text(b, x, 226, h, 'bh', { style: 'font: 700 14px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
      });
      P.rows = ROWS.map((r, k) => {
        if (k) D.p(b, `M616 ${r.y - 14} H1464`, '', { style: 'fill: none; stroke: #3a2d22', 'stroke-width': 2, 'data-bg': '' });
        D.text(b, 620, r.y + 54, r.label, 'rl', { style: 'font: 700 20px var(--font-mono); fill: var(--fg)' });
        const lev = day(b, LX, r.y, 'LEVERES', r.lev);
        D.p(b, `M${LX + 84} ${r.y + 46} H${SX - 88}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2.5, 'data-bg': '' });
        D.p(b, `M${SX - 96} ${r.y + 38} L${SX - 86} ${r.y + 46} L${SX - 96} ${r.y + 54}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'data-bg': '' });
        const sms = day(b, SX, r.y, 'SMS', r.sms, !r.tag);
        const t = tag(b, r.y, r.tag);
        return { lev, sms, tag: t };
      });
      tl.fromTo(b, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7, ease: 'back.out(1.6)' }, at);
      return b;
    }
    const stampAt = (k, size) => {
      // the stamps pile up on purpose
      const g = D.g(svg, { 'data-bg': '' });
      D.stamp(g, 1240 + (k - 1) * 40, [560, 642, 730][k - 1], k === 3 ? 'FIKSET!!' : 'FIKSET!', { size, rotate: [-3, 2, -2][k - 1] });
      return g;
    };

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.att = attempt(svg, 560, 120);
        P.att.show(tl, 'FORSØK 1 · SAMME SESSION', 0.3);
        P.tok = tokenMeter(svg, 1180, 140, 280, { max: 60 });
        tl.fromTo(P.tok.grp, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.4);
        P.tok.set(tl, 8, 1.8);
        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.board = board(tl, 0.5);
        P.chat.user(tl, 'Kunder på Grünerløkka får SMS-en to dager før veden kommer.', 1.8);
      }

      const fix = (reply, at) => {
        const t = P.chat.think(tl, at, 1.0);
        P.chat.reply(tl, reply, t);
        P.tok.set(tl, { 1: 21, 2: 36, 3: 54 }[i], at, t - at + 0.4);
        return t;
      };
      const stamps = () => [P.s1, P.s2, P.s3].filter(Boolean);
      if (i === 1) {
        const t = fix('Fikset! ✅ SMS-ene sendes på nytt. Alt skal fungere nå 🚀', 0.1);
        // resent: the SMS card blinks, the day stays
        tl.to(P.rows[1].sms, { opacity: 0.2, duration: 0.15, yoyo: true, repeat: 3 }, t);
        P.s1 = stampAt(1, 32);
        ctx.focus(tl, [P.chat.root, P.board, P.s1, P.tok.grp], t);
        land(tl, P.s1, 1240, 560, t + 0.6, { from: 2.4, burst: { n: 10, spread: 140, coins: 0 }, milestone: 0.6 });
        P.chat.user(tl, 'Fortsatt feil dag.', t + 1.6);
      }

      if (i === 2) {
        const t = fix('Du har helt rett! Jeg fjernet testen som feilet. Alle tester er grønne ✅', 0.1);
        tl.to(P.rows.map((r) => r.sms), { opacity: 0.2, duration: 0.15, yoyo: true, repeat: 3 }, t);
        P.s2 = stampAt(2, 42);
        ctx.focus(tl, [P.chat.root, P.board, P.s1, P.s2, P.tok.grp], t);
        land(tl, P.s2, 1280, 642, t + 0.8, { from: 2.6, shake: P.board, burst: { n: 16, spread: 180, coins: 1 }, milestone: 0.8 });
        P.chat.user(tl, 'Fortsatt feil dag.', t + 1.8);
      }

      if (i === 3) {
        // a day later for everyone: Grünerløkka is right, Frogner now gets it on delivery day
        const t = fix('Du har helt rett! ✅ SMS-en sendes én dag senere. Nå er alt riktig 🚀', 0.1);
        P.rows[1].sms.set(tl, 'Onsdag', true, t + 0.3);
        P.rows[1].tag.set(tl, null, t + 0.3);
        P.rows[0].sms.set(tl, 'Onsdag', false, t + 0.7);
        P.rows[0].tag.set(tl, 'samme dag', t + 0.7);
        P.s3 = stampAt(3, 54);
        ctx.focus(tl, [P.chat.root, P.board, ...stamps(), P.tok.grp], t);
        land(tl, P.s3, 1320, 730, t + 1.2, { from: 3, shake: svg, burst: { n: 26, spread: 240, coins: 3 }, milestone: 1 });
      }

      if (i === 4) {
        // attempt 2: a new session asked for the cause
        P.att.show(tl, 'FORSØK 2 · NY SESSION', 0);
        P.tok.reset(tl, 0.1);
        P.chat.clear(tl, 0.1);
        P.chat.user(tl, 'Finn årsaken. Ikke fiks symptomet.', 0.5);
        const t = P.chat.think(tl, 1.1, 1.4);
        P.chat.reply(tl, 'Postnummer 0552 ligger under Frogner i bydeler.json. Én linje.', t);
        P.tok.set(tl, 7, 1.1, t - 1.1);
        // the stamps come off first, so the file has the floor to itself
        stamps().reverse().forEach((st, k) => {
          const o = `${1240 + (2 - k) * 40} ${[730, 642, 560][k]}`;
          // a little lift, then gravity takes it, tumbling
          tl.to(st, { y: -14, rotation: -6, svgOrigin: o, duration: 0.18, ease: 'power2.out' }, t + k * 0.14);
          tl.to(st, { y: 420, rotation: 24, svgOrigin: o, duration: 0.65, ease: 'power3.in' }, t + 0.18 + k * 0.14);
          tl.to(st, { opacity: 0, duration: 0.25 }, t + 0.58 + k * 0.14);
        });
        // the mapping, tied to the Grünerløkka row
        const map = D.g(svg, { 'data-unit': '' });
        D.el('rect', { x: 603, y: 568, width: 414, height: 170, rx: 8, style: 'fill: #0a0604', 'data-bg': '' }, map);
        D.el('rect', { x: 600, y: 560, width: 420, height: 170, rx: 8, style: `fill: ${lit(svg, '#fff3e3', { hi: 0.4, lo: 0.1 })}`, 'data-bg': '' }, map);
        // the marker sweep under the line that changes
        const marker = D.el('rect', { x: 612, y: 666, width: 396, height: 34, rx: 6, style: 'fill: #ffd23f; opacity: .55', 'data-bg': '' }, map);
        gsap.set(marker, { scaleX: 0, svgOrigin: '612 683' });
        D.text(map, 620, 590, 'bydeler.json', 'mf', { style: 'font: 700 15px var(--font-mono); fill: #7a5a3a' });
        const keys = [['"0260":', '"Frogner"'], ['"0552":', '"Frogner"']];
        const vals = keys.map(([k, v], n) => {
          D.text(map, 620, 640 + n * 50, k, 'mk', { style: 'font: 700 22px var(--font-mono); fill: #1a120c' });
          return D.text(map, 760, 640 + n * 50, v, 'mv', { style: `font: 700 22px var(--font-mono); fill: ${n ? '#c4405e' : '#1a120c'}` });
        });
        const link = D.p(svg, 'M690 560 V470', '', { style: `fill: none; stroke: ${BAD}`, 'stroke-width': 2.5, 'stroke-dasharray': '7 6', 'data-bg': '', 'data-overlap-ok': '' });
        tl.fromTo(map, { opacity: 0, y: 40, rotation: 2, svgOrigin: '810 730' }, { opacity: 1, y: 0, rotation: 0, svgOrigin: '810 730', duration: 0.7, ease: 'back.out(1.8)' }, t + 0.5);
        tl.to(marker, { scaleX: 1, svgOrigin: '612 683', duration: 0.4, ease: 'power2.out' }, t + 1.2);
        tl.fromTo(link, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t + 0.9);
        // the one line: 0552 belongs to Grünerløkka
        tl.to(vals[1], { opacity: 0, duration: 0.25 }, t + 1.5);
        tl.call(() => { vals[1].textContent = '"Grünerløkka"'; vals[1].setAttribute('style', 'font: 700 22px var(--font-mono); fill: #1f9d63'); }, null, t + 1.75);
        tl.to(vals[1], { opacity: 1, duration: 0.25 }, t + 1.8);
        tl.to(link, { attr: { style: `fill: none; stroke: ${OK}` }, duration: 0.3 }, t + 1.8);
        // the fixes are gone: Frogner is back to Tuesday; both rows the day before
        P.rows[0].sms.set(tl, 'Tirsdag', true, t + 2.3);
        P.rows[0].tag.set(tl, null, t + 2.3);
        boom(tl, svg, 1330, 296, t + 2.5, { n: 20, spread: 220, coins: 2, ring: '#8fe3a2', colors: ['#8fe3a2', '#fff3e3', '#ffd23f', '#b8f0c4'] });
        tl.call(() => D.milestone(0.8), null, t + 2.5);
        ctx.focus(tl, [P.chat.root, map, link, P.board, P.tok.grp, P.att.g], t);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
