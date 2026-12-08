import { remoteBridge } from './remote.js';
import { createZoom } from './zoom.js';
import { phoneView } from './phone-view.js';
import { createPause } from './pause.js';
import { relaySend, roomCue, relayState, relayToast } from './relay.js';
import { spotlightTV } from './spotlight.js';
import { lift } from './carry.js';
import * as THREE from 'three';
import gsap from 'gsap';
import { createStage } from './stage.js';
import { createSync } from './sync.js';
import { focus as focusOn, dimOnly } from './draw.js';
import * as shapes from './shapes.js';
import * as fx from './fx.js';
import { audit, auditMid, auditMotion, findOverlaps } from './audit.js';

/*
  Slide lifecycle (see src/slides/_template.js):
    def.create(ctx) -> instance
    instance.enter({ step, dir })   render cumulative state up to `step`
    instance.step(step, dir)        advance/rewind one build step
    instance.leave({ dir })         optional; may return a Promise
    instance.dispose()              optional
  Tweens made through ctx.track()/ctx.tl() and ticks made with ctx.tick()
  are cleaned up automatically.
*/

export async function start(defs, role, theme) {
  const FONTS = [
    `${theme.display.weight} 100px "${theme.display.family}"`,
    `400 100px "${theme.display.family}"`,
    `500 100px "${theme.mono}"`,
  ];
  // the phones' copy (?view=phone) runs like a preview (light, sends nothing) but keeps the zoom-out
  const preview = role === 'preview' || role === 'phone';
  const app = document.getElementById('app');
  app.innerHTML = `
    <canvas class="stage"></canvas>
    <div class="backdrop"></div>
    <div class="deco">
      <i class="crop tl"></i><i class="crop tr"></i><i class="crop bl"></i><i class="crop br"></i>
      <div class="title-block">
        <div class="tb-room"><i></i><span>Ta frem<b>telefonen</b></span></div>
        <div>Tegning<b class="tb-title"></b></div>
        <div class="tb-sheet">Ark<b class="tb-n"></b></div>
        <div class="tb-step">Steg<b class="tb-dots"></b></div>
      </div>
    </div>
    <div class="slides"></div>
    <div class="hud-progress"><i></i></div>
    <div class="jump"></div>
    <div class="blackout"></div>
    <nav class="overview"></nav>`;

  await Promise.race([
    Promise.all(FONTS.map((f) => document.fonts.load(f))).catch(() => {}),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

  const stage = createStage(app.querySelector('canvas'), { preview, phone: role === 'phone', theme });
  stage.particles.set(shapes.nebula(stage));

  const sync = preview ? null : createSync();
  const deck = new Deck(defs, { stage, layer: app.querySelector('.slides'), preview, sync });
  gsap.ticker.add(() => deck.tickProgress());
  window.deck = deck; // handy from the devtools console
  deck.audit = (opts) => audit(deck, opts);
  deck.auditMid = (opts) => auditMid(deck, opts);
  deck.auditMotion = (opts) => auditMotion(deck, opts);
  deck.overlaps = () => findOverlaps(deck.current.el);

  const fromHash = () => {
    const [, id, step] = location.hash.match(/^#\/([^/]+)(?:\/(\d+))?/) || [];
    const i = defs.findIndex((d) => d.id === id);
    return { index: i < 0 ? 0 : i, step: Number(step) || 0 };
  };
  const h = fromHash();
  deck.go(h.index, h.step, { dir: 1 });

  if (role === 'phone') {
    deck.zoom = createZoom(deck, stage);
    phoneView(deck);
    return;
  }
  if (preview) {
    window.addEventListener('hashchange', () => { const s = fromHash(); deck.go(s.index, s.step); });
    return;
  }

  buildOverview(deck, app.querySelector('.overview'));
  deck.zoom = createZoom(deck, stage); // zoom-out: Z / Shift+Z / O / Esc
  deck.pause = createPause(deck, { makeCtx, layer: app.querySelector('.slides'), sync }); // the break: K
  relaySend({ type: 'deck-boot' }); // a fresh page: the relay ends the games the old page ran, and any pause
  spotlightTV(app.querySelector('.slides')); // the console's spotlight: a name, large, over the slide
  bindKeys(deck, app);
  // a console command, from the presenter console (BroadcastChannel) or the speaker's phone (the relay)
  const command = (m) => {
    const z = deck.zoom;
    // the break: the console's pause controls; while paused, next/prev drive the pause (the arena)
    // a key from the phone's Taster sheet: the slide's own (R, S) or a reset (X, C, V, N), as if pressed here
    if (m.action === 'key') { if (m.k) window.dispatchEvent(new KeyboardEvent('keydown', { key: String(m.k) })); return; }
    if (m.action === 'pause') { deck.pause.toggle(); return; }
    if (m.action === 'pause-min') { deck.pause.setMinutes(Number(m.min) || 0); return; }
    if (m.action === 'phones-sync') { deck.syncPhones(); return; }
    if (m.action === 'pause-arena') { deck.pause.game(m.game || 'arena'); return; }
    if (deck.pause.on && (m.action === 'next' || m.action === 'prev')) { if (m.action === 'next') deck.pause.next(); return; }
    if (deck.pause.on && m.action !== 'black') return;
    if (m.action === 'next') { if (!z.key({ key: 'ArrowRight' })) deck.next(); }
    if (m.action === 'prev') { if (!z.key({ key: 'ArrowLeft' })) deck.prev(); }
    if (m.action === 'goto') z.open(m.index, m.step ?? 0);
    if (m.action === 'black') deck.toggleBlack();
    if (m.action === 'overview') z.toggle(2);
    if (m.action === 'zoom-out') z.out();
    if (m.action === 'zoom-in') z.in();
    if (m.action === 'zoom-section') z.toggle(2);
    if (m.action === 'zoom-close') z.close();
  };
  sync.on((m) => {
    if (m.type === 'hello') { deck.emit(); sync.send({ type: 'pause', ...deck.pause.state() }); }
    if (m.type === 'cmd') command(m);
  });
  deck.remote = remoteBridge(deck, command); // the speaker's phone console (src/engine/remote.js)
  deck.remote.pause(deck.pause.state());
}

const HANDOVER = 0.32; // seconds: the old slide leaves, then the new one starts
// Each section has its own small camera angle in the particle world (the 16:9 frame stays put, so
// only the space around it shifts): moving between sections feels like travelling, while the
// slides inside a section stay still. Offsets from the default camera ([0, 0, 14] → [0, 0, 0]).
const MOODS = {
  start: { pos: [0, 0, 0], look: [0, 0, 0] },
  0: { pos: [-1.4, 0.6, 0], look: [-0.5, 0.3, 0] },      // Idé
  1: { pos: [1.2, 1.4, 0.8], look: [0.4, 0.6, 0] },      // Plan: a little higher, cooler
  2: { pos: [-1.8, -0.7, -0.6], look: [-0.6, -0.3, 0] }, // Bygg
  3: { pos: [0.8, -1.1, -1.4], look: [0.3, -0.4, 0] },   // Kvalitet: tighter
  4: { pos: [0, 0.5, 2.2], look: [0, 0.2, 0] },          // Lansering: wider
  Arbeidsflyt: { pos: [2, 0.2, 0.6], look: [0.7, 0, 0] },
  'Bak kulissene': { pos: [-2, 0.9, 0.4], look: [-0.7, 0.4, 0] },
  'Ekte prosjekter': { pos: [0, -0.9, 1.4], look: [0, -0.3, 0] },
  Avslutning: { pos: [0, 0.4, 1.8], look: [0, 0.2, 0] },          // wide and calm
};

class Deck {
  constructor(defs, { stage, layer, preview, sync }) {
    Object.assign(this, { defs, stage, layer, preview, sync });
    this.index = -1;
    this.step = 0;
    this.current = null;
    this.black = false;
  }

  stepsOf(i) { return Math.max(1, this.defs[i]?.steps ?? 1); }

  /*
    Step progress: how far the current build step's animation has played, so the
    presenter can tell when to click. Slides using D.stepper report their timeline;
    anything else counts as done. Shown as dots in the title block and in the console.
  */
  trackStep(tl) { this.stepTl = tl; }
  stepProgress() {
    const t = this.stepTl;
    if (!t || this.instant) return 1;
    return t.totalDuration() ? Math.min(1, t.progress()) : 1;
  }
  tickProgress() {
    const p = this.stepProgress();
    const done = p >= 0.999;
    if (done) this.showHelp(true);
    const cur = document.querySelector('.tb-dots i.cur');
    if (cur) {
      cur.style.setProperty('--p', p.toFixed(3));
      cur.classList.toggle('ready', done);
    }
    if (this.sync && (Math.abs(p - (this._sentP ?? -1)) > 0.03 || done !== this._sentDone)) {
      this._sentP = p; this._sentDone = done;
      this.sync.send({ type: 'progress', p, done });
    }
    this.remote?.progress(p, done);
  }

  next() {
    if (this.step < this.stepsOf(this.index) - 1) this.go(this.index, this.step + 1);
    else if (this.index < this.defs.length - 1) {
      // into a divider: travel there through the map of the whole talk (audience window only)
      // (rejoin opens part 2 before its divider, so the trip goes into rejoin, not out of it)
      const nd = this.defs[this.index + 1];
      const into = nd.travel || (/^(kap|del)-/.test(nd.id) && !this.defs[this.index].travel);
      if (into && !this.preview && !this.instant && this.zoom && !this.zoom.level && this.zoom.travel(this.index + 1)) return;
      this.go(this.index + 1, 0);
    }
  }

  prev() {
    if (this.step > 0) this.go(this.index, this.step - 1);
    else if (this.index > 0) this.go(this.index - 1, this.stepsOf(this.index - 1) - 1);
  }

  // swap: the old slide is removed at once and the new one starts without the handover (used by
  // the zoom-out, where the old slide must not flash up on the way into another one)
  // "update phones" (U, or the console's button): the current step is entered again (earlier steps
  // silently, this one live and jumped to its end), between sync-start and sync-end. The relay keeps
  // an activity this slide opened (votes and all, also from an earlier step) and closes any other.
  // Then every phone reloads.
  // While paused only the pause is sent again.
  syncPhones() {
    if (this.preview) return;
    relaySend({ type: 'sync-start' });
    if (this.pause?.on) { this.pause.resend(); relaySend({ type: 'sync-end', keep: true }); }
    else {
      const i = this.index, st = this.step;
      this.index = -1; // so go() enters the slide again instead of returning early
      this.resync = true;
      this.go(i, st, { dir: 1, swap: true });
      this.resync = false;
      setTimeout(() => relaySend({ type: 'sync-end' }), 1500);
    }
    relayToast(relayState.connected ? 'Telefonene oppdateres' : 'Telefonene oppdateres (når koblingen er oppe)');
  }

  go(index, step = 0, { dir, swap = false } = {}) {
    index = Math.max(0, Math.min(this.defs.length - 1, index));
    step = Math.max(0, Math.min(this.stepsOf(index) - 1, step));

    if (index === this.index) {
      this._pending?.(); // the slide was still waiting for the old one to leave: start it now
      if (step === this.step) return;
      const d = step > this.step ? 1 : -1;
      // Jumping several steps (e.g. from the console) replays one at a time.
      this.stepTl = null;
      this.current.el.classList.toggle('settled', step > 0);
      while (this.step !== step) {
        this.step += d;
        this.current.inst.step?.(this.step, d);
      }
      this.setHelp();
      this.emit();
      return;
    }

    dir ??= index > this.index ? 1 : -1;
    this._pending = null;
    const handover = !!this.current && !swap;
    // objects that survive the cut (carry.js): copied before the old slide drifts out
    this._carry?.drop();
    this._carry = handover && !this.instant && dir === 1 && step === 0 ? lift(this.current.el, this.layer) : null;
    const carry = this._carry;
    if (this.current) {
      if (swap) { const s = this.current; s.ctx._dispose(); s.inst.dispose?.(); s.el.remove(); }
      else this.retire(this.current, dir);
    }

    const def = this.defs[index];
    const el = document.createElement('section');
    el.className = `slide slide-${def.id}`;
    this.layer.appendChild(el);

    this.stepTl = null;
    const ctx = makeCtx({ el, stage: this.stage, deck: this, preview: this.preview });
    const inst = def.create?.(ctx) ?? {};
    // help line: one short sentence per step, under the scene (def.help[step])
    const help = document.createElement('p');
    help.className = def.helpAt === 'top' ? 'help top' : 'help';
    el.appendChild(help);
    this.current = { def, inst, el, ctx, help };
    this.index = index;
    this.step = step;
    el.classList.toggle('settled', step > 0);
    this.emit();

    const tipHtml = def.pocket ? el.querySelector('.tip')?.innerHTML : null; // before enter: its text effects split the markup
    // The handover: the old slide leaves first, then the new one starts, so two layouts never
    // sit on top of each other. The journey marker stays put and moves its light.
    this.marker(def);
    this.stage.mood = MOODS[def.stage ?? def.part ?? def.mood ?? 'start'] || MOODS.start;
    const enter = () => {
      if (inst.enter) inst.enter({ step: this.step === step ? step : this.step, dir });
      else gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.8 });
    };
    const start = () => {
      this._pending = null;
      if (this.current?.el !== el) return;
      el.style.visibility = '';
      enter();
      this.setHelp(); // after enter, so it can wait for the step's animation
    };
    // Carrying: the new slide enters at once, hidden and with its step paused, so the carried
    // objects can find their match before anything is painted; it shows after the handover.
    if (carry) { el.style.visibility = 'hidden'; enter(); }
    if (carry && carry.match(el)) {
      const tl = this.stepTl;
      tl?.pause();
      const reveal = () => {
        this._pending = null;
        if (this.current?.el !== el) return;
        el.style.visibility = '';
        tl?.resume();
        if (this._carry === carry) { this._carry = null; carry.land(); }
        this.setHelp();
      };
      this._pending = reveal;
      gsap.delayedCall(HANDOVER, () => { if (this._pending === reveal) reveal(); });
    } else if (carry) {
      // entered already, nothing to carry: an ordinary handover from here
      this._carry = null;
      const tl = this.stepTl;
      tl?.pause();
      const reveal = () => { this._pending = null; if (this.current?.el !== el) return; el.style.visibility = ''; tl?.resume(); this.setHelp(); };
      this._pending = reveal;
      gsap.delayedCall(HANDOVER, () => { if (this._pending === reveal) reveal(); });
    } else if (handover && !this.instant) {
      el.style.visibility = 'hidden';
      this._pending = start;
      gsap.delayedCall(HANDOVER, () => { if (this._pending === start) start(); });
    } else start();
    this.pocket(def, tipHtml, index);
    // the phones show which sheet the talk is on (dimmed, under "look at the screen")
    if (!this.preview && !this.instant) {
      const part = def.stage !== undefined ? ['Idé', 'Plan', 'Bygg', 'Kvalitet', 'Lansering'][def.stage] : def.part || '';
      relaySend({ type: 'sheet', n: index + 1, total: this.defs.length, part, title: def.title || '' });
    }
    if (!def.room) roomCue(false);
  }

  // A slide with def.pocket sends its tip to the phones, which collect them into a list the
  // audience takes home. Only the audience window sends (relaySend skips previews), and not in
  // audit runs. The relay keeps one entry per slide, so going back and forth adds nothing.
  pocket(def, html, index) {
    if (!def.pocket || !html || this.preview || this.instant) return;
    const h = document.createElement('div');
    h.innerHTML = html;
    const text = html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const em = h.querySelector('em')?.textContent.trim() || '';
    const part = def.stage !== undefined ? ['Idé', 'Plan', 'Bygg', 'Kvalitet', 'Lansering'][def.stage] : def.part || '';
    relaySend({ type: 'tip', id: def.id, n: index + 1, total: this.defs.length, part, text, em });
  }

  // The help line waits until the step's animation has played: action first, words after.
  setHelp() {
    const c = this.current;
    if (!c?.help) return;
    const text = c.def.help?.[this.step] ?? '';
    gsap.killTweensOf(c.help);
    c.help.textContent = text;
    c.help.dataset.shown = '';
    gsap.set(c.help, { opacity: 0, y: 6 });
    if (this.instant || this.stepProgress() >= 0.999) this.showHelp(false);
  }
  showHelp(animate = true) {
    const h = this.current?.help;
    if (!h || h.dataset.shown || !h.textContent) return;
    h.dataset.shown = '1';
    if (animate) gsap.to(h, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' });
    else gsap.set(h, { opacity: 1, y: 0 });
  }

  retire(s, dir) {
    if (this.instant) { s.ctx._dispose(); s.inst.dispose?.(); s.el.remove(); return; }
    s.el.style.pointerEvents = 'none';
    s.el.style.zIndex = 0;
    const leave = Promise.resolve(s.inst.leave?.({ dir }));
    const timeout = new Promise((r) => setTimeout(r, 2500));
    Promise.race([leave, timeout]).then(() =>
      gsap.to(s.el, {
        opacity: 0, x: -24 * dir, duration: HANDOVER, ease: 'power2.in',
        onComplete: () => {
          s.ctx._dispose();
          s.inst.dispose?.();
          s.el.remove();
        },
      }));
  }

  // The journey marker (top right), one for the whole deck: Idé — Plan — Bygg — Kvalitet —
  // Lansering while on the journey, the part's name after it, nothing on the dividers. Within the
  // journey the light moves along to the current stage instead of the marker blinking.
  marker(def) {
    if (!this.journeyEl) {
      const j = document.createElement('div');
      j.className = 'journey deck-journey';
      j.innerHTML = '<div class="jr-inner"></div><b class="jr-bar"></b>';
      this.layer.appendChild(j);
      this.journeyEl = j;
    }
    const j = this.journeyEl, inner = j.querySelector('.jr-inner'), bar = j.querySelector('.jr-bar');
    const mode = def.stage !== undefined && !def.id.startsWith('kap-') ? 'stage' : def.part ? `part:${def.part}` : 'none';
    const place = () => {
      const cur = inner.querySelector('.cur');
      if (!cur) { gsap.set(bar, { opacity: 0 }); return; }
      const jb = j.getBoundingClientRect(), cb = cur.getBoundingClientRect(), f = jb.width ? j.offsetWidth / jb.width : 1;
      return { x: (cb.left - jb.left) * f, w: cb.width * f };
    };
    const NAMES = ['Idé', 'Plan', 'Bygg', 'Kvalitet', 'Lansering'];
    if (mode === 'stage' && this.journeyMode === 'stage') {
      // same journey, next stage: the classes change (colours ease in CSS) and the bar slides
      [...inner.querySelectorAll('span')].forEach((sp, k) => { sp.className = k < def.stage ? 'past' : k === def.stage ? 'cur' : ''; });
      const p = place();
      if (p) gsap.to(bar, { x: p.x, width: p.w, opacity: 1, duration: 0.7, ease: 'power3.inOut' });
      return;
    }
    if (mode === this.journeyMode) return;
    this.journeyMode = mode;
    // a tween left over from a quick click (the bar sliding, a delayed fade-in) must not bring the
    // underline back on a slide without stages
    gsap.killTweensOf([j, bar]);
    const fill = () => {
      if (mode === 'stage') inner.innerHTML = NAMES.map((n, k) => `<span class="${k < def.stage ? 'past' : k === def.stage ? 'cur' : ''}">${n}</span>`).join('<i></i>');
      else if (mode.startsWith('part:')) inner.innerHTML = `<span class="cur">${def.part}</span>`;
      else inner.innerHTML = '';
      const p = place();
      if (p && mode === 'stage') gsap.set(bar, { x: p.x, width: p.w, opacity: 1 });
      else gsap.set(bar, { width: 0, opacity: 0 });
    };
    if (mode !== 'stage') gsap.set(bar, { opacity: 0 });
    if (this.instant) { fill(); gsap.set(j, { opacity: mode === 'none' ? 0 : 1 }); return; }
    gsap.to(j, { opacity: 0, duration: 0.25, onComplete: () => { fill(); if (mode !== 'none') gsap.to(j, { opacity: 1, duration: 0.45, delay: HANDOVER * 0.6 }); } });
  }

  // From the Q&A: show the sheet a question was asked during, as it stands finished, without its
  // room activity starting again (instant: no relay sends, no replays); a chip and Esc go back.
  visit(i) {
    if (i < 0 || i >= this.defs.length || this.zoom?.level) return;
    if (!this.returnTo) this.returnTo = { index: this.index, step: this.step };
    this.instant = true;
    this.go(i, this.stepsOf(i) - 1, { dir: 1 });
    this.instant = false;
    this.visitChip(true);
  }
  back() {
    const r = this.returnTo;
    if (!r) return false;
    this.returnTo = null;
    this.visitChip(false);
    this.instant = true;
    this.go(r.index, r.step, { dir: -1 });
    this.instant = false;
    return true;
  }
  visitChip(on) {
    if (!this.chipEl) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'visit-back';
      c.textContent = '← Spørsmålene (Esc)';
      c.addEventListener('click', () => this.back());
      this.layer.parentNode.appendChild(c);
      this.chipEl = c;
    }
    this.chipEl.classList.toggle('on', on);
  }

  toggleBlack() {
    this.black = !this.black;
    document.body.classList.toggle('black', this.black);
    this.emit();
  }

  emit() {
    const total = this.defs.length;
    const bar = document.querySelector('.hud-progress i');
    if (bar) {
      const frac = (this.index + (this.step + 1) / this.stepsOf(this.index)) / total;
      bar.style.width = `${frac * 100}%`;
    }
    const tbTitle = document.querySelector('.tb-title');
    if (tbTitle) {
      tbTitle.textContent = this.defs[this.index]?.title ?? '';
      document.querySelector('.tb-n').textContent = `${String(this.index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      const n = this.stepsOf(this.index);
      document.querySelector('.tb-dots').innerHTML = Array.from({ length: n }, (_, k) =>
        `<i class="${k < this.step ? 'past' : k === this.step ? 'cur' : ''}"></i>`).join('');
      this.tickProgress();
    }
    if (this.preview) return;
    const id = this.defs[this.index]?.id;
    history.replaceState(null, '', `#/${id}/${this.step}`);
    document.querySelectorAll('.overview button').forEach((b, i) => b.classList.toggle('current', i === this.index));
    this.sync?.send({ type: 'state', index: this.index, step: this.step, id, steps: this.stepsOf(this.index), total, black: this.black });
    this.remote?.emit();
  }
}

function makeCtx({ el, stage, deck, preview }) {
  const tracked = [];
  const unticks = [];
  const ctx = {
    el, stage, deck, preview, gsap, THREE, shapes, fx,
    $: (sel) => el.querySelector(sel),
    $$: (sel) => [...el.querySelectorAll(sel)],
    /** Track a tween/timeline so it's killed when the slide is disposed. */
    track(t) { tracked.push(t); return t; },
    tl(opts) { return ctx.track(gsap.timeline(opts)); },
    /** Put one thing in focus for this step; see draw.js focus(). */
    focus(tl, nodes, at) { focusOn(ctx, tl, nodes, at); },
    /** Dim exactly these nodes (inverse of focus). */
    dim(tl, nodes, at) { dimOnly(ctx, tl, nodes, at); },
    /** Per-frame callback for this slide's lifetime. */
    tick(fn) { unticks.push(stage.tick(fn)); },
    _dispose() {
      tracked.forEach((t) => t.kill?.());
      unticks.forEach((u) => u());
    },
  };
  return ctx;
}

/* ---------------------------------------------------------------- */

function buildOverview(deck, nav) {
  nav.innerHTML = deck.defs.map((d, i) =>
    `<button data-i="${i}"><span class="n">${String(i + 1).padStart(2, '0')}${d.section ? ` · ${d.section}` : ''}</span><span class="t">${d.title ?? d.id}</span></button>`).join('');
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    deck.go(Number(b.dataset.i), 0);
    toggleOverview(deck, false);
  });
}

