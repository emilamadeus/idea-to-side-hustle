import gsap from 'gsap';

/*
  Objects that survive the cut. A drawn object tagged data-carry="<key>" (the chat phone, the
  Claude Code window) does not leave with its slide when the next slide has an object with the same
  key: it holds still while the rest of the old slide drifts out, then glides and resizes to where
  the new one sits, and hands over to it. The new slide's own entrance for that object is skipped,
  so it is simply there. Its content (messages, sessions) is the new slide's own.

    const c = lift(oldSlide.el, layer)   before the old slide retires: copies every carry object into
                                         an overlay at its exact place
    c.land(newSlide.el)                  after the new slide has entered: flies each copy to its match
                                         (or fades it out when there is none) and removes the overlay

  Only SVG objects inside the slides' 1600 × 900 drawing (D.stage), so both ends share one
  coordinate system. Forward steps only; audits (deck.instant) never carry.
*/

const NS = 'http://www.w3.org/2000/svg';
const FLY = 0.62;

// the object's own coordinate system in its drawing's units, and its box there: the box of its
// body (data-body: a phone's frame, not the messages scrolled out of view) when it has one
function frame(el) {
  const svg = el.ownerSVGElement;
  const toRoot = (n) => svg.getScreenCTM().inverse().multiply(n.getScreenCTM());
  const m = toRoot(el);
  const body = el.querySelector('[data-body]') || el;
  const bm = toRoot(body);
  const b = body.getBBox();
  const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
    .map(([x, y]) => new DOMPoint(x, y).matrixTransform(bm));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const box = { x: Math.min(...xs), y: Math.min(...ys) };
  box.w = Math.max(...xs) - box.x;
  box.h = Math.max(...ys) - box.y;
  return { m, box };
}

// how see-through the object is right now (its own and its groups' opacity)
function alphaOf(el) {
  let a = 1;
  for (let n = el; n && n.tagName !== 'svg'; n = n.parentNode) a *= parseFloat(getComputedStyle(n).opacity || 1);
  return a;
}

// a copy with its own ids, so its clip paths don't point into the slide that is leaving
function copy(el) {
  const c = el.cloneNode(true);
  const ids = {};
  c.querySelectorAll('[id]').forEach((n) => { const id = `${n.id}-cy${Math.random().toString(36).slice(2, 6)}`; ids[n.id] = id; n.id = id; });
  if (Object.keys(ids).length) {
    c.querySelectorAll('*').forEach((n) => ['clip-path', 'mask', 'fill', 'filter'].forEach((a) => {
      const v = n.getAttribute(a);
      const hit = v && v.match(/url\(#([^)]+)\)/);
      if (hit && ids[hit[1]]) n.setAttribute(a, `url(#${ids[hit[1]]})`);
    }));
  }
  c.removeAttribute('transform');
  c.style.transform = '';
  c.style.opacity = '';
  c.removeAttribute('opacity');
  c.removeAttribute('data-carry');
  return c;
}

// the new slide's entrance for a carried object (fade or slide in during its first second) is
// dropped: the object arrives by flight instead
function skipEntrance(el) {
  gsap.getTweensOf(el).forEach((t) => {
    const v = t.vars || {};
    const entering = 'opacity' in v || 'x' in v || 'y' in v || 'autoAlpha' in v;
    if (entering && t.startTime() < 1.5) t.kill();
  });
  gsap.set(el, { opacity: 1, x: 0, y: 0 });
}

export function lift(oldEl, layer) {
  const found = [...oldEl.querySelectorAll('svg.draw [data-carry]')].filter((n) => n.ownerSVGElement && alphaOf(n) > 0.05);
  if (!found.length) return null;
  const host = document.createElement('section');
  host.className = 'slide carry-layer';
  host.style.cssText = 'pointer-events:none;z-index:5';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1600 900');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('class', 'draw full');
  host.appendChild(svg);
  layer.appendChild(host);
  const items = found.map((n) => {
    const { m, box } = frame(n);
    const outer = document.createElementNS(NS, 'g');
    const inner = document.createElementNS(NS, 'g');
    inner.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
    inner.appendChild(copy(n));
    outer.appendChild(inner);
    outer.style.opacity = alphaOf(n);
    svg.appendChild(outer);
    n.style.visibility = 'hidden'; // the copy covers it while its slide drifts out
    return { key: n.dataset.carry, outer, box, used: false };
  });

  return {
    land(newEl) {
      const targets = [...newEl.querySelectorAll('svg.draw [data-carry]')];
      let left = items.length;
      const done = () => { if (--left <= 0) host.remove(); };
      items.forEach((it) => {
        const t = targets.find((n) => n.dataset.carry === it.key && !n.__carried);
        if (!t) {
          gsap.to(it.outer, { opacity: 0, duration: 0.25, onComplete: done });
          return;
        }
        t.__carried = true;
        skipEntrance(t);
        const to = frame(t).box, from = it.box;
        t.style.visibility = 'hidden';
        const cx0 = from.x + from.w / 2, cy0 = from.y + from.h / 2;
        const cx1 = to.x + to.w / 2, cy1 = to.y + to.h / 2;
        const sx = to.w / from.w, sy = to.h / from.h;
        const p = { v: 0 };
        const set = () => {
          const k = p.v;
          const x = cx0 + (cx1 - cx0) * k, y = cy0 + (cy1 - cy0) * k;
          it.outer.setAttribute('transform', `translate(${x} ${y}) scale(${1 + (sx - 1) * k} ${1 + (sy - 1) * k}) translate(${-cx0} ${-cy0})`);
        };
        const still = Math.hypot(cx1 - cx0, cy1 - cy0) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01;
        const tl = gsap.timeline({ onComplete: done });
        if (!still) tl.to(p, { v: 1, duration: FLY, ease: 'power3.inOut', onUpdate: set });
        // hand over: the new object shows under the copy, the copy fades away
        tl.call(() => { t.style.visibility = ''; });
        tl.to(it.outer, { opacity: 0, duration: 0.3, ease: 'power1.in' });
      });
    },
    drop() { host.remove(); },
  };
}
