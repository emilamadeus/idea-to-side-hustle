// The big CLAUDE.md does not fit (11 md-files, case 1): its lines push off the TV and pour down
// every phone as paper strips that pile up from the bottom until the screen is full. When the
// talk splits the file up (the next case), they are swept off the top and the phone is clean.
//   relay → { type: 'spill', lines } · { type: 'spill-end' }
const css = document.createElement('style');
css.textContent = `
  .spill { position: fixed; inset: 0; z-index: 34; overflow: hidden; pointer-events: none; background: rgba(16,10,6,.55); transition: background .6s; }
  .spill.full { background: rgba(16,10,6,.8); }
  .spill i { position: absolute; left: 0; top: 0; display: block; padding: 5px 10px; border-radius: 3px; white-space: nowrap; will-change: transform;
    background: #fff3e3; border: 2px solid #1a120c; color: #7a5a3a; font: 700 13px 'Space Mono', monospace; box-shadow: 0 6px 14px -6px rgba(0,0,0,.6); }
  .spill i.h { color: #c4562a; }
  .spill .tag { position: absolute; left: 50%; top: calc(18px + env(safe-area-inset-top)); transform: translateX(-50%); z-index: 2; padding: 6px 12px; border-radius: 99px;
    background: #1a120c; border: 2px solid #ff5a1f; color: #fff3e3; font: 700 11px 'Space Mono', monospace; letter-spacing: .16em; text-transform: uppercase; opacity: 0; transition: opacity .4s; }
  .spill.full .tag { opacity: 1; }
`;
document.head.append(css);

let box = null, timer = 0;
function spill(lines) {
  if (box || !Array.isArray(lines) || !lines.length || document.visibilityState !== 'visible') return;
  box = document.createElement('div');
  box.className = 'spill';
  box.innerHTML = '<span class="tag">CLAUDE.md · fullt</span>';
  document.body.append(box);
  const W = innerWidth, H = innerHeight, ROW = 30;
  const rows = Math.ceil(H / ROW) + 1;
  // each strip falls from above the screen to its place in the pile, a row at a time, left or right
  let k = 0;
  const drop = () => {
    if (!box) return;
    if (k >= rows * 2) { box.classList.add('full'); return; }
    const line = lines[k % lines.length];
    const el = document.createElement('i');
    if (line.startsWith('#') || line === line.toUpperCase()) el.className = 'h';
    el.textContent = line;
    box.append(el);
    const row = Math.floor(k / 2), w = Math.min(el.offsetWidth, W - 24);
    const x = k % 2 ? Math.max(12, W - w - 12 - (row * 17) % 40) : 12 + (row * 23) % 40;
    const y = H - (row + 1) * ROW - 4;
    const rot = ((k * 37) % 9) - 4;
    el.animate([
      { transform: `translate(${x}px, -40px) rotate(${rot * 3}deg)` },
      { transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`, offset: 0.85 },
      { transform: `translate(${x}px, ${y - 4}px) rotate(${rot}deg)` },
    ], { duration: 520 + (row % 3) * 60, easing: 'cubic-bezier(.4,0,.9,.5)', fill: 'forwards' });
    if (k % 6 === 0) { try { navigator.vibrate?.(8); } catch {} }
    k++;
    timer = setTimeout(drop, Math.max(30, 110 - k * 2));
  };
  drop();
}
function sweep() {
  clearTimeout(timer);
  if (!box) return;
  const b = box; box = null;
  // swept up and off, the top of the pile first
  [...b.querySelectorAll('i')].reverse().forEach((el, n) => {
    const t = getComputedStyle(el).transform;
    el.animate([{ transform: t, opacity: 1 }, { transform: `${t} translateY(-${innerHeight + 80}px)`, opacity: 1 }], { duration: 500, delay: n * 12, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
  });
  b.style.background = 'rgba(16,10,6,0)';
  setTimeout(() => b.remove(), 700 + b.children.length * 12);
}

const prev = window.vedHook;
window.vedHook = (m) => {
  prev?.(m);
  if (m.type === 'spill') spill(m.lines);
  if (m.type === 'spill-end' || m.type === 'room-reset') sweep();
};
