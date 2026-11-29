import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { relayState } from '../engine/relay.js';
import { healCredits } from './heal.js';
import { BUGS } from '../../ved/public/js/healpage.js';

/*
  The end, after the takeaways: thanks, questions, and what the room did today in numbers, drawn
  as the title block of the talk's last sheet. Only real numbers; a cell with nothing to count
  shows a dash.
    0. "Spørsmål?" rises; the four cells count up one after another: how many joined, the price
       the room set, the orders and what they came to, the bugs the room found.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    question   centred, y 250–440 (DOM)
    ledger     x 240–1360, y 540–700: label y 528, four cells 280 wide
*/

const LX = 240, LY = 548, CW = 280, CH = 150;
const kr = (n) => `${Math.round(n).toLocaleString('nb-NO')} kr`;

export default {
  id: 'closing',
  title: 'Spørsmål',
  steps: 1,
  notes: ['Takk. Spørsmål? Tallene er det salen gjorde i dag.'],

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

    const reset = () => { svg.innerHTML = ''; };

    const play = () => {
      const tl = gsap.timeline();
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
        ['I SALEN', people, (v) => String(Math.round(v)), people ? 'var med fra telefonen' : ''],
        ['PRISEN', relayState.priceCount ? price : 0, (v) => kr(v), relayState.priceCount ? `satt av ${relayState.priceCount}` : ''],
        ['BESTILLINGER', orders.length, (v) => String(Math.round(v)), orders.length ? kr(sacks * price) : ''],
        ['FEIL FUNNET', found, (v) => `${Math.round(v)} av ${BUGS.length}`, found ? 'av salen' : ''],
      ];
      const ledger = D.g(svg, { 'data-unit': '' });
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

    return D.stepper(ctx, { reset, play });
  },
};
