import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { chatPhone, attempt, FILL } from '../engine/props.js';
import { glow, defs, floor, slam, marble, lit, burst } from '../engine/juice.js';
// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));
const land = (tl, node, x, y, at, o = {}) => { const h = slam(tl, node, x, y, at, o); if (o.burst !== false) hush(node.parentNode.lastElementChild); return h; };


/*
  Tip: show the bug on a screenshot. The firewood order page on a narrow phone screen.
    0. Attempt 1: the bug described in words. "Fikset!" The wrong button moved.
    1. Attempt 2 (new session): a screenshot with a circle. The right button moves.
    2. Hard to explain at all: the screenshot goes to a fresh agent: "what is wrong here,
       as prompts?" It circles each problem and returns a numbered list to paste.

  Layout zones (svg units):
    tip        x 80–540, y 110–240
    chat       x 80–520, y 262–782
    attempt    x 560–1000, y 120–154
    phone      x 940–1300, y 190–720 (the order page on mobile)
*/

const WX = 940, WY = 190, WW = 360, WH = 530;
const BAR = { style: 'fill: none; stroke: #6f6358', 'stroke-width': 10, 'stroke-linecap': 'round' };

export default {
  id: 'show',
  title: 'Vis feilen',
  steps: 3,
  notes: [
    'Dersom en feil kan vises visuelt, ta et skjermbilde og marker området der feilen er, fremfor å sende en beskrivelse av hva som er galt. Et bilde kan si mer enn tusen ord.',
    'Hvis du har forsøkt å forklare feilen med ord og agenten ikke plukker opp hva du faktisk mener, start en ny session med et skjermbilde og en sirkel rundt feilen.',
    'Om du ikke selv klarer å forklare hva som er galt på skjermbildet: send bildet til en ny session og be den forklare hva som er galt, formulert som en liste med konsise prompts du kan velge fra og lime inn i sessionen der du vil fikse feilen.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Kvalitet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Vis feilen på<br>et <em>skjermbilde</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 1120, cy: 470 });
    const tip = ctx.$('.tip');
    let P = {};

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };
    // the phone in light: a slab under it for depth, a soft floor shadow, a glass sheen
    const body = (parent) => {
      const g = D.g(parent, { 'data-bg': '' });
      floor(g, WX + WW / 2, WY + WH + 30, WW * 0.56);
      D.el('rect', { x: WX + 4, y: WY + 14, width: WW - 8, height: WH, rx: 30, style: 'fill: #070403; stroke: rgba(255,190,120,.22)', 'stroke-width': 2 }, g);
      return g;
    };
    const glass = (parent) => {
      const k = defs(parent);
      const g = D.g(parent, { 'data-bg': '', 'pointer-events': 'none' });
      D.p(g, `M${WX + 10} ${WY + 40} Q${WX + 10} ${WY + 10} ${WX + 40} ${WY + 10} H${WX + WW * 0.62} L${WX + 10} ${WY + WH * 0.5} Z`, '', { style: `fill: ${k.sheen}; opacity: .55` });
      return g;
    };
    // the bug's ring: pink, with a soft glow, over Bestill and the price
    const bugRing = (parent) => {
      const g = D.g(parent, { 'data-bg': '', opacity: 0 });
      D.el('rect', { x: WX + 196, y: WY + 300, width: 138, height: 68, rx: 14, style: 'fill: rgba(255,111,156,.10); stroke: #ff6f9c; filter: drop-shadow(0 0 8px rgba(255,111,156,.8))', 'stroke-width': 3.5 }, g);
      return g;
    };
    const pulse = (tl, g, at, n) => {
      const o = `${WX + 265} ${WY + 334}`;
      for (let k = 0; k < n; k++) {
        tl.fromTo(g, { opacity: 0.2, scale: 1.18, svgOrigin: o }, { opacity: 1, scale: 1, svgOrigin: o, duration: 0.38, ease: 'back.out(3)', immediateRender: false }, at + k * 0.55);
        if (k < n - 1) tl.to(g, { opacity: 0.35, duration: 0.17 }, at + k * 0.55 + 0.38);
      }
    };
    // the firewood order page, drawn as it really looks on a phone (ved.atladeus.com)
    const T = (g, x, y, str, font, fill, extra = {}) => D.text(g, x, y, str, 'pg', { style: `font: ${font}; fill: ${fill}`, ...extra });
    const DISP = 'var(--font-display)', MONO = 'var(--font-mono)';
    const button = (g, x, y, w, label, filled) => {
      const b = D.g(g, { 'data-unit': '' });
      if (filled) D.el('rect', { x, y: y + 4, width: w, height: 42, rx: 21, style: 'fill: #8a3408' }, b);
      D.el('rect', { x, y, width: w, height: 42, rx: 21, style: filled ? `fill: ${lit(g, '#ff7a2f', { hi: 0.4, lo: 0.25 })}; stroke: #1a120c` : 'fill: #1d130d; stroke: #6f5848', 'stroke-width': 2 }, b);
      if (filled) D.el('rect', { x: x + 12, y: y + 5, width: w - 24, height: 11, rx: 5.5, style: 'fill: #fff; opacity: .28' }, b);
      T(b, x + w / 2, y + 27, label, `800 16px ${DISP}`, filled ? '#1a120c' : '#e9d6bf', { 'text-anchor': 'middle' });
      return b;
    };
    // the phone, its header (logo and the shop's open sign)
    function win(g) {
      const w = D.g(g, { 'data-picture': '' }); // a picture of the website: its own text may overlap (the bug)
      body(w);
      const bg = D.g(w, { 'data-bg': '' });
      D.el('rect', { x: WX, y: WY, width: WW, height: WH, rx: 30, style: 'fill: #150d08; stroke: #b98a5e', 'stroke-width': 3 }, bg);
      D.el('rect', { x: WX + 3, y: WY + 3, width: WW - 6, height: WH - 6, rx: 27, style: 'fill: none; stroke: rgba(255,230,200,.16)', 'stroke-width': 2 }, bg);
      D.el('rect', { x: WX + WW / 2 - 36, y: WY + 14, width: 72, height: 14, rx: 7, style: 'fill: #070403' }, bg);
      T(bg, WX + 26, WY + 58, 'Ved', `800 24px ${DISP}`, '#fff3e3', { 'letter-spacing': '-.03em' });
      D.el('circle', { cx: WX + 76, cy: WY + 54, r: 4, style: 'fill: #ff7a2f' }, bg);
      D.el('rect', { x: WX + 236, y: WY + 38, width: 100, height: 28, rx: 14, style: 'fill: #1d130d; stroke: #3d2d22', 'stroke-width': 2 }, bg);
      D.el('circle', { cx: WX + 254, cy: WY + 52, r: 4, style: 'fill: #8fe3a2' }, bg);
      T(bg, WX + 266, WY + 57, 'Åpen nå', `600 13px ${DISP}`, '#e9d6bf');
      return { w, bg };
    }
    // the order form, scrolled to the sacks and the price. The bug: Bestill sits on top of the price.
    function settings(g) {
      const { w, bg } = win(g);
      const L = WX + 36, R = WX + WW - 36;
      D.el('rect', { x: WX + 16, y: WY + 84, width: WW - 32, height: 424, rx: 22, style: 'fill: #22170f; stroke: #3d2d22', 'stroke-width': 2 }, bg);
      T(bg, L, WY + 128, 'Bestill ved', `800 26px ${DISP}`, '#fff3e3', { 'letter-spacing': '-.02em' });
      T(bg, L, WY + 152, 'Første levering i morgen.', `500 13px ${DISP}`, '#a08a74');
      D.el('circle', { cx: L + 9, cy: WY + 186, r: 9, style: 'fill: #e9d6bf' }, bg);
      T(bg, L + 9, WY + 190, '3', `800 11px ${DISP}`, '#1a120c', { 'text-anchor': 'middle' });
      T(bg, L + 26, WY + 191, 'Hvor mye per levering?', `700 14px ${DISP}`, '#fff3e3');
      const tw = (R - L - 3 * 8) / 4;
      [1, 2, 3, 4].forEach((n, k) => {
        const x = L + k * (tw + 8), y = WY + 206, on = k === 0;
        D.el('rect', { x, y, width: tw, height: 66, rx: 12, style: `fill: #1d130d; stroke: ${on ? '#ff7a2f' : '#3d2d22'}`, 'stroke-width': on ? 2.5 : 2 }, bg);
        for (let j = 0; j < n; j++) D.el('circle', { cx: x + tw / 2 + (j - (n - 1) / 2) * 9, cy: y + 15, r: 3.5, style: 'fill: #b9824e' }, bg);
        T(bg, x + tw / 2, y + 40, String(n), `800 16px ${DISP}`, '#fff3e3', { 'text-anchor': 'middle' });
        T(bg, x + tw / 2, y + 56, n === 1 ? 'sekk' : 'sekker', `500 10px ${DISP}`, '#a08a74', { 'text-anchor': 'middle' });
      });
      D.p(bg, `M${L} ${WY + 292} H${R}`, '', { style: 'fill: none; stroke: #3d2d22; stroke-dasharray: 5 5', 'stroke-width': 2 });
      T(bg, L, WY + 326, '1 sekk · 40 liter', `500 13px ${DISP}`, '#a08a74');
      T(bg, R, WY + 330, '129 kr', `800 26px ${DISP}`, '#fff3e3', { 'text-anchor': 'end' });
      T(bg, R, WY + 350, '/ levering', `500 11px ${DISP}`, '#a08a74', { 'text-anchor': 'end' });
      const text = T(bg, WX + WW / 2, WY + 432, 'Ingen betaling i dag.', `500 12px ${DISP}`, '#a08a74', { 'text-anchor': 'middle' });
      const del = button(w, L, WY + 452, 130, 'Se priser', false);
      const save = button(w, WX + 206, WY + 318, 118, 'Bestill', true);
      save.setAttribute('data-overlap-ok', '');
      glass(w);
      return { w, text, del, save };
    }
    // tiny screenshot for the attachment chip
    const shot = (circle) => (g, x, y, w, h) => {
      D.el('rect', { x, y, width: w, height: h, rx: 6, style: 'fill: #241a13; stroke: #6f6358', 'stroke-width': 1.5 }, g);
      D.p(g, `M${x + 8} ${y + 14} H${x + 60} M${x + 8} ${y + 46} H${x + 80}`, '', { style: 'fill: none; stroke: #6f6358', 'stroke-width': 4 });
      D.el('rect', { x: x + 60, y: y + 40, width: 30, height: 12, rx: 3, style: 'fill: #ff5a1f' }, g);
      if (circle) D.el('ellipse', { cx: x + 75, cy: y + 46, rx: 22, ry: 14, style: 'fill: none; stroke: #ff6f9c', 'stroke-width': 2.5 }, g);
    };
    const ring = (g, cx, cy, rx, ry, n) => {
      const r = D.g(g, { 'data-unit': '' });
      D.p(r, D.roughEllipse(cx, cy, rx, ry), 'pencil');
      if (n) {
        D.el('circle', { cx: cx + rx - 4, cy: cy - ry + 2, r: 15, style: 'fill: #ff6f9c' }, r);
        D.text(r, cx + rx - 4, cy - ry + 9, String(n), 'rn', { 'text-anchor': 'middle', style: 'font: 800 18px var(--font-display); fill: #1a120c' });
      }
      return r;
    };

    const play = (i, instant) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.att = attempt(svg, 560, 120);
        P.att.show(tl, 'FORSØK 1 · MED ORD', 0.3);
        P.chat = chatPhone(svg, 80, 262, 440, 520, { app: 'Claude', size: 18 });
        tl.fromTo(P.chat.root, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5 }, 0.3);
        P.ui = settings(svg);
        tl.fromTo(P.ui.w, { opacity: 0, y: 46, scale: 0.94, svgOrigin: `${WX + WW / 2} ${WY + WH}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${WX + WW / 2} ${WY + WH}`, duration: 0.8, ease: 'back.out(1.5)' }, 0.4);
        // the bug: a pink ring that breathes over the price
        P.bug = bugRing(svg);
        pulse(tl, P.bug, 1.0, 3);
        P.chat.user(tl, 'Knappen nede til høyre overlapper teksten på mobil.', 2.2);
        const t = P.chat.think(tl, 2.9, 1.3);
        // the wrong button moves, confidently: a wind-up, a swing too far, a settle
        tl.to(P.ui.del, { x: -10, duration: 0.18, ease: 'power2.out' }, t);
        tl.to(P.ui.del, { x: 158, duration: 0.55, ease: 'back.out(2.2)' }, t + 0.18);
        P.chat.reply(tl, 'Fikset! ✅ Knappen er flyttet, og alt ser perfekt ut på mobil 🚀', t + 0.6);
        // and the bug is still there: the ring snaps back, the phone shakes its head
        pulse(tl, P.bug, t + 1.2, 2);
        tl.to(P.ui.w, { x: 7, duration: 0.06, repeat: 5, yoyo: true, ease: 'sine.inOut' }, t + 1.25);
        tl.set(P.ui.w, { x: 0 }, t + 1.62);
        tl.set(P.bug, { opacity: 1 }, t + 2.4);
      }

      if (i === 1) {
        // attempt 2: a new session, a screenshot with a circle
        P.att.show(tl, 'FORSØK 2 · NY SESSION, SKJERMBILDE', 0);
        tl.to([P.ui.w, P.bug], { opacity: 0, duration: 0.3 }, 0);
        P.chat.clear(tl, 0.1);
        P.ui2 = settings(svg);
        tl.fromTo(P.ui2.w, { opacity: 0, y: 30, scale: 0.96, svgOrigin: `${WX + WW / 2} ${WY + WH}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${WX + WW / 2} ${WY + WH}`, duration: 0.7, ease: 'back.out(1.6)' }, 0.4);
        P.chat.user(tl, 'Denne.', 0.8, { attach: shot(true) });
        const t = P.chat.think(tl, 1.6, 1.3);
        P.chat.reply(tl, 'Bestill ligger over prisen på mobil. Flyttet den under.', t);
        // the right button: picked up, carried down past its spot, settles under the price
        const so = `${WX + 265} ${WY + 339}`;
        tl.to(P.ui2.save, { scale: 1.1, svgOrigin: so, duration: 0.2, ease: 'power2.out' }, t + 0.2);
        tl.to(P.ui2.save, { y: 52, duration: 0.55, ease: 'back.out(2)' }, t + 0.4);
        tl.to(P.ui2.save, { scale: 1, svgOrigin: so, duration: 0.35, ease: 'back.out(3)' }, t + 0.85);
        const ok = D.g(svg, { 'data-bg': '' });
        const ox = WX + WW - 52, oy = WY + 122;
        marble(ok, ox, oy, 22, '#1f9d63');
        D.p(ok, `M${ox - 10} ${oy} l7 8 l14 -16`, '', { style: 'fill: none; stroke: #fff3e3', 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        land(tl, ok, ox, oy, t + 0.9, { from: 2.6, burst: { n: 16, spread: 170, coins: 0, ring: '#8fe3a2', colors: ['#8fe3a2', '#fff3e3', '#ffd23f', '#b8f0c4'] }, milestone: 0.6 });
        P.ok = ok;
        ctx.focus(tl, [P.ui2.w, ok, P.chat.root, P.att.g], 0.4);
      }

      if (i === 2) {
        // when it is hard to explain: a fresh agent turns the screenshot into prompts
        P.att.show(tl, 'VANSKELIG Å FORKLARE · NY SESSION', 0);
        tl.to([P.ui2.w, P.ok], { opacity: 0, duration: 0.3 }, 0);
        P.chat.clear(tl, 0.1);
        // the landing page, three quiet problems: the headline runs off the screen, the second
        // icon sits lower than its text, the paragraph is dark on dark
        const { w, bg } = win(svg);
        T(bg, WX + 26, WY + 98, 'VEDLEVERING · HELE NORGE', `700 11px ${MONO}`, '#ff7a2f', { 'letter-spacing': '.16em' });
        const cut = D.el('clipPath', { id: 'show-cut' }, bg);
        D.el('rect', { x: WX, y: WY, width: WW, height: WH, rx: 30 }, cut);
        const head = D.g(bg, { 'clip-path': 'url(#show-cut)' });
        T(head, WX + 22, WY + 156, 'Ved på døra,', `800 58px ${DISP}`, '#fff3e3', { 'letter-spacing': '-.04em' });
        T(head, WX + 22, WY + 212, 'hele vinteren.', `800 58px ${DISP}`, '#ffb25e', { 'letter-spacing': '-.04em' });
        [['Tørr bjørk', 'Klar til fyring'], ['Stablet', 'Ved døra di'], ['Ingen binding', 'Pause når du vil']].forEach(([a, b], k) => {
          const y = WY + 246 + k * 58, iy = y + (k === 1 ? 12 : 0);
          D.el('circle', { cx: WX + 44, cy: iy, r: 15, ...FILL('#c9935a', 2) }, bg);
          D.el('circle', { cx: WX + 44, cy: iy, r: 8, style: 'fill: none; stroke: #8a5a30', 'stroke-width': 2 }, bg);
          T(bg, WX + 84, y - 2, a, `800 16px ${DISP}`, '#fff3e3');
          T(bg, WX + 84, y + 17, b, `500 13px ${DISP}`, '#a08a74');
        });
        ['Tørr bjørkeved i sekker på 40 liter.', 'Første levering i morgen, deretter', 'hver 14. dag. Ingen betaling i dag.'].forEach((l, k) =>
          T(bg, WX + 26, WY + 432 + k * 22, l, `500 14px ${DISP}`, '#3a2b20'));
        glass(w);
        tl.fromTo(w, { opacity: 0, y: 30, scale: 0.96, svgOrigin: `${WX + WW / 2} ${WY + WH}` }, { opacity: 1, y: 0, scale: 1, svgOrigin: `${WX + WW / 2} ${WY + WH}`, duration: 0.7, ease: 'back.out(1.6)' }, 0.4);
        P.chat.user(tl, 'Hva er galt her? Skriv hvert problem som en prompt.', 0.8, { attach: shot(false) });
        const t = P.chat.think(tl, 1.7, 1.4);
        P.chat.reply(tl, '', t, { list: ['1. Ikonet ved «Stablet» står for lavt.', '2. «hele vinteren.» kuttes på mobil.', '3. Brødteksten er mørk på mørk.'] });
        const rings = [
          ring(svg, WX + 42, WY + 312, 26, 26, 1),
          ring(svg, WX + 182, WY + 172, 164, 60, 2),
          ring(svg, WX + 180, WY + 448, 162, 50, 3),
        ];
        rings.forEach((r, k) => {
          const at = t + 0.3 + k * 0.4;
          tl.set(r, { opacity: 1 }, at);
          tl.add(D.drawOn(r.querySelector('path'), { duration: 0.45, ease: 'power2.out' }), at);
          const badge = [...r.children].slice(1);
          if (badge.length) tl.fromTo(badge, { opacity: 0, scale: 0, svgOrigin: `${badge[0].getAttribute('cx')} ${badge[0].getAttribute('cy')}` }, { opacity: 1, scale: 1, svgOrigin: `${badge[0].getAttribute('cx')} ${badge[0].getAttribute('cy')}`, duration: 0.5, ease: 'back.out(3.5)' }, at + 0.35);
        });
        ctx.focus(tl, [w, ...rings, P.chat.root, P.att.g], 0.4);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
