// The wake-up: when a room activity opens on the phone, a band of warm light runs once around the
// screen's edges, from the top middle, clockwise, and the edges then keep a soft breathing glow for
// as long as the activity is open. Nothing covers the activity: it shows at once, inside the light.
// A lit edge always means "your turn"; the page is otherwise dim (js/lobby.js).
//   window.vedWake(label)     the activities call this as they open (js/play.js, arena.js, vote.js, room.js)
//   window.vedWakeCancel()    and this as they close: the light fades
// A phone that is locked or in the background plays it when it comes back, if within a minute.
// A classic script (not a module), so it exists before the modules that call it.
(() => {
  const css = document.createElement('style');
  css.textContent = `
    @property --edge-a { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
    .edge { position: fixed; inset: 0; z-index: 60; pointer-events: none; transition: opacity .6s ease; }
    .edge.off { opacity: 0; }
    /* the line: a ring at the very edge, drawn around clockwise from the top middle */
    .edge::before { content: ''; position: absolute; inset: 0; padding: 3px;
      background: conic-gradient(from 0deg at 50% 50%, #ffd23f, #ff9a3d 25%, #ff5a1f 50%, #ff9a3d 75%, #ffd23f);
      -webkit-mask: conic-gradient(from 0deg at 50% 50%, #000 var(--edge-a), transparent var(--edge-a)),
        linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
      -webkit-mask-composite: source-in, xor; mask-composite: intersect, exclude;
      animation: edge-draw .9s cubic-bezier(.55,0,.25,1) forwards; }
    /* the glow: soft light falling in from the edges, swelling as the line closes, then breathing */
    .edge::after { content: ''; position: absolute; inset: 0;
      box-shadow: inset 0 0 26px 4px rgba(255, 170, 60, .55), inset 0 0 90px 10px rgba(255, 110, 40, .22);
      opacity: 0; animation: edge-in .7s .55s ease-out forwards, edge-breathe 2.8s 1.25s ease-in-out infinite; }
    @keyframes edge-draw { from { --edge-a: 0deg; } to { --edge-a: 360deg; } }
    @keyframes edge-in { 0% { opacity: 0; } 60% { opacity: 1; } 100% { opacity: .75; } }
    @keyframes edge-breathe { 0%, 100% { opacity: .75; } 50% { opacity: .35; } }
    @media (prefers-reduced-motion: reduce) {
      .edge::before { animation: none; --edge-a: 360deg; }
      .edge::after { animation: none; opacity: .6; }
    }
  `;
  document.head.append(css);
  let last = { label: '', t: 0 }, pending = null, edge = null;
  function play() {
    edge?.remove();
    edge = document.createElement('div');
    edge.className = 'edge';
    document.body.append(edge);
    try { navigator.vibrate?.([30, 50, 30]); } catch {}
  }
  function off() {
    const e = edge;
    edge = null;
    if (!e) return;
    e.classList.add('off');
    setTimeout(() => e.remove(), 650);
  }
  window.vedWake = (label) => {
    const now = Date.now();
    if (label === last.label && now - last.t < 5000 && edge) return; // the same activity, again (a reconnect)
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
