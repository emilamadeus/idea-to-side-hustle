import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, attempt } from '../engine/props.js';
import { glow, lit, burst, slam } from '../engine/juice.js';

/*
  Tip: rewind, don't correct. The firewood shop's checkout. Beside the phone, the context: one block
  per message, the pile the agent reads before every answer. On the right, the checkout page.
    0. "Legg til betaling i kassen." It builds its own card form (a pink block in the context).
    1. You correct it in the chat: "Nei, kundene våre bruker Vipps." It adds a Vipps button and
       keeps the card form "som reserve": the wrong attempt is still in the context, and a dashed
       line runs from its block to the form that stayed.
    2. Attempt 2, Esc Esc: two keys land under the context, the first prompt is picked, and the
       context pops off newest first. The chat folds back the same way, and the page goes back
       to empty: conversation and code both rewound. Same session.
    3. A better prompt from a clean start: Vipps only, two blocks in the context.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    chat phone x 80–520, y 262–782
    attempt    x 560–900, y 106–140
    context    x 570–830, y 160–770: label y 196, blocks from y 214 (224 × 58, 10 apart, ≤ 4: to y 486)
    esc keys   x 596–808, y 640–700
    checkout   x 870–1480, y 160–770 (title block x ≥ 1160 only below y 790): bar y 160–206,
               heading y 262, Vipps y 300–368, card form y 392–650 (step 0 it sits 90 higher)
*/

const KX = 588, KW = 224, KY = 214, KH = 58, KG = 10;
const WX = 870, WY = 160, WW = 610, WH = 610;
const FX = 910, FW = 530;
const INK = '#1a120c', PINK = '#ff6f9c', OK = '#8fe3a2', VIPPS = '#ff5b24';

