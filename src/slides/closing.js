import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { relayState, onRelay, relaySend } from '../engine/relay.js';
import { healCredits } from './heal.js';
import { BUGS } from '../../ved/public/js/healpage.js';

/*
  The end, after the takeaways: thanks, questions, and what the room did today in numbers, drawn
  as the title block of the talk's last sheet. Only real numbers; a cell with nothing to count
  shows a dash.
    0. "Spørsmål?" rises; the four cells count up one after another: how many joined, the price
       the room set, the orders and what they came to, the bugs the room found.
       Every phone gets "Din kveld": its own evening (relay recap, ved/public/js/recap.js).
    1. The questions the phones sent during the talk (no names): the numbers go, "Spørsmål?"
       shrinks to the top, and the questions fill the sheet as cards in talk order, each labelled
       with the sheet it was asked during. The grid fits the count (up to 4 × 7). New ones arrive live.
       Click a card: the deck shows that sheet, finished (deck.visit); Esc or the chip comes back.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    question   centred, y 250–440 (DOM)
    ledger     x 240–1360, y 540–700: label y 528, four cells 280 wide
    questions  step 1: "Spørsmål?" scaled to y ~90–160; label y 196; cards x 80–1520, y 214–774
*/

const LX = 240, LY = 548, CW = 280, CH = 150;
const kr = (n) => `${Math.round(n).toLocaleString('nb-NO')} kr`;

export default {
  id: 'closing',
  title: 'Spørsmål',
  room: true, // the questions come from the phones
  steps: 2,
  notes: [
    'Takk. Spørsmål? Tallene er det salen gjorde i dag. Sjekk telefonen: der står kvelden din.',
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
    const reset = () => { svg.innerHTML = ''; P = {}; gsap.set(q, { clearProps: 'transform' }); };

    // the room's questions as cards, in talk order (the sheet each came during, then time), each
    // labelled with that sheet. The grid fits the count: 2 columns for a few, up to 4 × 7 for many.
    const AX = 80, AY = 214, AW = 1440, AH = 560, GAP = 12;
    const wrapQ = (t, n) => t.split(' ').reduce((ls, w) => { const l = ls[ls.length - 1]; if (l != null && (l + ' ' + w).length <= n) ls[ls.length - 1] = l + ' ' + w; else ls.push(w); return ls; }, []);
    function questions(freshId = null) {
      P.qs?.remove();
      const all = (relayState.questions || []).slice().sort((a, b) => (a.sheet?.n ?? 999) - (b.sheet?.n ?? 999) || a.t - b.t);
      const g = D.g(svg, { 'data-unit': '' });
      D.text(g, AX, AY - 18, 'FRA TELEFONENE', 'ql', { style: 'font: 700 15px var(--font-mono); letter-spacing: .18em; fill: var(--muted)' });
      if (all.length) D.text(g, AX + AW, AY - 18, `${all.length} ${all.length === 1 ? 'SPØRSMÅL' : 'SPØRSMÅL'}`, 'qc', { 'text-anchor': 'end', style: 'font: 700 15px var(--font-mono); letter-spacing: .14em; fill: var(--accent-2)' });
      if (!all.length) D.text(g, AX, AY + 40, 'Ingen sendt ennå.', 'qn', { style: 'font: 600 24px var(--font-display); fill: var(--muted)' });
      const cols = all.length <= 4 ? 2 : all.length <= 12 ? 3 : 4;
      const maxRows = 7, list = all.slice(0, cols * maxRows);
      const rows = Math.max(1, Math.ceil(list.length / cols));
      const w = (AW - (cols - 1) * GAP) / cols, h = Math.min(120, (AH - (rows - 1) * GAP) / rows);
      const fs = cols <= 2 ? 20 : cols === 3 ? 17 : 15, lh = Math.round(fs * 1.3);
      const per = Math.floor((w - 36) / (fs * 0.5)), maxLines = Math.max(1, Math.floor((h - 38) / lh));
      list.forEach((q, k) => {
        const x = AX + (k % cols) * (w + GAP), y = AY + Math.floor(k / cols) * (h + GAP);
        // a click shows the sheet it was asked during (deck.visit); Esc or the chip comes back here
        const c = D.g(g, { 'data-unit': '', 'data-interactive': '', style: q.sheet ? 'cursor: pointer' : '' });
        const box = D.el('rect', { x, y, width: w, height: h, rx: 12, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, c);
        if (q.sheet) {
          c.addEventListener('click', () => ctx.deck?.visit(q.sheet.n - 1));
          c.addEventListener('pointerenter', () => box.setAttribute('style', 'fill: #241a13; stroke: var(--accent-2)'));
          c.addEventListener('pointerleave', () => box.setAttribute('style', 'fill: #1d1510; stroke: var(--deco)'));
        }
        const where = q.sheet ? `ARK ${String(q.sheet.n).padStart(2, '0')} · ${q.sheet.title} ↗` : 'FØR START';
        D.text(c, x + 18, y + 24, where.length > per + 6 ? where.slice(0, per + 5) + '…' : where, 'qs', { style: 'font: 700 12px var(--font-mono); letter-spacing: .08em; fill: var(--accent-2)' });
        let lines = wrapQ(q.text, per);
        if (lines.length > maxLines) lines = [...lines.slice(0, maxLines - 1), lines[maxLines - 1].slice(0, per - 1) + '…'];
        lines.forEach((l, i) => D.text(c, x + 18, y + 26 + lh + i * lh, l, 'qt', { style: `font: 600 ${fs}px var(--font-display); fill: var(--fg)` }));
        if (freshId && q.id === freshId) gsap.fromTo(c, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 });
      });
      if (all.length > list.length) D.text(g, AX + AW, AY + AH + 22, `+ ${all.length - list.length} til`, 'qm', { 'text-anchor': 'end', style: 'font: 700 15px var(--font-mono); fill: var(--accent-2)' });
      P.qs = g;
      return g;
    }

    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 1) {
        // the numbers go, "Spørsmål?" shrinks to the top, and the room's questions fill the sheet
        tl.to(P.ledger, { opacity: 0, y: -10, duration: 0.35 }, 0);
        tl.call(() => { P.ledger?.remove(); }, null, 0.4);
        const u = el.clientWidth / 100;
        tl.to(q, { scale: 0.36, y: -10.5 * u, transformOrigin: '50% 0%', duration: 0.6, ease: 'power3.inOut' }, 0.1);
        const g = questions();
        tl.fromTo(g, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.6);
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
      // every phone gets its own evening ("Din kveld", ved/public/js/recap.js)
      if (!instant && !ctx.deck?.instant) tl.call(() => relaySend({ type: 'recap' }), null, 0.5);
      return tl;
    };

    const s = D.stepper(ctx, { reset, play });
    // a question that arrives while they are on screen joins them
    const off = onRelay((m) => { if (m.type === 'question' && P.qs?.isConnected) questions(m.q?.id); });
    return { ...s, dispose() { off(); s.dispose?.(); } };
  },
};
