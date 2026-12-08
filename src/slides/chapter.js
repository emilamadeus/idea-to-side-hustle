import gsap from 'gsap';
import * as D from '../engine/draw.js';
import { relaySend } from '../engine/relay.js';
import { vedTruck, paint } from '../engine/props.js';
import { glow, marble, burst } from '../engine/juice.js';

/*
  Stage divider: the journey from idea to launch as a road with five stations, each with a small
  drawing of its stage. The road draws up to the current station, which lights up; earlier
  stations are filled, later ones wait in outline. The firewood truck drives from the last
  station to just before this one, carrying a bigger load at every stage.
  One slide per stage, made by chapter(k).

  Layout zones (svg units):
    stage name   centred, y 250–480 (DOM)
    icons        above each station, centred y 500 (about 60 tall)
    journey line x 240–1360, y 560; station labels y 622
    truck        on the road between the previous station and this one (never over a station)
*/

export const STAGES = ['Idé', 'Plan', 'Bygg', 'Kvalitet', 'Lansering'];
const INK = '#1a120c';
// a small working drawing per stage: a bulb, a drawing sheet, stacked blocks, a magnifier, a flag.
// on: filled, in ink; off: outline only
function icon(g, j, x, y, on) {
  const k = paint(g);
  const fill = (c, w = 2.5) => (on ? { style: `fill: ${k.lit(c)}; stroke: ${INK}`, 'stroke-width': w, 'stroke-linejoin': 'round' } : { style: 'fill: none; stroke: #6b5a48', 'stroke-width': w });
  const ln = { style: `fill: none; stroke: ${on ? INK : '#6b5a48'}; stroke-linecap: round; stroke-linejoin: round`, 'stroke-width': 2.5 };
  if (j === 0) { D.el('circle', { cx: x, cy: y - 6, r: 13, ...fill('#ffd23f') }, g); D.el('rect', { x: x - 7, y: y + 7, width: 14, height: 10, rx: 2, ...fill('#9b8f83') }, g); D.p(g, `M${x - 4} ${y - 6} l4 6 l4 -6`, '', ln); }
  if (j === 1) { D.p(g, `M${x - 14} ${y - 20} H${x + 8} L${x + 15} ${y - 13} V${y + 18} H${x - 14} Z`, '', fill('#fff3e3')); [-8, -1, 6, 12].forEach((d) => D.p(g, `M${x - 8} ${y + d} H${x + 8}`, '', ln)); }
  if (j === 2) { [[-14, 4, '#c4562a'], [0, 4, '#2f5b5a'], [-7, -12, '#55603a']].forEach(([dx, dy, c]) => D.el('rect', { x: x + dx, y: y + dy, width: 14, height: 14, rx: 2, ...fill(c) }, g)); }
  if (j === 3) { D.el('circle', { cx: x - 3, cy: y - 3, r: 11, ...fill('#7fd0ff') }, g); D.p(g, `M${x + 5} ${y + 5} L${x + 15} ${y + 15}`, '', { ...ln, 'stroke-width': 5 }); }
  if (j === 4) { D.p(g, `M${x - 10} ${y + 18} V${y - 20}`, '', { ...ln, 'stroke-width': 3 }); D.p(g, `M${x - 10} ${y - 20} H${x + 14} L${x + 8} ${y - 12} L${x + 14} ${y - 4} H${x - 10} Z`, '', fill('#ff5a1f')); }
}
const X0 = 240, X1 = 1360, Y = 560;
// the big name: cream, with a warm stacked drop for depth and a glow (split letters keep it)
const NAME_DEPTH = 'text-shadow: 0 .03em 0 #8a3c06, 0 .06em 0 #3a1a08, 0 .1em .2em rgba(0,0,0,.5), 0 0 .5em rgba(255,140,50,.28)';
const sx = (k) => X0 + (k * (X1 - X0)) / (STAGES.length - 1);

// the speaker's own note per stage, where there is one
const CH_NOTES = {
  0: 'Det første vi må ha, er en idé.',
};

