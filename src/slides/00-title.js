import QRCode from 'qrcode';
import * as D from '../engine/draw.js';
import { onRelay, relayState, relaySend } from '../engine/relay.js';
import { glow, defs, marble, burst } from '../engine/juice.js';

const SITE = import.meta.env.VITE_VED_SITE || 'https://ved.atladeus.com';

/*
  Title, in two states. Particles swirl outside the frame. Zones (1600×900 frame):
  - The room's orbit: an ellipse (cx 800, cy 430, rx 770, ry 270; y 160–700), drawn as a faint
    dashed ring. Everyone who joins becomes a named glowing mote on it: it leaves their phone
    (up off the top), comes up out of the room below the frame, rides the ring from its lowest
    point to its place and lands with a flash, then it orbits. Names sit outside the ring. The phones' lobby (ved/public/js/lobby.js)
    shows the same room in the same colours, with the count in the middle.
  - Step 0, arrival: inside the ring, "Bli med" + the address (y 215), a 300 px QR code
    (x 650–950, y 235–535, about 35 cm on the 100" TV) and a large live count (y 612).
    The title sits small at top left (x 90, y 74–110), so people know which talk this is.
  - Step 1, start: the QR shrinks into the bottom-left corner (x 90–190, y 760–860) with a small
    "Bli med", address and count beside it (x 210–420); the small title fades; the full title
    rises into the middle of the ring (y 300–525), a dimension line is drawn under it (y 548)
    and the subtitle comes in below (y 576–654).

  The same sheet opens part 2 after lunch (`rejoin`, right before the Del 2 divider): only the
  arrival state, with the part's name at top left. Everyone who joined before lunch is already in
  the ring (their phones keep their place); people who come back with a new phone, or only come
  for part 2, scan and fly in. It closes the shop, so every phone is on the talk's page again.
*/
function makeTitle(o) {
  return {
  id: o.id,
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: o.title,
  ...(o.part ? { part: o.part } : {}),
  ...(o.travel ? { travel: true } : {}),
  steps: o.steps,
  notes: o.notes,

  create(ctx) {
    const { el, stage, shapes, fx, gsap } = ctx;
    el.innerHTML = `
      <p class="title-mini" style="position:absolute;left:calc(var(--u)*5.6);top:calc(var(--u)*4.6);margin:0;
        font:800 calc(var(--u)*2.1)/1.1 var(--font-display);letter-spacing:-.02em;color:var(--fg)">${o.mini}</p>
      <h1 class="title-text" style="position:absolute;left:50%;transform:translateX(-50%);width:max-content;top:calc(var(--u)*18.75);text-align:center;margin:0;
        font-family:var(--font-display);font-weight:var(--display-weight);letter-spacing:var(--display-tracking);
        font-size:calc(var(--u)*7.4);line-height:.95;color:var(--fg);visibility:hidden;
        text-shadow:0 calc(var(--u)*.12) 0 #e9c9a0,0 calc(var(--u)*.24) 0 #b0612a,0 calc(var(--u)*.36) 0 #6a2e0c,0 calc(var(--u)*.6) calc(var(--u)*.5) rgba(0,0,0,.55),0 0 calc(var(--u)*3) rgba(255,122,47,.35)">Fra idé til lansering,<br>med AI</h1>
      <p class="title-sub" style="position:absolute;left:calc(var(--u)*27);right:calc(var(--u)*27);top:calc(var(--u)*36);text-align:center;margin:0;
        font:600 calc(var(--u)*1.75)/1.4 var(--font-display);color:var(--fg);opacity:0">Se hvordan AI gjør en idé om til inntekt.<br><span style="color:var(--muted)">Eller ta med deg grepene til jobb i morgen.</span></p>`;
    const mini = ctx.$('.title-mini');
    const h1 = ctx.$('.title-text');
    const sub = ctx.$('.title-sub');
    const svg = D.stage(el);
    glow(svg, { cx: 800, cy: 430 }); // a warm pool of light inside the ring
    defs(svg);
    const NS = 'http://www.w3.org/2000/svg';
    const tspan = (style, text, dx) => { const t = document.createElementNS(NS, 'tspan'); t.setAttribute('style', style); if (dx) t.setAttribute('dx', dx); t.textContent = text; return t; };
    const host = SITE.replace(/^https?:\/\//, '');

    // dimension line between the title and the subtitle (step 1)
    const dim = D.g(svg);
    D.p(dim, 'M520 548 H1080 M520 536 V560 M1080 536 V560', 'acc2');
    D.hide(dim);

    // the QR code, built at 300 px and moved/scaled between the two states
    const QS = 300, BIG = { x: 650, y: 235, s: 1 }, SMALL = { x: 90, y: 760, s: 100 / QS };
    const qr = D.g(svg, { 'data-unit': '' });
    {
      const pad = 16;
      D.el('rect', { x: -14, y: -14 + 16, width: QS + 28, height: QS + 28, rx: 24, style: 'fill: #7a2e0a; filter: blur(.5px)' }, qr); // the slab under it
      D.el('rect', { x: -14, y: -14, width: QS + 28, height: QS + 28, rx: 24, style: 'fill: #ff5a1f; stroke: #ffb27a; stroke-width: 3; filter: drop-shadow(0 0 22px rgba(255,90,31,.55))' }, qr);
      D.el('rect', { x: 0, y: 0, width: QS, height: QS, rx: 14, style: 'fill: #fff3e3' }, qr);
      const code = QRCode.create(SITE, { errorCorrectionLevel: 'M' }).modules;
      const n = code.size, m = (QS - pad * 2) / n;
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (code.data[r * n + c]) d += `M${(pad + c * m).toFixed(2)} ${(pad + r * m).toFixed(2)}h${m.toFixed(2)}v${m.toFixed(2)}h-${m.toFixed(2)}z`;
      D.p(qr, d, '', { style: 'fill: #1a120c; stroke: none', 'shape-rendering': 'crispEdges' });
    }
    const Q = { ...BIG };
    const setQ = () => qr.setAttribute('transform', `translate(${Q.x.toFixed(1)} ${Q.y.toFixed(1)}) scale(${Q.s.toFixed(4)})`);
    setQ();

    // arrival text: "Bli med · address" above the code, the count under it
    const bigText = D.g(svg); // two units: the line above the code and the count under it
    const bigHead = D.text(D.g(bigText, { 'data-unit': '' }), 800, 198, '', 'bh', { 'text-anchor': 'middle' });
    bigHead.append(tspan('font: 800 30px var(--font-display); fill: var(--fg)', 'Bli med'), tspan('font: 700 18px var(--font-mono); fill: var(--accent)', host, 16));
    // the count: the number ends at x 790, "er med" starts at 808 and the newest name sits under it
    const bigCount = D.g(bigText, { 'data-unit': '' });
    const bigNum = D.text(bigCount, 790, 630, '0', 'bc', { 'text-anchor': 'end', style: 'font: 700 60px var(--font-mono); fill: var(--accent-2)' });
    D.text(bigCount, 808, 610, 'er med', 'bm', { style: 'font: 700 18px var(--font-mono); fill: var(--muted)' });
    // who just joined: their name pops in under the count in their colour, then makes way
    const toastG = D.g(bigText, { 'data-bg': '' });
    const toast = (name, c) => {
      if (!name || ctx.deck?.instant || Q.s < 0.9) return;
      toastG.innerHTML = '';
      const t = D.text(toastG, 808, 638, `+ ${name}`, 'jt', { style: `font: 800 24px var(--font-display); fill: ${c}` });
      ctx.track(gsap.timeline()
        .fromTo(t, { opacity: 0, x: -14, scale: 0.6, svgOrigin: '808 630' }, { opacity: 1, x: 0, scale: 1, svgOrigin: '808 630', duration: 0.5, ease: 'back.out(2.6)' })
        .to(t, { opacity: 0, duration: 0.4, ease: 'power2.in' }, 2.6));
    };

    // the corner version beside the small code
    const smallText = D.g(svg, { 'data-unit': '' });
    D.text(smallText, 210, 788, 'Bli med', 'sh', { style: 'font: 800 22px var(--font-display); fill: var(--fg)' });
    D.text(smallText, 210, 812, host, 'su', { style: 'font: 700 13px var(--font-mono); fill: var(--accent)' });
    const smallCount = D.text(smallText, 210, 852, '', 'sc');
    const smallNum = tspan('font: 700 32px var(--font-mono); fill: var(--accent-2)', '0');
    smallCount.append(smallNum, tspan('font: 700 13px var(--font-mono); fill: var(--muted)', 'er med', 10));
    gsap.set([qr, bigText, smallText], { opacity: 0 });

    // the room: one glowing mote per phone, orbiting the title
    const O = { cx: 800, cy: 430, rx: 770, ry: 270 };
    const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];
    const ring = D.g(svg, { 'data-bg': '' });
    // the path they travel, drawn as a construction line (the phones draw the same ring)
    const track = D.el('ellipse', { cx: O.cx, cy: O.cy, rx: O.rx, ry: O.ry, style: 'fill: none; stroke: var(--deco); stroke-width: 2; stroke-dasharray: 4 12; opacity: 0' }, ring);
    const motes = new Map(); // id → { g, dot, label, w, off, target }
    let spin = 0;
    let shown = 0;
    const setCount = () => {
      const n = [...motes.values()].filter((m) => !m.fly).length; // one still on its way counts when it lands
      if (n === shown) return;
      bigNum.textContent = n; smallNum.textContent = n;
      if (n > shown && !ctx.deck?.instant) {
        // the number winds up, pops past its size and settles; a ring of light goes out from it
        ctx.track(gsap.timeline()
          .to(bigNum, { scale: 0.86, svgOrigin: '755 610', duration: 0.09, ease: 'power2.in' })
          .to(bigNum, { scale: 1.32, svgOrigin: '755 610', duration: 0.16, ease: 'power2.out' })
          .to(bigNum, { scale: 1, svgOrigin: '755 610', duration: 0.7, ease: 'elastic.out(1.1, 0.4)' }));
        ctx.track(gsap.fromTo(smallCount, { scale: 1.4 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1.1, 0.4)', svgOrigin: '210 846' }));
        const r = D.el('circle', { cx: Q.s > 0.9 ? 755 : 230, cy: Q.s > 0.9 ? 608 : 840, r: 20, 'data-bg': '', style: 'fill: none; stroke: #ffd23f; stroke-width: 5' }, svg);
        ctx.track(gsap.fromTo(r, { attr: { r: 20 }, opacity: 0.9 }, { attr: { r: Q.s > 0.9 ? 120 : 70 }, opacity: 0, duration: 0.8, ease: 'power3.out', onComplete: () => r.remove() }));
      }
      shown = n;
    };
    const layout = () => { [...motes.values()].sort((a, b) => a.n - b.n).forEach((m, i, all) => { m.target = (i / all.length) * Math.PI * 2; }); };
    const place = (m) => {
      const a = spin + m.off - Math.PI / 2;
      let x = O.cx + O.rx * Math.cos(a), y = O.cy + O.ry * Math.sin(a);
      if (m.fly) {
        // joining: up out of the room (from below the frame) to the ring's lowest point, then
        // along the ring, the short way round, to its place (never across the middle)
        const f = m.fly;
        if (f.rise < 1) { x = O.cx; y = 1150 + (O.cy + O.ry - 1150) * f.rise; }
        else {
          const d = ((((a - Math.PI / 2) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          const aa = Math.PI / 2 + d * f.ride;
          x = O.cx + O.rx * Math.cos(aa); y = O.cy + O.ry * Math.sin(aa);
        }
      }
      m.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      if (m.label) {
        const lx = Math.min(Math.max(x, 24 + m.w / 2), 1576 - m.w / 2) - x;
        m.label.setAttribute('x', lx.toFixed(1));
        m.label.setAttribute('y', Math.sin(a) > 0 ? 38 : -24); // outside the ring
      }
    };
    const add = (p, live) => {
      if (motes.has(p.id)) { const m = motes.get(p.id); if (m.label && p.name) { m.label.textContent = p.name; m.w = m.label.getComputedTextLength(); } return; }
      const c = DOT[(p.n - 1) % DOT.length];
      const g = D.g(ring);
      D.el('circle', { r: 22, style: `fill: ${c}; opacity: .2` }, g);
      const dot = marble(g, 0, 0, 11, c);
      const label = p.name ? D.text(g, 0, 0, p.name, 'mn', { 'text-anchor': 'middle', style: `font: 800 24px var(--font-display); fill: ${c}` }) : null;
      const m = { g, dot, label, w: label ? label.getComputedTextLength() : 0, n: p.n, off: 0, target: 0 };
      motes.set(p.id, m);
      layout();
      m.off = m.target;
      place(m);
      setCount();
      if (!live) return;
      // it left a phone (ved/public/js/room.js shoots it up off the top): a moment later it comes
      // up out of the room, rides the ring to its place, and lands with a flash
      const tl = ctx.tl();
      const a0 = spin + m.off - Math.PI / 2;
      const d0 = Math.abs(((((a0 - Math.PI / 2) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const ride = 0.45 + (d0 / Math.PI) * 0.9;
      m.fly = { rise: 0, ride: 0 };
      place(m);
      if (label) gsap.set(label, { opacity: 0 });
      tl.to(m.fly, { rise: 1, duration: 0.85, ease: 'power2.out' }, 0.75);
      tl.to(m.fly, { ride: 1, duration: ride, ease: 'power2.inOut' });
      tl.call(() => { m.fly = null; setCount(); });
      const land = tl.duration();
      const flash = D.el('circle', { r: 8, opacity: 0, style: `fill: none; stroke: ${c}; stroke-width: 3` }, g);
      tl.fromTo(g.children[0], { attr: { r: 20 } }, { attr: { r: 34 }, duration: 0.2, yoyo: true, repeat: 1, ease: 'power2.out' }, land);
      tl.fromTo(flash, { attr: { r: 8 }, opacity: 1 }, { attr: { r: 60 }, opacity: 0, duration: 0.9, ease: 'power2.out', onComplete: () => flash.remove() }, land);
      if (label) tl.to(label, { opacity: 1, duration: 0.5 }, land + 0.1);
      // lands: squashes, springs back, a few sparks in its colour; the name pops under the count
      tl.fromTo(dot, { scale: 1.9, svgOrigin: '0 0' }, { scale: 1, svgOrigin: '0 0', duration: 0.7, ease: 'elastic.out(1.2, 0.35)' }, land);
      tl.call(() => {
        const at = m.g.transform.baseVal.consolidate()?.matrix;
        if (!at || ctx.deck?.instant) return;
        const bt = ctx.tl();
        const b = burst(bt, svg, at.e, at.f, 0, { n: 10, coins: 0, spread: 110, colors: [c, '#fff3e3', '#ffd23f'], ring: c });
        gsap.set(b.children[1], { opacity: 0 }); // the ring waits for its moment
        b.firstChild.setAttribute('r', 40); // a small flash: it is one person, not the finale
        bt.call(() => b.remove(), null, 2);
        toast(p.name, c);
      }, null, land);
    };
    ctx.tick(() => {
      spin += 0.0012;
      motes.forEach((m) => { m.off += (m.target - m.off) * 0.04; place(m); });
    });
    const offRelay = onRelay((m) => {
      if (m.type === 'joined' && m.p) add(m.p, !m.again);
      if (m.people) {
        const ids = new Set(m.people.map((p) => p.id));
        motes.forEach((v, id) => { if (!ids.has(id)) { v.g.remove(); motes.delete(id); } });
        m.people.forEach((p) => add(p, false));
        layout(); setCount();
      }
    });

    // the two states. instant: land there without motion (entering, or going back a slide)
    let dimTw = null; // held directly: a quick back-click must stop it before its delay runs out
    const kill = () => { gsap.killTweensOf([Q, mini, sub, bigText, smallText, h1]); dimTw?.kill(); dimTw = null; };
    const arrive = (instant) => {
      kill();
      const t = instant ? 0 : 1;
      ctx.track(gsap.to(Q, { ...BIG, duration: 1.1 * t, ease: 'expo.inOut', onUpdate: setQ }));
      ctx.track(gsap.to(bigText, { opacity: 1, duration: 0.5 * t, delay: 0.7 * t }));
      ctx.track(gsap.to(smallText, { opacity: 0, duration: 0.3 * t }));
      ctx.track(gsap.to(mini, { opacity: 1, duration: 0.6 * t, delay: 0.5 * t }));
      ctx.track(gsap.to(sub, { opacity: 0, duration: 0.3 * t }));
      D.hide(dim);
      if (h1.style.visibility !== 'hidden') ctx.track(gsap.to(h1, { opacity: 0, duration: 0.4 * t, onComplete: () => { h1.style.visibility = 'hidden'; } }));
    };
    const start = (instant) => {
      kill();
      const t = instant ? 0 : 1;
      // the code makes way first, then the title rises into the middle
      ctx.track(gsap.to(bigText, { opacity: 0, duration: 0.3 * t }));
      ctx.track(gsap.to(Q, { ...SMALL, duration: 1.1 * t, ease: 'expo.inOut', onUpdate: setQ }));
      ctx.track(gsap.to(smallText, { opacity: 1, duration: 0.5 * t, delay: 0.9 * t }));
      ctx.track(gsap.to(mini, { opacity: 0, duration: 0.4 * t }));
      gsap.set(h1, { opacity: 1 }); h1.style.visibility = 'visible';
      ctx.track(fx.rise(h1, { stagger: 0.03, duration: 1.2, y: 80, delay: 0.6 * t }));
      dimTw = ctx.track(D.drawOn(dim, { duration: 0.9, delay: 1.4 * t }));
      if (!instant && !ctx.deck?.instant) {
        const pay = ctx.tl();
        const b = burst(pay, svg, 800, 420, 1.55, { n: 30, coins: 0, spread: 420, up: 0 });
        gsap.set(b.children[1], { opacity: 0 }); // the ring waits for its moment
        pay.call(() => D.milestone(1.2), null, 1.55);
        pay.call(() => b.remove(), null, 4);
        // every mote in the room flares in turn, round the ring from the bottom
        [...motes.values()].forEach((m) => {
          const a = ((spin + m.off) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          const d = Math.abs(a - Math.PI) / Math.PI; // 0 at the bottom, 1 at the top
          pay.fromTo(m.g.children[0], { attr: { r: 22 } }, { attr: { r: 40 }, duration: 0.22, yoyo: true, repeat: 1, ease: 'power2.out' }, 1.6 + d * 0.6);
        });
      }
      ctx.track(gsap.fromTo(sub, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.8, delay: 1.8 * t, ease: 'power2.out' }));
    };

    return {
      enter({ step }) {
        stage.particles.colors(...stage.theme.particles);
        stage.particles.morphTo(shapes.nebula(stage), { duration: 3, turbulence: 0.8 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 3 });
        relayState.people.forEach((p) => add(p, false));
        if (!ctx.deck?.instant) {
          if (o.rejoin) { relaySend({ type: 'where', label: o.where }); relaySend({ type: 'close' }); } // after lunch: every phone on the talk's page
          else relaySend({ type: 'where', label: '' }); // a new run: the phones' lobby starts at the beginning
        }
        ctx.track(gsap.to(track, { opacity: 0.65, duration: 1.2, delay: 0.6 }));
        ctx.track(gsap.to(qr, { opacity: 1, duration: 0.8, delay: 0.3 }));
        if (step >= 1) start(true);
        else { arrive(true); gsap.set(bigText, { opacity: 0 }); ctx.track(gsap.to(bigText, { opacity: 1, duration: 0.8, delay: 0.6 })); ctx.track(fx.rise(mini, { stagger: 0.015, duration: 1, y: 60 })); }
      },
      // the first click starts the talk: the phones leave the waiting room for the tip list
      step(n) {
        if (n >= 1) start(false); else arrive(false);
        if (!ctx.deck?.instant) relaySend({ type: 'talk', on: n >= 1 });
      },
      dispose() { offRelay(); },
    };
  },
};
}

export default makeTitle({
  id: 'title',
  title: 'Tittel',
  mini: 'Fra idé til lansering, med AI',
  steps: 2,
  notes: [
    'Salen kommer inn. Stor QR midt i ringen, tallet teller opp.',
    'Start: QR til hjørnet, tittelen inn i midten, undertittelen under.',
  ],
});

// after lunch: the room comes back (and newcomers join) before the Del 2 divider
export const rejoin = makeTitle({
  id: 'rejoin',
  title: 'Del 2',
  part: 'Arbeidsflyt',
  mini: 'Del 2 · Slik jobber jeg med AI',
  where: 'Del 2 · Slik jobber jeg med AI',
  rejoin: true,
  travel: true, // the trip through the map into part 2 lands here, not on the divider after it
  steps: 1,
  notes: ['Etter lunsj. Salen kommer tilbake, nye skanner koden. Neste klikk: Arbeidsflyt.'],
});
