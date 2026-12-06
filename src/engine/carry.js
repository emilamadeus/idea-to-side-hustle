import gsap from 'gsap';

/*
  Objects that survive the cut. A drawn object tagged data-carry="<key>" (the chat phone, the
  Claude Code window) does not leave with its slide when the next slide has an object with the same
  key: it holds still while the rest of the old slide drifts out, then glides and resizes to where
  the new one sits, and hands over to it. The new slide's own entrance for that object is skipped,
  so it is simply there. Its content (messages, sessions) is the new slide's own.

    const c = lift(oldSlide.el, layer)   before the old slide retires: copies every carry object into
                                         an overlay at its exact place
    c.match(newSlide.el)                 right after the new slide has entered (hidden, its timeline
                                         paused): pairs each copy with its match; a copy without one is
                                         dropped at once, so its object leaves with its slide as usual
    c.land()                             when the new slide shows: flies each copy to its match and
                                         hands over, then removes the overlay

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

// a copy with its own ids, so its clip paths don't point into the slide that is leaving; the
// gradients and filters it borrows from its drawing's <defs> (props' paint) come along too, since
// the old drawing is removed while the copy is still flying
const URL_RE = /url\(["']?#([^)"']+)["']?\)/g;
function copy(el, defs) {
  const c = el.cloneNode(true);
  const ids = {};
  c.querySelectorAll('[id]').forEach((n) => { const id = `${n.id}-cy${Math.random().toString(36).slice(2, 6)}`; ids[n.id] = id; n.id = id; });
  const borrow = (ref) => {
    if (ids[ref]) return ids[ref];
    const src = document.getElementById(ref);
    if (!src || !defs) return null;
    const d = src.cloneNode(true);
    d.id = `${ref}-cy${Math.random().toString(36).slice(2, 6)}`;
    defs.appendChild(d);
    return (ids[ref] = d.id);
  };
  const remap = (v) => v.replace(URL_RE, (m, ref) => { const id = borrow(ref); return id ? `url(#${id})` : m; });
  [c, ...c.querySelectorAll('*')].forEach((n) => ['clip-path', 'mask', 'fill', 'stroke', 'filter', 'style'].forEach((a) => {
    const v = n.getAttribute(a);
    if (v && v.includes('url(')) n.setAttribute(a, remap(v));
  }));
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
  const defs = document.createElementNS(NS, 'defs');
  svg.appendChild(defs);
  host.appendChild(svg);
  layer.appendChild(host);
  const items = found.map((n) => {
    const { m, box } = frame(n);
    const outer = document.createElementNS(NS, 'g');
    const inner = document.createElementNS(NS, 'g');
    inner.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
    inner.appendChild(copy(n, defs));
    outer.appendChild(inner);
    outer.style.opacity = alphaOf(n);
    svg.appendChild(outer);
    n.style.visibility = 'hidden'; // the copy covers it while its slide drifts out
    return { key: n.dataset.carry, src: n, outer, box };
  });

  let live = items;
  return {
    // pairs each copy with the new slide's object (entered but not shown yet); a copy without a
    // match is dropped at once and its object leaves with its slide as usual. False: nothing carries.
    match(newEl) {
      const targets = [...newEl.querySelectorAll('svg.draw [data-carry]')];
      live = items.filter((it) => {
        it.t = targets.find((n) => n.dataset.carry === it.key && !n.__carried);
        if (it.t) { it.t.__carried = true; skipEntrance(it.t); it.t.style.visibility = 'hidden'; return true; }
        it.src.style.visibility = '';
        it.outer.remove();
        return false;
      });
      if (!live.length) host.remove();
      return live.length > 0;
    },
    land() {
      let left = live.length;
      const done = () => { if (--left <= 0) host.remove(); };
      live.forEach((it) => {
        const t = it.t;
        const to = frame(t).box, from = it.box;
        // a flip object (the attempt badge) keeps its size and is anchored on its left edge: its
        // label changes, so it turns over like a card at the end instead of crossfading
        const flip = t.dataset.carryMode === 'flip';
        const ax0 = flip ? from.x : from.x + from.w / 2, ay0 = from.y + from.h / 2;
        const ax1 = flip ? to.x : to.x + to.w / 2, ay1 = to.y + to.h / 2;
        const sx = flip ? 1 : to.w / from.w, sy = flip ? 1 : to.h / from.h;
        const p = { v: 0 };
        const set = () => {
          const k = p.v;
          const x = ax0 + (ax1 - ax0) * k, y = ay0 + (ay1 - ay0) * k;
          // picked up and set down: it swells a little mid-flight and lands with that settling
          const lift = 1 + 0.035 * Math.sin(Math.PI * Math.min(1, k));
          it.outer.setAttribute('transform', `translate(${x} ${y}) scale(${(1 + (sx - 1) * k) * lift} ${(1 + (sy - 1) * k) * lift}) translate(${-ax0} ${-ay0})`);
        };
        const still = Math.hypot(ax1 - ax0, ay1 - ay0) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01;
        const tl = gsap.timeline({ onComplete: done });
        // moving: glide there; standing still: hold a moment, so the cut is seen to leave it alone
        if (!still) tl.to(p, { v: 1, duration: FLY, ease: 'power3.inOut', onUpdate: set });
        else tl.to({}, { duration: 0.4 });
        if (flip) {
          const cy = to.y + to.h / 2;
          const squash = { v: 1 };
          let base = '';
          tl.to(squash, { v: 0, duration: 0.16, ease: 'power2.in',
            onStart: () => { base = it.outer.getAttribute('transform') || ''; },
            onUpdate: () => it.outer.setAttribute('transform', `translate(0 ${cy}) scale(1 ${squash.v}) translate(0 ${-cy}) ${base}`) });
          tl.call(() => { it.outer.style.opacity = 0; t.style.visibility = ''; gsap.fromTo(t, { scaleY: 0, transformOrigin: '50% 50%' }, { scaleY: 1, duration: 0.42, ease: 'back.out(3.2)' }); });
          return;
        }
        // hand over: the new object shows under the copy, the copy fades away
        tl.call(() => { t.style.visibility = ''; });
        tl.to(it.outer, { opacity: 0, duration: 0.3, ease: 'power1.in' });
      });
    },
    drop() { host.remove(); },
  };
}
