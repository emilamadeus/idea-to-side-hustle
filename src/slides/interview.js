import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, attempt } from '../engine/props.js';
import { relayState } from '../engine/relay.js';
import { glow, lit, burst, slam } from '../engine/juice.js';

/*
  Tip: let the agent interview you first. The firewood subscription, before any spec exists. A
  card on the right holds what the product needs to know: how often, where, payment, what if the
  customer isn't home, the price.
    0. Attempt 1: "Lag et vedabonnement." The agent fills every field itself, each guess tagged
       ANTATT (one it never thought of: MANGLER), and says it's done.
    1. Attempt 2 (new session): "Intervju meg først, ett spørsmål om gangen." One question at a
       time; each answer fills its field, green. The price is the one the room set (price.js).
    2. The question you hadn't thought of: what if the customer isn't home? The last field fills,
       the card is stamped KLAR FOR SPEC: the answers go into the living spec (shown two slides back).
  Comes after full-scope: that slide says you need every requirement at once; this is how you get them.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    attempt    x 560–1000, y 120–154
    chat       x 80–520, y 262–782
    card       x 620–1460, y 190–700: header y 190–250; five rows from y 268, 80 apart
               (label x 650, value x 860, tag x 1290–1430) · stamp on the header, x 1150–1440, y 196–244
*/

const CX = 620, CY = 190, CW = 840, CH = 510, RY = 268, RH = 80;
const OK = '#8fe3a2', BAD = '#ff6f9c';
const LABELS = ['HVOR OFTE', 'HVOR', 'BETALING', 'IKKE HJEMME', 'PRIS'];

