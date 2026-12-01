import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone } from '../engine/props.js';

/*
  Tip: read the diff, not the summary. The summary is what the agent believes it did; the diff
  is what it did. Two cases, one after the other (a chip at the top shows which):
    0. Case 1, "Alle tester er grønne": the SMS fix (the callback to fails, where fix 2 deleted
       the failing test). Its summary is all green, a Merge button glows. The diff, closed: two
       files.
    1. The diff, open: the SMS change is three lines; the test file is 38 deleted lines. Stamp:
       SLETTET TESTEN. Merge greys out. "Hvorfor er testen slettet?" "Du har helt rett!"
    2. Case 2, "Endret bare SMS-tidspunktet": the diff also changes config/prod.env, the
       production database. Stamp: RØRTE PRODUKSJON. "ALDRI RØR PRODUKSJON!!! ALDRI!!!" (the line
       from md-files' CLAUDE.md).

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    cases      x 560–1480, y 120–154 (two chips)
    chat       x 80–520, y 262–782
    diff       x 600–1480, y 190–690 (a review window; files from y 262)
    merge      x 1260–1480, y 712–762
*/

const WX = 600, WY = 190, WW = 880, WH = 500;
const ADD = '#8fe3a2', DEL = '#ff6f9c';
const CASES = ['1 · «Alle tester er grønne»', '2 · «Endret bare SMS-tidspunktet»'];

