// The wake-up: when a room activity opens on the phone, light runs around the screen's edges.
//   0.00 s  a quick soft pulse from every edge (the eye goes to the phone)
//   0.05 s  a comet of light (white-hot head, warm tail) runs once around, from the top middle, clockwise
//   0.95 s  it meets its tail: a flare where they meet, and the bloom spreads from there both ways
//           around the ring (the peak); a sheen crosses the screen
// Behind the light the middle of the screen dips darker with the pulse and the bloom (a vignette), so
// the light reads brighter by contrast; it lifts again as the light goes.
//   1.45 s  it fades away, gone by 1.8 s; the activity is what stays
// Nothing covers the activity: it shows at once, inside the light (the layers only add light).
// The light always means "your turn"; the page is otherwise dim (js/lobby.js).
//   window.vedWake(label)     the activities call this as they open (js/play.js, arena.js, vote.js, room.js)
//   window.vedWakeCancel()    and this as they close: a light still running fades
// A phone that is locked or in the background plays it when it comes back, if within a minute.
// iPhones can't vibrate from a web page, so the light carries it alone there.
// A classic script (not a module), so it exists before the modules that call it.
(() => {
  // the light's colours: champagne (pale gold, a bronze tail; the default) or amber (the deck's warm
  // orange); ?wake=amber on the phone page picks amber
  const PALETTES = {
    amber: { pulse: ['255, 214, 150', '255, 150, 60'], tail: '255, 140, 50', mid: '#ffc46b', head: '#fff6df',
      ring: ['#ffe2a8', '#ffb04f', '#ff8a3a'], glow: ['255, 176, 80', '255, 120, 40'], flare: ['255, 246, 223', '255, 196, 110', '255, 140, 50'], sheen: ['255, 236, 200', '255, 248, 230'] },
    champagne: { pulse: ['255, 242, 214', '214, 178, 112'], tail: '201, 160, 99', mid: '#f3d9a4', head: '#fffaf0',
      ring: ['#fff3dc', '#f0d39a', '#c9a063'], glow: ['240, 212, 156', '190, 150, 90'], flare: ['255, 252, 242', '243, 217, 164', '201, 160, 99'], sheen: ['255, 246, 228', '255, 252, 244'] },
  };
  let pick = 'champagne';
  try { const q = new URLSearchParams(location.search).get('wake'); if (PALETTES[q]) pick = q; } catch {}
  const C = PALETTES[pick];
  const RING = (pad) => `padding: ${pad}px;
      -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
      mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);`;
  // the comet: transparent, a warm tail, then the white head at --edge-a, nothing ahead of it
  const COMET = `conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent calc(var(--edge-a) - 150deg),
      rgba(${C.tail}, .7) calc(var(--edge-a) - 70deg), ${C.mid} calc(var(--edge-a) - 16deg), ${C.head} var(--edge-a),
      transparent calc(var(--edge-a) + .5deg))`;
  // the bloom's reach: from the top middle (where the comet closed) out both ways, --edge-b each side
  // (two halves, clockwise and counter-clockwise, added together, so they close without a seam at the bottom)
  const SPREAD = `conic-gradient(from 0deg at 50% 50%, #000 calc(var(--edge-b) - 14deg), transparent var(--edge-b)),
      conic-gradient(from 0deg at 50% 50%, transparent calc(360deg - var(--edge-b)), #000 calc(374deg - var(--edge-b)))`;
  const css = document.createElement('style');
  css.textContent = `
    @property --edge-a { syntax: '<angle>'; inherits: true; initial-value: 0deg; }
    @property --edge-b { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
    @keyframes edge-spread { from { --edge-b: 0deg; } to { --edge-b: 194deg; } }
    /* the shade: the middle dips darker while the light peaks (not blended: it darkens) */
    .edge-shade { position: fixed; inset: 0; z-index: 59; pointer-events: none; opacity: 0; transition: opacity .5s ease;
      background: radial-gradient(ellipse 72% 62% at 50% 50%, rgba(0, 0, 0, .42), rgba(0, 0, 0, .2) 55%, transparent 88%);
      animation: edge-shade 1.8s linear forwards; }
    .edge-shade.off { opacity: 0 !important; }
    @keyframes edge-shade { 0% { opacity: 0; } 8% { opacity: .8; } 35% { opacity: .45; } 58% { opacity: 1; } 80% { opacity: .6; } 100% { opacity: 0; } }
    .edge { position: fixed; inset: 0; z-index: 60; pointer-events: none; mix-blend-mode: screen; transition: opacity .7s ease;
      animation: edge-run .95s .05s cubic-bezier(.45, .05, .25, 1) both; }
    .edge.off { opacity: 0; }
    .edge > i { position: absolute; inset: 0; display: block; }
    @keyframes edge-run { from { --edge-a: 0deg; } to { --edge-a: 360deg; } }

    /* the first pulse: every edge at once, quick, so the eye goes to the phone */
    .edge .pulse { box-shadow: inset 0 0 50px 18px rgba(${C.pulse[0]}, .95), inset 0 0 160px 50px rgba(${C.pulse[1]}, .45); opacity: 0; animation: edge-pulse .6s ease-out both; }
    @keyframes edge-pulse { 0% { opacity: 0; } 18% { opacity: 1; } 100% { opacity: 0; } }

    /* the comet: a sharp line, and a blurred copy of it for its glow */
    .edge .comet { ${RING(4)} background: ${COMET}; animation: edge-fade .35s .95s ease-in forwards; }
    .edge .halo { filter: blur(12px) brightness(1.3); animation: edge-fade .35s .95s ease-in forwards; }
    .edge .halo > i { position: absolute; inset: 0; ${RING(16)} background: ${COMET}; }
    @keyframes edge-fade { to { opacity: 0; } }

    /* the closed ring: blooms when the comet meets its tail, calms, then fades */
    .edge .ring { -webkit-mask: ${SPREAD}; mask: ${SPREAD};
      opacity: 0; animation: edge-ring 1.3s .9s ease-out forwards, edge-spread .36s .92s cubic-bezier(.2, .6, .3, 1) both, edge-fade .35s 1.45s ease-in forwards; }
    .edge .ring > i { position: absolute; inset: 0; ${RING(2.5)} background: linear-gradient(180deg, ${C.ring[0]}, ${C.ring[1]} 50%, ${C.ring[2]}); }
    @keyframes edge-ring { 0% { opacity: 0; } 15% { opacity: 1; } 100% { opacity: .55; } }

    /* the light falling in from the edges: a bloom with the ring, then it fades */
    .edge .glow { box-shadow: inset 0 0 34px 6px rgba(${C.glow[0]}, .6), inset 0 0 140px 24px rgba(${C.glow[1]}, .3);
      -webkit-mask: ${SPREAD}; mask: ${SPREAD};
      opacity: 0; animation: edge-bloom 1.3s .9s cubic-bezier(.2, .7, .2, 1) forwards, edge-spread .38s .92s cubic-bezier(.2, .6, .3, 1) both, edge-fade .35s 1.45s ease-in forwards; }
    /* the flare: where the head meets its tail, the bloom's source */
    .edge .flare { background: radial-gradient(circle at 50% 0, rgba(${C.flare[0]}, .95) 0, rgba(${C.flare[1]}, .55) 34px, rgba(${C.flare[2]}, .18) 90px, transparent 160px);
      opacity: 0; animation: edge-flare .55s .9s ease-out forwards; }
    @keyframes edge-flare { 0% { opacity: 0; transform: scale(.6); } 25% { opacity: 1; transform: none; } 100% { opacity: 0; } }
    @keyframes edge-bloom { 0% { opacity: 0; } 18% { opacity: 1; } 100% { opacity: .55; } }

    /* the sheen: one soft band of light crosses the screen as the ring closes; the content catches it */
    .edge .sheen { overflow: hidden; }
    .edge .sheen::before { content: ''; position: absolute; left: -70%; top: -60%; width: 60%; opacity: 0; height: 220%;
      background: linear-gradient(90deg, transparent, rgba(${C.sheen[0]}, .16) 45%, rgba(${C.sheen[1]}, .26) 50%, rgba(${C.sheen[0]}, .16) 55%, transparent);
      transform: rotate(18deg) translateX(0); animation: edge-sheen .8s .95s cubic-bezier(.35, 0, .2, 1) both; }
    @keyframes edge-sheen { 0% { transform: rotate(18deg) translateX(0); opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { transform: rotate(18deg) translateX(330%); opacity: 0; } }

    @media (prefers-reduced-motion: reduce) {
      .edge, .edge > i, .edge .sheen::before { animation: none !important; }
      .edge .comet, .edge .halo, .edge .pulse, .edge .sheen, .edge .flare, .edge-shade { display: none; }
      .edge .ring, .edge .glow { -webkit-mask: none; mask: none; }
      .edge .ring, .edge .glow { opacity: .55; }
    }
  `;
  document.head.append(css);
  let last = { label: '', t: 0 }, pending = null, edge = null;
  function play() {
    edge?.forEach((n) => n.remove());
    const shade = document.createElement('div');
    shade.className = 'edge-shade';
    const light = document.createElement('div');
    light.className = 'edge';
    light.innerHTML = '<i class="pulse"></i><i class="glow"></i><i class="halo"><i></i></i><i class="comet"></i><i class="ring"><i></i></i><i class="flare"></i><i class="sheen"></i>';
    document.body.append(shade, light);
    const e = edge = [shade, light];
    setTimeout(() => { if (edge === e) { edge = null; e.forEach((n) => n.remove()); } }, 1950); // faded out by itself
    try { navigator.vibrate?.([20, 40, 20, 520, 60]); } catch {} // a tick with the pulse, a soft thud with the bloom (Android)
  }
  function off() {
    const e = edge;
    edge = null;
    if (!e) return;
    e.forEach((n) => n.classList.add('off'));
    setTimeout(() => e.forEach((n) => n.remove()), 750);
  }
  window.vedWake = (label) => {
    const now = Date.now();
    if (label === last.label && now - last.t < 5000) return; // the same activity, again (a reconnect)
    last = { label, t: now };
    if (document.hidden) { pending = { label, t: now }; return; }
    play();
  };
  window.vedWakeCancel = () => { pending = null; off(); }; // the activity closed
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !pending) return;
    const p = pending; pending = null;
    if (Date.now() - p.t < 60000) play();
  });
})();
