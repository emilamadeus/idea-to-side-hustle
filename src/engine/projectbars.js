import * as D from './draw.js';

/*
  The speaker's fifteen projects as progress bars: the opening shows them (one over the line,
  fourteen just short), part 4 lights the ones it shows in a small copy in a corner, and the ending
  brings the chart back with a sixteenth bar, Ved., that the room carried over the line.

    BARS[k]          { v: how far it got (1 = done), label?: the ones the talk shows later }
    DONE             the index of the one that made it
    LIT              the labelled ones by name, for miniBars({ lit })
    miniBars(parent, x, y, w, { lit, row, bh, labelX })
                     a small copy: thin bars, the finish line, the lit bar in orange with its name
                     to the left (right-aligned at labelX, default x − 12). Returns the group.
*/

export const DONE = 6;
export const BARS = [
  { v: 0.9 }, { v: 0.84 }, { v: 0.94 }, { v: 0.88 }, { v: 0.92 }, { v: 0.86 },
  { v: 1 },
  { v: 0.95 }, { v: 0.83, label: 'Huset' }, { v: 0.9 }, { v: 0.93, label: 'Ønskelista' }, { v: 0.87 },
  { v: 0.91, label: 'Smarthjemmet' }, { v: 0.8, label: 'Spillet' }, { v: 0.96 },
];
export const LIT = Object.fromEntries(BARS.map((b, k) => [b.label, k]).filter(([l]) => l));

export function miniBars(parent, x, y, w, { lit = null, row = 8, bh = 5, labelX = x - 12, note = '' } = {}) {
  const g = D.g(parent, { 'data-unit': '' });
  const k0 = typeof lit === 'string' ? LIT[lit] : lit;
  BARS.forEach((b, k) => {
    const yy = y + k * row, on = k === k0;
    D.el('rect', { x, y: yy, width: w, height: bh, rx: bh / 2, style: 'fill: #0f0a07' }, g);
    D.el('rect', { x, y: yy, width: w * b.v, height: bh, rx: bh / 2, style: `fill: ${on ? 'var(--accent)' : k === DONE ? '#8fe3a2' : '#5a4636'}`, opacity: on || k === DONE ? 1 : 0.7 }, g);
  });
  D.p(g, `M${x + w} ${y - 4} V${y + BARS.length * row}`, '', { style: 'fill: none; stroke: var(--fg)', 'stroke-width': 2, 'stroke-dasharray': '4 4', 'data-bg': '' });
  if (k0 != null) {
    const ty = y + k0 * row + bh / 2 + 5;
    D.text(g, labelX, ty, BARS[k0].label + (note ? ` · ${note}` : ''), 'mbl', { 'text-anchor': 'end', style: 'font: 700 15px var(--font-mono); letter-spacing: .06em; fill: var(--accent)' });
  }
  return g;
}