export default {
  id: 'interview',
  title: 'Intervju først',
  steps: 3,
  pocket: true, // its tip goes to the phones' list (see deck.js)
  thumbStep: 1,
  notes: [
    'Én setning inn. Den fyller alle hullene selv, og sier ferdig.',
    'Samme start, men be den intervjue deg. Ett spørsmål om gangen. Svarene blir kravene.',
    'Og så spør den om noe du ikke hadde tenkt på. Nå er det klart for spec-en.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Plan</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.2)">La agenten<br><em>intervjue deg</em> først.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1040, cy: 440 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    // the card: what the product needs to know, one row per question
    function card() {
      const g = D.g(svg, { 'data-unit': '' });
      D.el('rect', { x: CX + 4, y: CY + 12, width: CW, height: CH, rx: 16, 'data-bg': '', style: 'fill: #000; opacity: .45; filter: blur(8px)' }, g); // it sits off the wall
      D.el('rect', { x: CX, y: CY + 8, width: CW, height: CH, rx: 16, 'data-bg': '', style: 'fill: #3a2a1e' }, g); // its slab
      D.el('rect', { x: CX, y: CY, width: CW, height: CH, rx: 16, style: `fill: ${lit(svg, '#231a13', { hi: 0.07, lo: 0.3 })}; stroke: var(--deco)`, 'stroke-width': 2.5, 'data-body': '' }, g);
      D.el('rect', { x: CX, y: CY, width: CW, height: 60, rx: 16, style: `fill: ${lit(svg, '#3a2b20', { hi: 0.14 })}`, 'data-bg': '' }, g);
      D.el('rect', { x: CX + 10, y: CY + 4, width: CW - 20, height: 14, rx: 7, style: 'fill: #fff; opacity: .07', 'data-bg': '' }, g); // the sheen on its header
      D.p(g, `M${CX} ${CY + 60} H${CX + CW}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2, 'data-bg': '' });
      D.text(g, CX + 30, CY + 39, 'VEDABONNEMENTET', 'ch', { style: 'font: 700 18px var(--font-mono); letter-spacing: .16em; fill: var(--fg)' });
      const rows = LABELS.map((label, k) => {
        const y = RY + k * RH;
        if (k) D.p(g, `M${CX + 24} ${y - 8} H${CX + CW - 24}`, '', { style: 'fill: none; stroke: #3a2d22', 'stroke-width': 2, 'data-bg': '' });
        D.text(g, CX + 30, y + 42, label, 'cl', { style: 'font: 700 15px var(--font-mono); letter-spacing: .14em; fill: var(--muted)' });
        const val = D.text(g, CX + 240, y + 44, '', 'cv', { style: 'font: 700 26px var(--font-display); fill: var(--fg)' });
        const tag = D.g(g, { opacity: 0 });
        D.el('rect', { x: CX + 670, y: y + 22, width: 140, height: 36, rx: 18, style: 'fill: #000; opacity: .4' }, tag);
        const box = D.el('rect', { x: CX + 670, y: y + 18, width: 140, height: 36, rx: 18, style: `fill: ${BAD}` }, tag);
        D.el('rect', { x: CX + 680, y: y + 21, width: 120, height: 10, rx: 5, style: 'fill: #fff; opacity: .3' }, tag);
        const tt = D.text(tag, CX + 740, y + 42, '', 'ct', { 'text-anchor': 'middle', style: 'font: 700 14px var(--font-mono); letter-spacing: .14em; fill: #1a120c' });
        return { y, val, tag, box, tt };
      });
      return { g, rows };
    }
    // one field: its value and its tag (ANTATT, MANGLER or ✓)
    const fill = (tl, k, value, kind, at) => {
      const r = P.card.rows[k];
      tl.call(() => {
        r.val.textContent = value;
        r.val.setAttribute('style', `font: 700 26px var(--font-display); fill: ${kind === 'ok' ? 'var(--fg)' : kind === 'none' ? 'var(--muted)' : '#d9c6b0'}`);
        r.box.setAttribute('style', `fill: ${lit(svg, kind === 'ok' ? OK : BAD, { hi: 0.4 })}; filter: drop-shadow(0 0 8px ${kind === 'ok' ? OK : BAD}88)`);
        r.tt.textContent = { ok: '✓ SVAR', guess: 'ANTATT', none: 'MANGLER' }[kind];
      }, null, at);
      // the value slides in past its place and settles; the tag winds up and pops
      tl.fromTo(r.val, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.55, ease: 'back.out(2.2)', immediateRender: false }, at);
      tl.fromTo(r.tag, { opacity: 0, scale: 0.3, svgOrigin: `${CX + 740} ${r.y + 36}` }, { opacity: 1, scale: 1, svgOrigin: `${CX + 740} ${r.y + 36}`, duration: 0.6, ease: 'elastic.out(1.2, 0.45)', immediateRender: false }, at + 0.1);
      if (kind === 'ok' && !ctx.deck?.instant) {
        const b = burst(tl, svg, CX + 740, r.y + 36, at + 0.2, { n: 8, coins: 0, spread: 90, colors: [OK, '#fff3e3', '#ffd23f'], ring: OK });
        b.firstChild.setAttribute('r', 40);
        gsap.set(b.children[1], { opacity: 0 });
        tl.call(() => b.remove(), null, at + 2.4);
      }
    };

    const play = (i) => {
      const tl = gsap.timeline();
      const price = relayState.price || 129;
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.att = attempt(svg, 560, 120);
        P.att.show(tl, 'FORSØK 1', 0.3);
        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.card = card();
        tl.fromTo(P.card.g, { opacity: 0, y: 50, scale: 0.96, svgOrigin: `${CX + CW / 2} ${CY + CH}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${CX + CW / 2} ${CY + CH}`, duration: 0.8, ease: 'back.out(1.6)' }, 0.4);
        P.chat.user(tl, 'Lag et vedabonnement.', 0.9);
        const t = P.chat.think(tl, 1.4, 2.6);
        // while it "thinks", it decides everything itself
        [['Hver uke', 'guess'], ['Hele Norge', 'guess'], ['Kort på nett', 'guess'], ['–', 'none'], ['199 kr', 'guess']]
          .forEach(([v, kind], k) => fill(tl, k, v, kind, 1.7 + k * 0.45));
        P.chat.reply(tl, 'Ferdig! 🚀 Abonnementet er klart.', t);
      }

      if (i === 1) {
        // a new session: the same idea, but it asks first
        P.att.show(tl, 'FORSØK 2 · NY SESSION', 0);
        P.chat.clear(tl, 0);
        P.card.rows.forEach((r) => tl.to([r.val, r.tag], { opacity: 0, duration: 0.3 }, 0));
        P.chat.user(tl, 'Jeg vil lage et vedabonnement. Intervju meg først, ett spørsmål om gangen.', 0.7);
        let t = P.chat.think(tl, 1.3, 0.8);
        const QA = [
          ['Hvor ofte skal veden leveres?', 'Hver 14. dag.', 0, 'Hver 14. dag'],
          ['Hvor leverer dere?', 'Oslo. Fire bydeler først.', 1, 'Oslo, fire bydeler'],
          ['Hvordan betaler kunden?', 'Faktura etter levering.', 2, 'Faktura'],
          ['Og prisen per sekk?', `${price} kr. Salen bestemte.`, 4, `${price} kr`],
        ];
        QA.forEach(([q, a, k, v]) => {
          P.chat.reply(tl, q, t);
          P.chat.user(tl, a, t + 1.0);
          fill(tl, k, v, 'ok', t + 1.3);
          t += 2.2;
        });
        ctx.focus(tl, [P.chat.root, P.card.g, P.att.g], 0.2);
      }

      if (i === 2) {
        // the one you hadn't thought of
        P.chat.reply(tl, 'Hva skjer hvis kunden ikke er hjemme?', 0.3);
        const glow = D.el('rect', { x: CX + 12, y: P.card.rows[3].y - 2, width: CW - 24, height: 76, rx: 10, style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 3, opacity: 0, 'data-bg': '' }, P.card.g);
        tl.to(glow, { opacity: 1, duration: 0.3, yoyo: true, repeat: 3 }, 0.6);
        P.chat.user(tl, 'Godt spørsmål. Sett veden ved døra.', 1.8);
        fill(tl, 3, 'Ved døra', 'ok', 2.1);
        P.chat.reply(tl, 'Da har jeg alt. Jeg skriver det inn i spec-en.', 2.9);
        const st = D.stamp(P.card.g, CX + CW - 165, CY + 30, 'KLAR FOR SPEC', { size: 28, rotate: -4 }); // part of the card: stamped onto its header
        // it lands hard on the header: the card takes the hit, a burst goes off
        const hit = slam(tl, st, CX + CW - 165, CY + 30, 3.4, { shake: P.card.g, burst: ctx.deck?.instant ? null : { n: 28, coins: 0, spread: 300 } });
        if (!ctx.deck?.instant) gsap.set(P.card.g.lastElementChild.children[1], { opacity: 0 });
        tl.to(P.card.g, { y: 6, duration: 0.07, yoyo: true, repeat: 1, ease: 'power2.out' }, hit);
        ctx.focus(tl, [P.card.g, P.chat.root, st], 0.2);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
