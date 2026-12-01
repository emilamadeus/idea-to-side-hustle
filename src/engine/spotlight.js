/*
  The presenter's spotlight on the TV (the console's "Salen" panel → relay → spotlight { p }): a
  large card with the person's name and "har ordet" over the slide for a few seconds. Their phone
  lights up at the same time (ved/public/js/spotlight.js). The audience window only.
*/
import { onRelay } from './relay.js';

const DOT = ['#ff7a2f', '#ffd23f', '#8fe3a2', '#7fd0ff', '#ff6f9c', '#c9a6ff', '#ffb25e', '#9be7b0'];

export function spotlightTV(host) {
  const css = document.createElement('style');
  css.textContent = `
    .spot-tv { position: absolute; left: 50%; top: 50%; z-index: 60; transform: translate(-50%, -50%); pointer-events: none; text-align: center;
      padding: calc(var(--u)*2.4) calc(var(--u)*4.4); border-radius: calc(var(--u)*1.6); background: rgba(22,16,11,.95); border: 3px solid var(--accent-2);
      box-shadow: 0 0 calc(var(--u)*6) rgba(255,210,63,.35), 0 calc(var(--u)*2) calc(var(--u)*5) -1em #000; }
    .spot-tv small { display: flex; align-items: center; justify-content: center; gap: calc(var(--u)*.8); font: 700 calc(var(--u)*1.2) var(--font-mono); letter-spacing: .24em; color: var(--muted); text-transform: uppercase; }
    .spot-tv small i { width: calc(var(--u)*1); height: calc(var(--u)*1); border-radius: 50%; border: 2px solid #1a120c; }
    .spot-tv b { display: block; margin-top: calc(var(--u)*.6); font: 800 calc(var(--u)*7) var(--font-display); letter-spacing: -.04em; line-height: .95; color: var(--fg); }
    .spot-tv span { display: block; margin-top: calc(var(--u)*.8); font: 700 calc(var(--u)*2) var(--font-display); color: var(--accent-2); }
  `;
  document.head.append(css);
  let el = null, t = 0;
  onRelay((m) => {
    if (m.type !== 'spotlight' || !m.p) return;
    el?.remove(); clearTimeout(t);
    el = document.createElement('div');
    el.className = 'spot-tv';
    const name = String(m.p.name || 'Gjest').replace(/[&<>"]/g, '');
    el.innerHTML = `<small><i style="background:${DOT[((m.p.n || 1) - 1) % DOT.length]}"></i>Spotlight</small><b>${name}</b><span>har ordet</span>`;
    host.appendChild(el);
    el.animate([{ opacity: 0, transform: 'translate(-50%, -50%) scale(.86)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }], { duration: 450, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    const mine = el;
    t = setTimeout(() => { mine.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).onfinish = () => mine.remove(); }, 6000);
  });
}
