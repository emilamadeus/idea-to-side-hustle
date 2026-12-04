// The wake-up: when a room activity opens on the phone, light runs around the screen's edges.
//   0.00 s  a quick soft pulse from every edge (the eye goes to the phone)
//   0.05 s  a comet of light (white-hot head, warm tail) runs once around, from the top middle, clockwise
//   0.95 s  it meets its tail: the ring closes and blooms (the peak), and a sheen crosses the screen
//   1.45 s  it fades away, gone by 1.8 s; the activity is what stays
// Nothing covers the activity: it shows at once, inside the light (the layers only add light).
// The light always means "your turn"; the page is otherwise dim (js/lobby.js).
//   window.vedWake(label)     the activities call this as they open (js/play.js, arena.js, vote.js, room.js)
//   window.vedWakeCancel()    and this as they close: a light still running fades
// A phone that is locked or in the background plays it when it comes back, if within a minute.
// iPhones can't vibrate from a web page, so the light carries it alone there.
// A classic script (not a module), so it exists before the modules that call it.
(() => {
  const RING = (pad) => `padding: ${pad}px;
      -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
      mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);`;
  // the comet: transparent, a warm tail, then the white head at --edge-a, nothing ahead of it
  const COMET = `conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent calc(var(--edge-a) - 150deg),
      rgba(255, 140, 50, .7) calc(var(--edge-a) - 70deg), #ffc46b calc(var(--edge-a) - 16deg), #fff6df var(--edge-a),
      transparent calc(var(--edge-a) + .5deg))`;
  const css = document.createElement('style');
  css.textContent = `
    @property --edge-a { syntax: '<angle>'; inherits: true; initial-value: 0deg; }
    .edge { position: fixed; inset: 0; z-index: 60; pointer-events: none; mix-blend-mode: screen; transition: opacity .7s ease;
      animation: edge-run .95s .05s cubic-bezier(.45, .05, .25, 1) both; }
    .edge.off { opacity: 0; }
    .edge > i { position: absolute; inset: 0; display: block; }
    @keyframes edge-run { from { --edge-a: 0deg; } to { --edge-a: 360deg; } }

    /* the first pulse: every edge at once, quick, so the eye goes to the phone */
    .edge .pulse { box-shadow: inset 0 0 22px 6px rgba(255, 214, 150, .9), inset 0 0 60px 10px rgba(255, 150, 60, .4); /* a band at the edges, never the whole screen (Safari draws wide inset glows larger) */ opacity: 0; animation: edge-pulse .6s ease-out both; }
    @keyframes edge-pulse { 0% { opacity: 0; } 18% { opacity: 1; } 100% { opacity: 0; } }

    /* the comet: a sharp line, and a blurred copy of it for its glow */
    .edge .comet { ${RING(4)} background: ${COMET}; animation: edge-fade .35s .95s ease-in forwards; }
    .edge .halo { filter: blur(12px) brightness(1.3); animation: edge-fade .35s .95s ease-in forwards; }
    .edge .halo > i { position: absolute; inset: 0; ${RING(16)} background: ${COMET}; }
    @keyframes edge-fade { to { opacity: 0; } }

    /* the closed ring: blooms when the comet meets its tail, calms, then fades */
    .edge .ring { ${RING(2.5)} background: linear-gradient(180deg, #ffe2a8, #ffb04f 50%, #ff8a3a);
      opacity: 0; animation: edge-ring 1.3s .9s ease-out forwards, edge-fade .35s 1.45s ease-in forwards; }
    @keyframes edge-ring { 0% { opacity: 0; } 15% { opacity: 1; } 100% { opacity: .55; } }

    /* the light falling in from the edges: a bloom with the ring, then it fades */
    .edge .glow { box-shadow: inset 0 0 22px 4px rgba(255, 176, 80, .6), inset 0 0 56px 8px rgba(255, 120, 40, .28);
      opacity: 0; animation: edge-bloom 1.3s .9s cubic-bezier(.2, .7, .2, 1) forwards, edge-fade .35s 1.45s ease-in forwards; }
    @keyframes edge-bloom { 0% { opacity: 0; } 18% { opacity: 1; } 100% { opacity: .55; } }

    /* the sheen: one soft band of light crosses the screen as the ring closes; the content catches it */
    .edge .sheen { overflow: hidden; }
    .edge .sheen::before { content: ''; position: absolute; left: -70%; top: -60%; width: 60%; opacity: 0; height: 220%;
      background: linear-gradient(90deg, transparent, rgba(255, 236, 200, .16) 45%, rgba(255, 248, 230, .26) 50%, rgba(255, 236, 200, .16) 55%, transparent);
      transform: rotate(18deg) translateX(0); animation: edge-sheen 1.1s 1s cubic-bezier(.35, 0, .2, 1) both; }
    @keyframes edge-sheen { 0% { transform: rotate(18deg) translateX(0); opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { transform: rotate(18deg) translateX(330%); opacity: 0; } }

    @media (prefers-reduced-motion: reduce) {
      .edge, .edge > i, .edge .sheen::before { animation: none !important; }
      .edge .comet, .edge .halo, .edge .pulse, .edge .sheen { display: none; }
      .edge .ring, .edge .glow { opacity: .55; }
    }
  `;
  document.head.append(css);
  let last = { label: '', t: 0 }, pending = null, edge = null;
  function play() {
    edge?.remove();
    edge = document.createElement('div');
    edge.className = 'edge';
    edge.innerHTML = '<i class="pulse"></i><i class="glow"></i><i class="halo"><i></i></i><i class="comet"></i><i class="ring"></i><i class="sheen"></i>';
    document.body.append(edge);
    const e = edge;
    setTimeout(() => { if (edge === e) { edge = null; e.remove(); } }, 1950); // faded out by itself
    try { navigator.vibrate?.([20, 40, 20, 520, 60]); } catch {} // a tick with the pulse, a soft thud with the bloom (Android)
  }
  function off() {
    const e = edge;
    edge = null;
    if (!e) return;
    e.classList.add('off');
    setTimeout(() => e.remove(), 750);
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