export function chapter(k) {
  return {
    id: `kap-${k + 1}`,
    title: `${k + 1} · ${STAGES[k]}`,
    steps: 1,
    stage: k,
    notes: [CH_NOTES[k] || `Reisen ${k + 1} av ${STAGES.length}: ${STAGES[k]}.`],

    create(ctx) {
      const { el, stage, shapes, fx } = ctx;
      el.innerHTML = `
        <div class="ch-num label" style="position:absolute;left:0;right:0;top:calc(var(--u)*15);text-align:center;font-size:calc(var(--u)*1.4)">REISEN · ${k + 1} AV ${STAGES.length}</div>
        <h1 class="ch-name" style="position:absolute;left:0;right:0;top:calc(var(--u)*19);text-align:center;margin:0;
          font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-tracking);
          font-size:calc(var(--u)*11);line-height:1;color:var(--fg);${NAME_DEPTH}">${STAGES[k]}</h1>`;
      const svg = D.stage(el);
      const name = ctx.$('.ch-name');

      const play = (i, instant) => {
        // the phones' lobby shows where we are in the talk
        // (a divider landed on from the zoom-out is drawn finished, but still says where we are)
        if ((!instant || ctx.deck?.settle) && !ctx.deck?.instant) relaySend({ type: 'where', label: `${k + 1} · ${STAGES[k]}` });
        const tl = gsap.timeline();
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        glow(svg, { cx: 800, cy: 470 });
        tl.add(fx.rise(name, { stagger: 0.03 }), 0);
        // the whole route: a sunken road with a faint lit edge
        D.p(svg, `M${X0} ${Y + 3} H${X1}`, '', { style: 'fill: none; stroke: #0b0705', 'stroke-width': 10, 'stroke-linecap': 'round', 'data-bg': '' });
        D.p(svg, `M${X0} ${Y} H${X1}`, '', { style: 'fill: none; stroke: var(--deco)', 'stroke-width': 4, 'stroke-linecap': 'round', 'data-bg': '' });
        // the part already travelled, drawn up to this stage: glowing orange with a bright core
        const done = D.p(svg, `M${X0} ${Y} H${sx(k)}`, '', { style: 'fill: none; stroke: var(--accent); filter: drop-shadow(0 0 6px rgba(255,90,31,.7))', 'stroke-width': 6, 'stroke-linecap': 'round', 'data-bg': '' });
        const hl = D.p(svg, `M${X0} ${Y - 1.5} H${sx(k)}`, '', { style: 'fill: none; stroke: #ffd9a8; opacity: .55', 'stroke-width': 2, 'stroke-linecap': 'round', 'data-bg': '' });
        if (k > 0) { tl.add(D.drawOn(done, { duration: 0.4 + k * 0.25 }), 0.2); tl.add(D.drawOn(hl, { duration: 0.4 + k * 0.25 }), 0.2); }
        // the truck arrives at this stage: the station lights up with a burst
        const drive = 1.1 + k * 0.1, arrive = 0.35 + drive;
        STAGES.forEach((s, j) => {
          // the stage's drawing above its station: full colour behind us, outline ahead
          const hop = D.g(svg, { 'data-bg': '' });
          const ic = D.g(hop, { 'data-bg': '', opacity: j <= k ? 1 : 0.35 });
          icon(ic, j, sx(j), Y - 60, j <= k);
          ic.setAttribute('transform', `translate(${sx(j)} ${Y - 60}) scale(1.45) translate(${-sx(j)} ${-(Y - 60)})`);
          const icAt = j < k ? 0.25 + j * 0.25 : j === k ? arrive - 0.05 : 0.5 + k * 0.25;
          tl.fromTo(ic, { opacity: 0 }, { opacity: j <= k ? 1 : 0.35, duration: 0.35 }, icAt);
          const g = D.g(svg, { 'data-unit': '' });
          const past = j < k, cur = j === k;
          let bead = null;
          if (cur || past) {
            // a glossy orange bead; the current one bigger, with a halo that goes out from it
            if (cur) {
              const halo = D.el('circle', { cx: sx(j), cy: Y, r: 20, style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 3, opacity: 0, 'data-bg': '' }, g);
              tl.fromTo(halo, { opacity: 0.9, attr: { r: 20 } }, { opacity: 0, attr: { r: 44 }, duration: 1.4, ease: 'power2.out', immediateRender: false }, arrive + 0.1);
            }
            bead = marble(g, sx(j), Y, cur ? 20 : 13, cur ? '#ff5a1f' : '#e0521c');
          } else {
            D.el('circle', { cx: sx(j), cy: Y, r: 13, style: 'fill: #0d0805; stroke: var(--deco)', 'stroke-width': 4 }, g);
          }
          D.text(g, sx(j), Y + 62, s, 'st', { 'text-anchor': 'middle', style: `font: ${cur ? 800 : 600} ${cur ? 28 : 22}px var(--font-display); fill: ${cur ? 'var(--fg)' : past ? 'var(--muted)' : '#6b5a48'}` });
          const at = j < k ? 0.2 + j * 0.25 : j === k ? arrive - 0.15 : 0.4 + k * 0.25 + 0.1;
          tl.fromTo(g, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'back.out(2)' }, at);
          if (cur) {
            // a hard pop past size that settles; the drawing above hops with it
            tl.fromTo(bead, { scale: 0.2, svgOrigin: `${sx(j)} ${Y}` }, { scale: 1, svgOrigin: `${sx(j)} ${Y}`, duration: 0.7, ease: 'elastic.out(1.1, 0.45)', immediateRender: false }, arrive);
            tl.fromTo(hop, { y: 0 }, { y: -16, duration: 0.2, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, arrive + 0.05);
            if (!instant) {
              // (hidden until it goes off: juice's ring renders its start state at build time)
              const bg = burst(tl, svg, sx(j), Y, arrive + 0.05, { n: 18, spread: 190, coins: 0 });
              gsap.set(bg, { opacity: 0 }); tl.set(bg, { opacity: 1 }, arrive + 0.05);
            }
            tl.call(() => D.milestone(0.8), null, arrive);
          }
        });
        // the truck: from the last station to just short of this one, a bigger load every stage
        // it leans back as it pulls away, rocks on the road, and dips forward as it brakes
        const tg = D.g(svg, { 'data-bg': '' });
        const truck = vedTruck(tg, {}, { load: Math.min(6, k + 2) });
        const from = k === 0 ? X0 - 210 : sx(k - 1) + 36, to = sx(k) - 128;
        tl.fromTo(tg, { x: from, y: Y - 4, opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.3);
        tl.fromTo(tg, { x: from }, { x: to, duration: drive, ease: 'power2.inOut', immediateRender: false }, 0.35);
        tl.fromTo(truck, { rotation: 0, svgOrigin: '40 0' }, { rotation: -4, svgOrigin: '40 0', duration: 0.25, ease: 'power2.out', immediateRender: false }, 0.35);
        tl.to(truck, { rotation: 0, svgOrigin: '40 0', duration: 0.3, ease: 'sine.inOut' }, 0.6);
        tl.to(truck, { y: -2.5, duration: 0.12, yoyo: true, repeat: Math.max(1, Math.round((drive - 0.85) / 0.12)) | 1, ease: 'sine.inOut' }, 0.6);
        tl.to(truck, { rotation: 5, svgOrigin: '40 0', duration: 0.16, ease: 'power2.out' }, arrive - 0.2);
        tl.to(truck, { rotation: 0, svgOrigin: '40 0', duration: 0.55, ease: 'elastic.out(1.2, 0.4)' }, arrive - 0.04);
        return tl;
      };

      return D.stepper(ctx, { reset: () => { svg.innerHTML = ''; delete svg.__k; }, play }); // juice's defs are cached on the svg: drop the cache with them
    },
  };
}

/*
  Part divider for what comes after the journey (Arbeidsflyt, Bak kulissene, Ekte prosjekter):
  the name, and the talk's parts as a small line underneath. Parts behind us are filled, this
  one is lit, later ones wait. parts = every part's name, the journey first.
*/
export function part(n, name, parts = ['Reisen', name]) {
  return {
    id: `del-${n}`,
    mood: name, // the camera angle of the part it opens (deck.js MOODS)
    title: name, // the invitation has two parts (before and after lunch): these are sections of part 2, so no numbers
    steps: 1,
    notes: [`${name}.`],

    create(ctx) {
      const { el, stage, shapes, fx } = ctx;
      el.innerHTML = `
        <div class="ch-num label" style="position:absolute;left:0;right:0;top:calc(var(--u)*15);text-align:center;font-size:calc(var(--u)*1.4)">DEL 2</div>
        <h1 class="ch-name" style="position:absolute;left:0;right:0;top:calc(var(--u)*19);text-align:center;margin:0;
          font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-tracking);
          font-size:calc(var(--u)*10);line-height:1;color:var(--fg);${NAME_DEPTH}">${name}</h1>`;
      const svg = D.stage(el);
      const nm = ctx.$('.ch-name');
      const play = (i, instant) => {
        if ((!instant || ctx.deck?.settle) && !ctx.deck?.instant) {
          relaySend({ type: 'where', label: name });
          // the journey is over: the shop closes, and every phone goes back to the talk's page
          if (n === 2) relaySend({ type: 'close' });
        }
        const tl = gsap.timeline();
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        glow(svg, { cx: 800, cy: 470 });
        tl.add(fx.rise(nm, { stagger: 0.03 }), 0);
        // where we are in the talk: the parts as a small line
        const cur = n - 1;
        const x0 = 470, x1 = 1130, y = 600, sxx = (j) => x0 + (j * (x1 - x0)) / Math.max(1, parts.length - 1);
        const g = D.g(svg, { 'data-unit': '' });
        D.p(g, `M${x0} ${y} H${x1}`, '', { style: 'fill: none; stroke: #4a3c30', 'stroke-width': 3, 'stroke-linecap': 'round', 'data-bg': '' });
        const run = D.p(g, `M${x0} ${y} H${sxx(cur)}`, '', { style: 'fill: none; stroke: var(--muted)', 'stroke-width': 3, 'stroke-linecap': 'round', 'data-bg': '' });
        if (cur > 0) tl.add(D.drawOn(run, { duration: 0.6 }), 0.5);
        parts.forEach((p2, j) => {
          const now = j === cur, past = j < cur;
          if (now || past) {
            const m = marble(g, sxx(j), y, now ? 11 : 8, now ? '#ff5a1f' : '#c9ad92');
            if (now) {
              const halo = D.el('circle', { cx: sxx(j), cy: y, r: 11, style: 'fill: none; stroke: var(--accent-2)', 'stroke-width': 2.5, opacity: 0, 'data-bg': '' }, g);
              tl.fromTo(m, { scale: 0.2, svgOrigin: `${sxx(j)} ${y}` }, { scale: 1, svgOrigin: `${sxx(j)} ${y}`, duration: 0.7, ease: 'elastic.out(1.1, 0.45)', immediateRender: false }, 1.0);
              tl.fromTo(halo, { opacity: 0.9, attr: { r: 11 } }, { opacity: 0, attr: { r: 30 }, duration: 1.2, ease: 'power2.out', immediateRender: false }, 1.05);
              tl.call(() => D.milestone(0.6), null, 1.0);
            }
          } else D.el('circle', { cx: sxx(j), cy: y, r: 8, style: 'fill: #0d0805; stroke: #6b5a48', 'stroke-width': 2.5 }, g);
          D.text(g, sxx(j), y + 42, p2, 'pst', { 'text-anchor': 'middle', style: `font: ${now ? 700 : 600} 17px var(--font-display); fill: ${now ? 'var(--accent)' : past ? 'var(--muted)' : '#6b5a48'}` });
        });
        tl.fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.4);
        return tl;
      };
      return D.stepper(ctx, { reset: () => { svg.innerHTML = ''; delete svg.__k; }, play }); // juice's defs are cached on the svg: drop the cache with them
    },
  };
}