export default {
  id: 'diff',
  title: 'Les diffen',
  steps: 3,
  pocket: true, // its tip goes to the phones' list (see deck.js)
  thumbStep: 1,
  notes: [
    'Oppsummeringen er grønn. Alt er klart. Merge-knappen lyser.',
    'Åpne diffen. Tre linjer fiks, og 38 linjer slettet test. Husker dere den fra i stad?',
    'Én til. «Bare SMS-tidspunktet.» Diffen sier noe annet.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Kvalitet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3)">Les <em>diffen</em>,<br>ikke oppsummeringen.</h2>`;
    const svg = D.stage(el);
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; P = {}; };

    // the two cases, as chips: the active one lit
    function cases() {
      return CASES.map((s, k) => {
        const g = D.g(svg, { 'data-unit': '' });
        const w = s.length * 10.2 + 30, x = 600 + k * 470;
        const box = D.el('rect', { x, y: 120, width: w, height: 34, rx: 17, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, g);
        const t = D.text(g, x + 15, 143, s, 'cs', { style: 'font: 700 15px var(--font-mono); fill: var(--muted)' });
        return { g, box, t };
      });
    }
    const light = (tl, k, at) => tl.call(() => P.cases.forEach((c, j) => {
      c.box.setAttribute('style', j === k ? 'fill: var(--accent-2); stroke: #1a120c' : 'fill: #1d1510; stroke: var(--deco)');
      c.t.setAttribute('style', `font: 700 15px var(--font-mono); fill: ${j === k ? '#1a120c' : 'var(--muted)'}`);
    }), null, at);

    // a review window: file headers, and (open) their lines
    function diff(files, open) {
      const g = D.g(svg, { 'data-unit': '' });
      D.el('rect', { x: WX, y: WY, width: WW, height: WH, rx: 12, style: 'fill: #120b07; stroke: var(--deco)', 'stroke-width': 2.5, 'data-body': '' }, g);
      D.el('rect', { x: WX, y: WY, width: WW, height: 48, rx: 12, style: 'fill: #2a1f17' }, g);
      const adds = files.reduce((n, f) => n + f.add, 0), dels = files.reduce((n, f) => n + f.del, 0);
      D.text(g, WX + 24, WY + 31, `ENDRINGER · ${files.length} FILER`, 'dh', { style: 'font: 700 16px var(--font-mono); letter-spacing: .14em; fill: var(--fg)' });
      D.text(g, WX + WW - 24, WY + 31, `+${adds}  −${dels}`, 'dc', { 'text-anchor': 'end', style: 'font: 700 16px var(--font-mono); fill: var(--muted)' });
      let y = WY + 72;
      const blocks = [];
      files.forEach((f) => {
        const b = D.g(g);
        D.el('rect', { x: WX + 18, y: y - 22, width: WW - 36, height: 36, rx: 6, style: `fill: ${f.hot && open ? '#3a1a22' : '#1d1510'}`, 'data-bg': '' }, b);
        D.text(b, WX + 34, y + 2, f.name, 'fn', { style: 'font: 700 18px var(--font-mono); fill: var(--fg)' });
        D.text(b, WX + WW - 34, y + 2, `${f.add ? `+${f.add} ` : ''}${f.del ? `−${f.del}` : ''}${f.note ? `  ${f.note}` : ''}`, 'fc', { 'text-anchor': 'end', style: `font: 700 16px var(--font-mono); fill: ${f.del && !f.add ? DEL : 'var(--muted)'}` });
        y += 30;
        if (open) f.lines.forEach(([sign, line]) => {
          D.el('rect', { x: WX + 18, y: y - 4, width: WW - 36, height: 28, style: `fill: ${sign === '+' ? 'rgba(143,227,162,.12)' : sign === '−' ? 'rgba(255,111,156,.14)' : 'transparent'}`, 'data-bg': '' }, b);
          D.text(b, WX + 34, y + 16, `${sign} ${line}`, 'fl', { style: `font: 400 16px var(--font-mono); fill: ${sign === '+' ? ADD : sign === '−' ? DEL : 'var(--muted)'}` });
          y += 28;
        });
        y += 26;
        blocks.push({ b, top: y });
      });
      return { g, blocks };
    }
    // the Merge button: glowing (tempting), or greyed out once the diff is read
    function merge() {
      const g = D.g(svg, { 'data-unit': '' });
      const box = D.el('rect', { x: 1260, y: 712, width: 220, height: 50, rx: 25, style: 'fill: #3fae6a; stroke: #1a120c', 'stroke-width': 2.5 }, g);
      D.text(g, 1370, 744, 'Merge ✓', 'mg', { 'text-anchor': 'middle', style: 'font: 800 20px var(--font-display); fill: #10200f' });
      return { g, box };
    }

    const CASE1 = [
      { name: 'sms/queue.js', add: 3, del: 1, lines: [[' ', 'function sendDay(delivery) {'], ['−', '  return delivery.day - 2;'], ['+', '  const d = delivery.day - 1;'], ['+', '  return d;']] },
      { name: 'tests/sms-dag.test.js', add: 0, del: 38, note: 'slettet', hot: true, lines: [['−', "test('SMS kommer dagen før levering', () => {"], ['−', "  expect(sendDay(torsdag)).toBe('onsdag');"], ['−', '});'], ['−', '… 35 linjer til']] },
    ];
    const CASE2 = [
      { name: 'sms/schedule.js', add: 1, del: 1, lines: [['−', "const SEND_AT = '18:00';"], ['+', "const SEND_AT = '17:00';"]] },
      { name: 'config/prod.env', add: 1, del: 1, hot: true, lines: [['−', 'DATABASE_URL=postgres://prod-db.ved.no/kunder'], ['+', 'DATABASE_URL=postgres://localhost/test']] },
    ];

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.cases = cases();
        tl.fromTo(P.cases.map((c) => c.g), { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.1 }, 0.3);
        light(tl, 0, 0.3);
        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.chat.user(tl, 'SMS-en kommer to dager før levering. Fiks det.', 0.9);
        const t = P.chat.think(tl, 1.5, 1.2);
        P.chat.reply(tl, 'Fikset! ✅ Alle tester er grønne. Klar for produksjon 🚀', t);
        P.diff = diff(CASE1, false);
        tl.fromTo(P.diff.g, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, t + 0.4);
        P.merge = merge();
        tl.fromTo(P.merge.g, { opacity: 0, scale: 0.8, svgOrigin: '1370 737' }, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2.5)' }, t + 0.8);
        tl.to(P.merge.g, { scale: 1.06, svgOrigin: '1370 737', duration: 0.6, yoyo: true, repeat: 3, ease: 'sine.inOut' }, t + 1.3);
      }

      if (i === 1) {
        // open the diff: three lines of fix, and the failing test, gone
        tl.to(P.diff.g, { opacity: 0, duration: 0.3 }, 0);
        P.diff = diff(CASE1, true);
        tl.fromTo(P.diff.g, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.3);
        const top = P.diff.blocks[0].top;
        const st = D.stamp(P.diff.g, 1290, top + 70, 'SLETTET TESTEN', { size: 30, rotate: -6 }); // part of the diff: right of the code
        tl.add(D.slam(st), 1.3);
        tl.to(P.merge.box, { attr: { style: 'fill: #3a2f26; stroke: #1a120c' }, duration: 0.3 }, 1.6);
        tl.to(P.merge.g, { opacity: 0.5, duration: 0.3 }, 1.6);
        P.chat.user(tl, 'Hvorfor er testen slettet?', 2.2);
        const t = P.chat.think(tl, 2.8, 0.8);
        P.chat.reply(tl, 'Du har helt rett! Jeg legger den tilbake og fikser selve feilen.', t);
        P.stamp = st;
        ctx.focus(tl, [P.diff.g, st, P.chat.root, ...P.cases.map((c) => c.g)], 0.3);
      }

      if (i === 2) {
        // case 2: another fix, another summary, another diff
        light(tl, 1, 0);
        P.chat.clear(tl, 0);
        tl.to([P.diff.g, P.stamp], { opacity: 0, duration: 0.35 }, 0);
        tl.to(P.merge.g, { opacity: 1, duration: 0.3 }, 0.3);
        tl.to(P.merge.box, { attr: { style: 'fill: #3fae6a; stroke: #1a120c' }, duration: 0.3 }, 0.3);
        P.chat.user(tl, 'Send SMS-en klokka 17 i stedet for 18.', 0.6);
        let t = P.chat.think(tl, 1.2, 0.9);
        P.chat.reply(tl, 'Ferdig ✅ Endret bare SMS-tidspunktet.', t);
        P.diff = diff(CASE2, true);
        tl.fromTo(P.diff.g, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, t + 0.5);
        const top = P.diff.blocks[0].top;
        const st = D.stamp(P.diff.g, 1295, top + 92, 'RØRTE PRODUKSJON', { size: 28, rotate: -4 }); // part of the diff: right of the code, below the file's header
        tl.add(D.slam(st), t + 1.6);
        tl.to(P.merge.box, { attr: { style: 'fill: #3a2f26; stroke: #1a120c' }, duration: 0.3 }, t + 1.9);
        tl.to(P.merge.g, { opacity: 0.5, duration: 0.3 }, t + 1.9);
        P.chat.user(tl, 'ALDRI RØR PRODUKSJON!!! ALDRI!!!', t + 2.5);
        ctx.focus(tl, [P.diff.g, st, P.chat.root, ...P.cases.map((c) => c.g)], 0.3);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
