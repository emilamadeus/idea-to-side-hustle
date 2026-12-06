import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { miniBars } from '../engine/projectbars.js';
import { glow, floor } from '../engine/juice.js';

/*
  The same trick in the game (Bak kulissene): give it a picture, not a list. The real
  references made in ChatGPT, and what was built from them in Unreal.
    0. The ChatGPT concept sheet and the detail grid, side by side.
    1. The detail grid leaves; the game screenshot from Unreal takes its place.

  Layout zones (svg units):
    tip     x 80–540, y 110–240
    bars    x 780–1160, y 112–232: the opening's fifteen projects, small; the game's bar lit at 80 % (name left, to x 768)
    photos  left x 100–720, right x 840–1500, y 270–683; labels y 718
*/
const MEDIA = './media/visual-ref/';
const PHOTO_Y = 270;

export default {
  id: 'game-ref',
  title: 'Fra konseptark til spill',
  steps: 2,
  notes: [
    'Slik har det fungert i praksis: konseptark og detaljer laget i ChatGPT.',
    'Og slik ble det i Unreal.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Spillet</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.6)">Fra konseptark<br>til <em>spill</em>.</h2>`;
    const svg = D.stage(el);
    glow(svg, { cx: 800, cy: 480 });
    const tip = ctx.$('.tip');
    let P = {};
    // preload so the photos never pop in half-decoded
    ['concept-chatgpt', 'details-chatgpt', 'game-unreal'].forEach((f) => { new Image().src = `${MEDIA}${f}.webp`; });

    // a real image in a UI frame, with a small label under it
    function photo(file, x, w, h, label) {
      const g = D.g(svg, { 'data-unit': '' });
      // a print on the table: a soft shadow under it, a slab for its thickness
      floor(g, x + w / 2, PHOTO_Y + h + 14, w * 0.44);
      D.el('rect', { x: x + 6, y: PHOTO_Y + 10, width: w, height: h, rx: 10, style: 'fill: #000; opacity: .45', 'data-bg': '' }, g);
      const id = `gr-clip-${file}`;
      const cp = D.el('clipPath', { id }, g);
      D.el('rect', { x, y: PHOTO_Y, width: w, height: h, rx: 10 }, cp);
      D.el('image', { href: `${MEDIA}${file}.webp`, x, y: PHOTO_Y, width: w, height: h, preserveAspectRatio: 'xMidYMid slice', 'clip-path': `url(#${id})`, 'data-bg': '' }, g);
      D.el('rect', { x, y: PHOTO_Y, width: w, height: h, rx: 10, style: 'fill: none; stroke: var(--deco)', 'stroke-width': 2.5, 'data-bg': '' }, g);
      // a glossy sheen across the top of the print
      const sid = `gr-sheen-${file}`;
      const sg = D.el('linearGradient', { id: sid, x1: 0, y1: 0, x2: 0.35, y2: 1 }, g);
      D.el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0.18 }, sg);
      D.el('stop', { offset: 0.45, 'stop-color': '#fff', 'stop-opacity': 0 }, sg);
      D.el('rect', { x, y: PHOTO_Y, width: w, height: h, rx: 10, style: `fill: url(#${sid}); pointer-events: none`, 'data-bg': '' }, g);
      D.text(g, x, PHOTO_Y + h + 34, label, 'pl', { style: 'font: 700 15px var(--font-mono); letter-spacing: .12em; fill: var(--muted)' });
      return g;
    }

    const reset = () => { svg.innerHTML = ''; delete svg.__k; P = {}; };

    const play = (i) => {
      const tl = gsap.timeline();
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.concept = photo('concept-chatgpt', 100, 620, 413, 'REFERANSE · CHATGPT');
        P.details = photo('details-chatgpt', 840, 620, 413, 'DETALJER · CHATGPT');
        // each print is laid down: it drops in a little large and tilted, and settles flat
        tl.fromTo(P.concept, { opacity: 0, y: 30, scale: 1.06, rotation: -2.5, transformOrigin: '50% 50%' }, { opacity: 1, y: 0, scale: 1, rotation: 0, duration: 0.8, ease: 'back.out(1.6)' }, 0.5);
        tl.fromTo(P.details, { opacity: 0, y: 30, scale: 1.06, rotation: 2.5, transformOrigin: '50% 50%' }, { opacity: 1, y: 0, scale: 1, rotation: 0, duration: 0.8, ease: 'back.out(1.6)' }, 0.9);
        // the opening's chart, small: the game is the bar that stopped at 80 %
        const bars = miniBars(svg, 780, 112, 380, { lit: 'Spillet', labelX: 768, note: '80 %' });
        tl.fromTo(bars, { opacity: 0, x: 20 }, { opacity: 1, x: 0, duration: 0.6, ease: 'power3.out' }, 1.4);
      }
      if (i === 1) {
        // one leaves before the next arrives: the detail grid out, the game in
        // the detail sheet is lifted off (a small wind-up first), then the game is laid down
        tl.to(P.details, { y: 8, duration: 0.15, ease: 'power2.out' }, 0);
        tl.to(P.details, { y: -40, opacity: 0, rotation: 3, transformOrigin: '50% 50%', duration: 0.4, ease: 'power3.in' }, 0.15);
        const arrow = D.g(svg, { 'data-bg': '' });
        D.p(arrow, `M740 ${PHOTO_Y + 206} H812 M796 ${PHOTO_Y + 192} L814 ${PHOTO_Y + 206} L796 ${PHOTO_Y + 220}`, '', { style: 'fill: none; stroke: var(--accent)', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        const game = photo('game-unreal', 840, 660, 413, 'I SPILLET · UNREAL');
        tl.fromTo(arrow, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.5, ease: 'back.out(3)' }, 0.55);
        tl.fromTo(game, { opacity: 0, y: 30, scale: 1.08, rotation: -2, transformOrigin: '50% 50%' }, { opacity: 1, y: 0, scale: 1, rotation: 0, duration: 0.85, ease: 'back.out(1.6)' }, 0.8);
        tl.call(() => D.milestone(0.8), null, 1.4);
      }
      return tl;
    };

    return D.stepper(ctx, { reset, play });
  },
};