export default {
  id: 'rewind',
  title: 'Spol tilbake',
  steps: 4,
  notes: [
    'Hvis agenten har begynt å gå i feil retning over lengre tid, spol tilbake i stedet for å rette opp. Iblant har man ikke lyst til å starte en ny session.',
    'Hvis man retter i sessionen, blir feil kontekst liggende i konteksten og kan bli bygd videre på.',
    'Esc to ganger, velg meldingen. Samtalen og koden går tilbake til før den.',
    'Bedre prompt, samme session. Kommandoer og deploy spoles ikke tilbake. Derfor commit, neste ark.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Esc Esc</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Spol tilbake,<br>ikke <em>rett opp</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1020, cy: 460 });
    const tip = ctx.$('.tip');
    let P = {};

    // one message in the context: user messages on paper, answers in brown
    function block(k, title, sub, kind) {
      const y = KY + k * (KH + KG);
      const g = D.g(svg, { 'data-unit': '' });
      const fill = kind === 'user' ? lit(svg, '#fff3e3', { hi: 0.3 }) : lit(svg, '#3a2a1e', { hi: 0.12, lo: 0.3 });
      const edge = kind === 'bad' ? PINK : kind === 'good' ? OK : INK;
      g.box = D.el('rect', { x: KX, y, width: KW, height: KH, rx: 10, style: `fill: ${fill}; stroke: ${edge}`, 'stroke-width': kind === 'bad' || kind === 'good' ? 3 : 2 }, g);
      const col = kind === 'user' ? INK : 'var(--fg)';
      D.text(g, KX + 14, sub ? y + 26 : y + 36, title, 'kt', { style: `font: 700 17px var(--font-display); fill: ${col}` });
      if (sub) D.text(g, KX + 14, y + 47, sub, 'ks', { style: `font: 700 13px var(--font-mono); fill: ${kind === 'bad' ? PINK : kind === 'good' ? OK : 'var(--muted)'}` });
      g.y = y;
      return g;
    }
    const pop = (tl, g, at) => tl.fromTo(g, { opacity: 0, scale: 0.6, svgOrigin: `${KX + KW / 2} ${g.y + KH / 2}` }, { opacity: 1, scale: 1, svgOrigin: `${KX + KW / 2} ${g.y + KH / 2}`, duration: 0.45, ease: 'back.out(2)' }, at);

    function keycap(x) {
      const g = D.g(svg, { 'data-unit': '', opacity: 0 });
      D.el('rect', { x: x + 4, y: 646, width: 100, height: 60, rx: 12, style: 'fill: #000; opacity: .5; filter: blur(5px)', 'data-bg': '' }, g);
      D.el('rect', { x, y: 640, width: 100, height: 60, rx: 12, style: `fill: ${lit(svg, '#fff3e3', { hi: 0.35 })}; stroke: ${INK}`, 'stroke-width': 2.5 }, g);
      D.text(g, x + 50, 680, 'esc', 'esc', { 'text-anchor': 'middle', style: `font: 800 26px var(--font-mono); fill: ${INK}` });
      return g;
    }

    function vippsBtn(y, h, label, size) {
      const g = D.g(svg, { 'data-unit': '' });
      D.el('rect', { x: FX, y, width: FW, height: h, rx: h / 2, style: `fill: ${lit(svg, VIPPS, { hi: 0.4 })}; stroke: ${INK}`, 'stroke-width': 2.5 }, g);
      D.text(g, FX + FW / 2, y + h / 2 + size * 0.36, label, 'vb', { 'text-anchor': 'middle', style: `font: 800 ${size}px var(--font-display); fill: #fff` });
      return g;
    }

    // the card form, built at its final place (y 392–650)
    function cardForm() {
      const g = D.g(svg);
      const field = (x, y, w, label) => {
        const f = D.g(g, { 'data-unit': '' });
        D.text(f, x, y, label, 'fl', { style: 'font: 700 14px var(--font-mono); letter-spacing: .1em; fill: var(--muted)' });
        D.el('rect', { x, y: y + 10, width: w, height: 46, rx: 8, style: 'fill: #120c08; stroke: #6b5a48', 'stroke-width': 2 }, f);
        return f;
      };
      const rows = [field(FX, 404, FW, 'KORTNUMMER'), field(FX, 496, 250, 'UTLØP'), field(FX + 280, 496, 250, 'CVC')];
      const pay = D.g(g, { 'data-unit': '' });
      D.el('rect', { x: FX, y: 588, width: FW, height: 60, rx: 12, style: `fill: ${lit(svg, '#fff3e3', { hi: 0.3 })}; stroke: ${INK}`, 'stroke-width': 2.5 }, pay);
      D.text(pay, FX + FW / 2, 626, 'Betal med kort', 'pb', { 'text-anchor': 'middle', style: `font: 800 22px var(--font-display); fill: ${INK}` });
      rows.push(pay);
      g.rows = rows;
      return g;
    }

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        // the context panel
        const ctxp = D.g(svg, { 'data-bg': '' });
        D.el('rect', { x: 570, y: WY, width: 260, height: WH, rx: 14, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, ctxp);
        D.text(ctxp, 588, 196, 'KONTEKST', 'kl', { style: 'font: 700 15px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
        // the checkout page
        const win = D.g(svg, { 'data-bg': '' });
        D.el('rect', { x: WX + 6, y: WY + 12, width: WW, height: WH, rx: 14, style: 'fill: #000; opacity: .5; filter: blur(10px)' }, win);
        D.el('rect', { x: WX, y: WY, width: WW, height: WH, rx: 14, style: 'fill: #1d1510; stroke: var(--deco)', 'stroke-width': 2 }, win);
        D.p(win, `M${WX} ${WY + 46} H${WX + WW}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2 });
        [0, 1, 2].forEach((k) => D.el('circle', { cx: WX + 24 + k * 20, cy: WY + 23, r: 6, style: 'fill: #4a3c30' }, win));
        D.text(win, WX + 96, WY + 29, 'ved.atladeus.com/kasse', 'url', { style: 'font: 600 15px var(--font-mono); fill: var(--muted)' });
        D.text(win, FX, 262, 'Betaling', 'h', { style: 'font: 800 32px var(--font-display); fill: var(--fg)' });
        tl.fromTo([ctxp, win], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.1 }, 0.3);

        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.6);
        P.att = attempt(svg, 560, 106);
        P.att.show(tl, 'FORSØK 1', 0.6);
        P.u1 = P.chat.user(tl, 'Legg til betaling i kassen.', 1.1);
        P.k = [block(0, 'Legg til betaling.', null, 'user')];
        pop(tl, P.k[0], 1.1);
        const T = P.chat.think(tl, 1.7, 1.3);
        P.chat.reply(tl, 'Lager et eget kortskjema.', T);
        P.k.push(block(1, 'Kortskjema', 'checkout.ts +180', 'bad'));
        pop(tl, P.k[1], T);
        // the form builds, one row at a time, 90 higher than where it ends up
        P.form = cardForm();
        gsap.set(P.form, { y: -90 });
        tl.fromTo(P.form.rows, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.15 }, T + 0.3);
      }

      if (i === 1) {
        P.chat.user(tl, 'Nei, kundene våre bruker Vipps.', 0.1);
        P.k.push(block(2, 'Nei, bruk Vipps.', null, 'user'));
        pop(tl, P.k[2], 0.1);
        // it reads the whole pile again, the card form too
        const T = P.chat.think(tl, 0.7, 1.4);
        tl.to(P.k[1].box, { attr: { 'stroke-width': 5 }, duration: 0.2, repeat: 3, yoyo: true }, 0.8);
        P.chat.reply(tl, 'Lagt til Vipps. Beholder kortskjemaet som reserve.', T);
        P.k.push(block(3, 'Vipps + kortskjema', 'checkout.ts +60', 'bad'));
        pop(tl, P.k[3], T);
        // the form steps down, Vipps drops into the slot above it
        tl.to(P.form, { y: 0, duration: 0.5, ease: 'power2.inOut' }, T + 0.2);
        P.vipps = vippsBtn(300, 68, 'Betal med Vipps', 24);
        tl.fromTo(P.vipps, { opacity: 0, scale: 0.8, svgOrigin: `${FX + FW / 2} 334` }, { opacity: 1, scale: 1, svgOrigin: `${FX + FW / 2} 334`, duration: 0.5, ease: 'back.out(2)' }, T + 0.7);
        // the wrong attempt is still in there: a line from its block to the form that stayed
        P.link = D.p(svg, `M${KX + KW} ${P.k[1].y + KH / 2} C 860 ${P.k[1].y + KH / 2}, 860 500, ${FX - 8} 500`, '', { style: `fill: none; stroke: ${PINK}`, 'stroke-width': 3, 'stroke-dasharray': '10 8', 'data-overlap-ok': '' });
        tl.add(D.drawOn(P.link, { duration: 0.7 }), T + 1.4);
        P.ring = D.el('rect', { x: FX - 12, y: 386, width: FW + 24, height: 274, rx: 14, style: `fill: none; stroke: ${PINK}`, 'stroke-width': 3, 'stroke-dasharray': '10 8', opacity: 0, 'data-bg': '' }, svg);
        tl.to(P.ring, { opacity: 1, duration: 0.4 }, T + 2.0);
        ctx.focus(tl, [P.k[1], P.k[3], P.link, P.ring, P.form, P.vipps, P.chat.root], T);
      }

      if (i === 2) {
        P.att.show(tl, 'FORSØK 2 · SPOLT TILBAKE', 0);
        tl.to([P.link, P.ring], { opacity: 0, duration: 0.3 }, 0);
        // Esc, Esc
        P.keys = [keycap(596), keycap(708)];
        const h1 = slam(tl, P.keys[0], 646, 670, 0.3, { burst: null, milestone: 0 });
        const h2 = slam(tl, P.keys[1], 758, 670, h1 + 0.15, { burst: null, milestone: 0 });
        // pick the first prompt: everything from there on goes, newest first
        const sel = D.el('rect', { x: KX - 6, y: KY - 6, width: KW + 12, height: KH + 12, rx: 13, style: 'fill: none; stroke: var(--accent-2); filter: drop-shadow(0 0 8px rgba(255,210,63,.6))', 'stroke-width': 3.5, opacity: 0, 'data-overlap-ok': '' }, svg);
        tl.to(sel, { opacity: 1, duration: 0.2, repeat: 1, yoyo: true, repeatDelay: 0.5 }, h2 + 0.3);
        const go = h2 + 1.2;
        [...P.k].reverse().forEach((b, k) => tl.to(b, { opacity: 0, scale: 0.6, svgOrigin: `${KX + KW / 2} ${b.y + KH / 2}`, duration: 0.3, ease: 'power2.in' }, go + k * 0.15));
        P.chat.rewind(tl, go, P.u1, { gap: 0.15 });
        // the code goes back too: the page is empty again
        tl.to([P.vipps, ...[...P.form.rows].reverse()], { opacity: 0, y: 10, duration: 0.3, stagger: 0.1 }, go);
        tl.to(P.keys, { opacity: 0, duration: 0.3 }, go + 1.0);
        ctx.focus(tl, [...P.keys, sel, ...P.k, P.chat.root, P.att.g, P.form, P.vipps], 0.3);
      }

      if (i === 3) {
        P.chat.user(tl, 'Legg til betaling med Vipps. Bruk Vipps sin ferdige betalingsside.', 0.2);
        const b1 = block(0, 'Betaling med Vipps.', null, 'user');
        pop(tl, b1, 0.2);
        const T = P.chat.think(tl, 0.9, 1.3);
        P.chat.reply(tl, 'Vipps-knappen sender kunden rett til Vipps.', T);
        const b2 = block(1, 'Vipps-siden', 'checkout.ts +40', 'good');
        pop(tl, b2, T);
        const v = vippsBtn(300, 96, 'Betal med Vipps', 30);
        tl.fromTo(v, { opacity: 0, scale: 0.8, svgOrigin: `${FX + FW / 2} 348` }, { opacity: 1, scale: 1, svgOrigin: `${FX + FW / 2} 348`, duration: 0.6, ease: 'back.out(2)' }, T + 0.4);
        if (!instant && !ctx.deck?.instant) {
          const b = burst(tl, svg, FX + FW / 2, 348, T + 0.8, { n: 16, coins: 0, spread: 200, colors: [OK, '#fff3e3', VIPPS], ring: OK });
          gsap.set(b.children[1], { opacity: 0 });
          tl.call(() => D.milestone(1), null, T + 0.8);
        }
        ctx.focus(tl, [b1, b2, v, P.chat.root, P.att.g], T);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