function toggleOverview(deck, force) {
  const open = document.body.classList.toggle('overview-open', force);
  if (open) document.querySelector('.overview button.current')?.scrollIntoView({ block: 'center' });
}

/*
  Open the presenter console on the other screen (the laptop) when the audience window is on
  the TV. Uses Chrome's window-management permission (asked once); without it, or in a browser
  that lacks it, the console opens where the browser puts it. From a fullscreen window macOS
  would otherwise open it in the same fullscreen space, on top of the audience view.
*/
async function openPresenter(hint) {
  const url = `${location.pathname}?presenter${location.hash}`;
  let features = 'popup,width=1440,height=900';
  try {
    if ('getScreenDetails' in window) {
      const sd = await window.getScreenDetails();
      const here = sd.currentScreen;
      const same = (s) => s.availLeft === here.availLeft && s.availTop === here.availTop;
      const others = sd.screens.filter((s) => !same(s));
      const target = others.find((s) => s.isInternal) || others[0];
      if (target) features = `popup,left=${target.availLeft},top=${target.availTop},width=${target.availWidth},height=${target.availHeight}`;
    }
  } catch { /* permission denied or unsupported: default placement */ }
  const w = window.open(url, 'presenter', features);
  if (!w) {
    // the permission prompt can use up the key press; the second press opens it
    hint.textContent = 'Trykk P igjen';
    hint.classList.add('on');
    setTimeout(() => hint.classList.remove('on'), 2500);
  }
}

