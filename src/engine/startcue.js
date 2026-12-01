/*
  The lobby's "waiting to start" cue for the room games (arena, Token.io, Merge Conflict): a card
  over the bottom of the game field, with a pulsing "Venter på start", an optional line (how to
  join), and a start button. The button does what → does: the deck's next step (in the pause, the
  guest deck's next starts the round).

    startCue(ctx, { x, y, w, line }) → { el, hide() }      x, y, w in svg units (1600 × 900): the
                                                            card's centre x, top y and width
*/
let styled = false;
function style() {
  if (styled) return;
  styled = true;
  const css = document.createElement('style');
  css.textContent = `
    .start-cue { position: absolute; transform: translateX(-50%); box-sizing: border-box; display: grid; justify-items: center; gap: calc(var(--u)*.7);
      padding: calc(var(--u)*1.2) calc(var(--u)*1.6); border-radius: calc(var(--u)*1.1); text-align: center;
      background: rgba(22,16,11,.92); border: 2px solid var(--deco); box-shadow: 0 calc(var(--u)*1) calc(var(--u)*3) -1em #000; }
    .start-cue .sc-eye { margin: 0; display: inline-flex; align-items: center; gap: calc(var(--u)*.7);
      font: 700 calc(var(--u)*1.05) var(--font-mono); letter-spacing: .2em; text-transform: uppercase; color: var(--fg); }
    .start-cue .sc-eye i { width: calc(var(--u)*.6); height: calc(var(--u)*.6); border-radius: 50%; background: var(--accent-2);
      box-shadow: 0 0 calc(var(--u)*.8) var(--accent-2); animation: sc-blink 1.6s ease-in-out infinite; }
    @keyframes sc-blink { 50% { opacity: .3; } }
    .start-cue .sc-line { margin: 0; font: 600 calc(var(--u)*1.2) var(--font-display); color: var(--muted); }
    .start-cue .sc-line b { color: var(--fg); }
    .start-cue button { cursor: pointer; display: inline-flex; align-items: center; gap: calc(var(--u)*.8); margin-top: calc(var(--u)*.2);
      padding: calc(var(--u)*.65) calc(var(--u)*1.6); border-radius: 99px; border: 2px solid #1a120c; background: var(--accent); color: #1a120c;
      font: 800 calc(var(--u)*1.35) var(--font-display); letter-spacing: -.01em; transition: transform .15s; }
    .start-cue button:hover { transform: scale(1.04); }
    .start-cue kbd { font: 700 calc(var(--u)*1.05) var(--font-mono); padding: 0 calc(var(--u)*.45); border-radius: calc(var(--u)*.35); border: 1.5px solid #1a120c; }
  `;
  document.head.append(css);
}

export function startCue(ctx, { x, y, w = 440, line = '' }) {
  style();
  const u = (v) => `calc(var(--u)*${v / 16})`;
  const el = document.createElement('div');
  el.className = 'start-cue';
  el.dataset.unit = '';
  el.style.cssText = `left:${u(x)};top:${u(y)};width:${u(w)}`;
  el.innerHTML = `<p class="sc-eye"><i></i>Venter på start</p>${line ? `<p class="sc-line">${line}</p>` : ''}
    <button type="button" data-interactive>Start runden <kbd>→</kbd></button>`;
  el.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); ctx.deck?.next?.(); });
  ctx.el.appendChild(el);
  el.animate([{ opacity: 0, transform: 'translate(-50%, 10px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 500, delay: 600, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
  return {
    el,
    hide() {
      if (!el.isConnected) return;
      const a = el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, 10px)' }], { duration: 300, fill: 'forwards' });
      a.onfinish = () => el.remove();
    },
  };
}
