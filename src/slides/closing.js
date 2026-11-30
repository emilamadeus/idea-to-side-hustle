import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { relayState, onRelay } from '../engine/relay.js';
import { healCredits } from './heal.js';
import { BUGS } from '../../ved/public/js/healpage.js';

/*
  The end, after the takeaways: thanks, questions, and what the room did today in numbers, drawn
  as the title block of the talk's last sheet. Only real numbers; a cell with nothing to count
  shows a dash.
    0. "Spørsmål?" rises; the four cells count up one after another: how many joined, the price
       the room set, the orders and what they came to, the bugs the room found.
    1. The questions the phones sent during the talk (no names), as cards in place of the
       numbers: up to six, oldest first, "+ n til" for the rest. New ones arrive live.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    question   centred, y 250–440 (DOM)
    ledger     x 240–1360, y 540–700: label y 528, four cells 280 wide
    questions  step 1: x 240–1360, y 500–770: label y 528, six cards 550 × 66 in two columns
*/

const LX = 240, LY = 548, CW = 280, CH = 150;
const kr = (n) => `${Math.round(n).toLocaleString('nb-NO')} kr`;

export default {
  id: 'closing',
  title: 'Spørsmål',
  room: true, // the questions come from the phones
  steps: 2,
  notes: [
    'Takk. Spørsmål? Tallene er det salen gjorde i dag.',
    'Dette er spørsmålene dere sendte underveis. Vi starter der.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Slutt</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Takk.</h2>
      <h1 class="cl-q" style="position:absolute;left:0;right:0;top:calc(var(--u)*15.5);text-align:center;margin:0;
        font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-tracking);
        font-size:calc(var(--u)*11);line-height:1;color:var(--fg)">Spørsmål?</h1>`;
    const svg = D.stage(el);
    const tip = ctx.$('.tip'), q = ctx.$('.cl-q');

    let P = {};
    const reset = () => { svg.innerHTML = ''; P = {}; };

    // the room's questions as cards: two columns, up to six, oldest first
    const QX = [240, 810], QY = 548, QW = 550, QH = 66, QG = 12;
    const wrapQ = (t, n) => t.split(' ').reduce((ls, w) => { const l = ls[ls.length - 1]; if (l != null && (l + ' ' + w).length <= n) ls[ls.length - 1] = l + ' ' + w; else ls.push(w); return ls; }, []);
    function questions(fresh = false) {
      P.qs?.remove();
      const list = relayState.questions || [];
      const g = D.g(svg, { 'data-unit': '' });
      D.text(g, 240, QY - 20, 'FRA TELEFONENE', 'ql', { style: 'font: 700 15px var(--font-mono); letter-spacing: .18em; fill: var(--muted)' });
      if (!list.length) D.text(g, 240, QY + 40, 'Ingen sendt ennå.', 'qn', { style: 'font: 600 24px var(--font-display); fill: var(--muted)' });
      list.slice(0, 6).forEach((q, k) => {
        const x = QX[k % 2], y = QY + Math.floor(k / 2) * (QH + QG);
        const c = D.g(g, { 'data-unit': '' });
        D.el('rect', { x, y, width: QW, height: QH, rx: 12, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, c);
        let lines = wrapQ(q.text, 52);
        if (lines.length > 2) lines = [lines[0], lines[1].slice(0, 49) + '…'];
        lines.forEach((l, i) => D.text(c, x + 20, y + (lines.length > 1 ? 28 + i * 24 : 40), l, 'qt', { style: 'font: 600 18px var(--font-display); fill: var(--fg)' }));
        if (fresh && k === list.length - 1) gsap.fromTo(c, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 });
      });
      if (list.length > 6) D.text(g, 1360, QY - 20, `+ ${list.length - 6} til`, 'qm', { 'text-anchor': 'end', style: 'font: 700 15px var(--font-mono); fill: var(--accent-2)' });
      P.qs = g;
      return g;
    }

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 1) {
        tl.to(P.ledger, { opacity: 0, y: -10, duration: 0.35 }, 0);
        tl.call(() => { P.ledger?.remove(); }, null, 0.4);
        const g = questions();
        tl.fromTo(g, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.4);
        return tl;
      }
      stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
      stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
      tl.add(fx.rise(tip, { stagger: 0.02 }), 0);
      tl.add(fx.rise(q, { stagger: 0.04 }), 0.3);

      // what the room did today
      const people = (relayState.people || []).length;
      const orders = relayState.orders || [];
      const price = relayState.price || 129;
      const sacks = orders.reduce((n, o) => n + (o.sekker || 0), 0);
      const found = healCredits().length;
      const CELLS = [
        ['MED', people, (v) => String(Math.round(v)), people ? 'fra telefonen' : ''],
        ['PRISEN', relayState.priceCount ? price : 0, (v) => kr(v), relayState.priceCount ? `satt av ${relayState.priceCount}` : ''],
        ['BESTILLINGER', orders.length, (v) => String(Math.round(v)), orders.length ? kr(sacks * price) : ''],
        ['FEIL FUNNET', found, (v) => `${Math.round(v)} av ${BUGS.length}`, found ? 'av salen' : ''],
      ];
      const ledger = D.g(svg, { 'data-unit': '' });
      P.ledger = ledger;
      D.text(ledger, LX, LY - 20, 'DAGENS REGNSKAP', 'll', { style: 'font: 700 15px var(--font-mono); letter-spacing: .18em; fill: var(--muted)' });
      D.el('rect', { x: LX, y: LY, width: CW * 4, height: CH, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2.5 }, ledger);
      tl.fromTo(ledger, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5 }, 1.0);
      CELLS.forEach(([label, value, fmt, sub], k) => {
        const x = LX + k * CW;
        if (k) D.p(ledger, `M${x} ${LY} V${LY + CH}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2.5, 'data-bg': '' });
        D.text(ledger, x + 24, LY + 36, label, 'cl', { style: 'font: 700 14px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
        const num = D.text(ledger, x + 24, LY + 96, value ? fmt(0) : '–', 'cn', { style: 'font: 800 44px var(--font-display); letter-spacing: -.02em; fill: var(--accent-2)' });
        D.text(ledger, x + 24, LY + 128, sub, 'cs', { style: 'font: 600 16px var(--font-display); fill: var(--muted)' });
        if (value) {
          const c = { v: 0 };
          tl.to(c, { v: value, duration: 1.2, ease: 'power2.out', onUpdate: () => { num.textContent = fmt(c.v); }, onComplete: () => { num.textContent = fmt(value); } }, 1.4 + k * 0.45);
        }
      });
      tl.call(() => D.milestone(0.8), null, 1.4 + CELLS.length * 0.45 + 0.8);
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    // a question that arrives while they are on screen joins them
    const off = onRelay((m) => { if (m.type === 'question' && P.qs?.isConnected) questions(true); });
    return { ...s, dispose() { off(); s.dispose?.(); } };
  },
};