function bindKeys(deck, app) {
  let digits = '';
  const jump = app.querySelector('.jump');
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    // the break (K): while it is on, it takes the keys it needs and keeps the talk where it is
    if (deck.pause?.key(e)) { e.preventDefault(); return; }
    if (deck.pause?.on && !['b', 'B', '.', 'f', 'F', 'p', 'P', 'h', 'H', 'u', 'U'].includes(k)) return;
    if (/^\d$/.test(k)) { digits += k; jump.textContent = `→ ${digits}`; jump.classList.add('on'); return; }
    if (k === 'Enter' && digits && !deck.zoom?.level) {
      deck.go(Number(digits) - 1, 0);
      digits = ''; jump.classList.remove('on');
      return;
    }
    digits = ''; jump.classList.remove('on');
    // zoomed out: arrows move between panels, Enter opens one, Esc goes back
    if (deck.zoom?.key(e)) { e.preventDefault(); return; }

    switch (k) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ':
        e.preventDefault(); deck.next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp':
        e.preventDefault(); deck.prev(); break;
      case 'Home': deck.go(0, 0); break;
      case 'End': deck.go(deck.defs.length - 1, 0); break;
      case 'z': deck.zoom.out(); break;      // zoom out to the whole talk
      case 'Z': deck.zoom.in(); break;       // Shift+Z: back to the slide
      case 'o': case 'O': deck.zoom.toggle(2); break;
      case 'Escape': if (deck.back()) break; deck.zoom.close(); toggleOverview(deck, false); break;
      case 'b': case 'B': case '.': deck.toggleBlack(); break;
      case 'h': case 'H': document.body.classList.toggle('hud-off'); break;
      case 'u': case 'U': deck.syncPhones(); break; // update phones: they reload and match this step
      case 'f': case 'F':
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen();
        break;
      case 'p': case 'P':
        openPresenter(jump);
        break;
    }
  });
}
