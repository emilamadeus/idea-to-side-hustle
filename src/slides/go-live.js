import gsap from 'gsap';
import QRCode from 'qrcode';
import * as D from '../engine/draw.js';
import { FILL } from '../engine/props.js';
import { LANDINGS } from '../engine/landings.js';
import { relayState, onRelay } from '../engine/relay.js';
import { liveMap } from '../engine/livemap.js';
import { healCredits } from './heal.js';
import { glow, lit, floor, burst, slam, card3d, goldText } from '../engine/juice.js';

// juice's burst ring is a fromTo that renders at once: hide it until its moment
const hush = (g) => { const r = g?.children?.[1]; if (r) gsap.set(r, { opacity: 0 }); return g; };
const boom = (tl, parent, x, y, at, o) => hush(burst(tl, parent, x, y, at, o));

/*
  Lansering, the jaw drop: the firewood shop goes live for real and the room orders from it.
    0. The finished site on localhost.
    1. Bygget av salen: three cards beside the site credit the room: the design they voted for,
       the price they set (and how many set it), the bugs they found (and who). Then the big
       "Gå live" button.
    2. Live: the address flips to ved.atladeus.com, the shop opens (for real, through the
       relay), the window steps aside and a big QR code appears. "Bestill ved."
    3. A live map of Norway. Every real order lands as a pin on its address (the camera eases
       to frame them all) and as a card in the feed. A small QR stays for latecomers. The order's
       phone gets the SMS from the bug hunt, now on the right day: "Veden kommer i morgen. God jul!"
    4. "Kjør": a route along real roads (OSRM, through the relay) through every address, drawn
       as the truck drives it. Phones get "Bilen er på vei", then "Levert" at their stop,
       where the phone plays the truck unloading their sacks at their door (ved/public/js/deliver.js).
    5. The income: tonight's revenue from the room's own orders counts up over the map.
       From idea to income.

  Live data: a websocket to the relay (ved/src/worker.js) as the deck. URL and key come from
  .env.local (VITE_VED_WS, VITE_VED_KEY, VITE_VED_SITE); without them it stays offline.
  Only the audience window sends commands; preview iframes and audits only listen.
  Keys on this slide: R plays a recorded batch of orders (fallback if the network fails).
  X (empty the shop), C (close it) and V (reset the vote) work on every slide (src/engine/relay.js).

  Layout zones (svg units):
    tip       x 80–540, y 110–240
    step 0–2  browser x 580–1520, y 150–710 · button x 600–920, y 735–795 (from step 1) · pencil note x 950–1230, y 735–800
              · credits (step 1) x 80–520: label y 286, three cards y 310–674, leads to the browser's edge
              (step 1: browser scaled to x 80–550, y 250–530; QR card x 876–1324, y 146–594,
               "Bestill ved." y 680, address y 728)
    step 2–3  feed x 80–520, y 236–640 · small QR x 80–190, y 662–772 · map (DOM) x 580–1520, y 140–780
*/

const WS = import.meta.env.VITE_VED_WS || 'wss://ved.atladeus.com';
const KEY = import.meta.env.VITE_VED_KEY || '';
const SITE = import.meta.env.VITE_VED_SITE || 'https://ved.atladeus.com';
const HOST = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');

// where the truck starts: VITE_VED_DEPOT="lon,lat", else Oslo sentrum
const DEPOT = (import.meta.env.VITE_VED_DEPOT || '10.7522,59.9139').split(',').map(Number);
const FEED_X = 80, FEED_Y = 270, FEED_H = 64, FEED_GAP = 10, FEED_MAX = 5;
// the fallback evening: addresses around the country
const DEMO = [
  ['Thorvald Meyers gate 5', 'Oslo', 59.9227, 10.7590, 'Ingrid'], ['Bryggen 1', 'Bergen', 60.3975, 5.3245, 'Lars'], ['Munkegata 1', 'Trondheim', 63.4305, 10.3951, 'Sofie'],
  ['Torget 1', 'Stavanger', 58.9700, 5.7331, 'Henrik'], ['Bragernes torg 1', 'Drammen', 59.7439, 10.2045, 'Nora'], ['Storgata 1', 'Lillehammer', 61.1153, 10.4662, 'Jonas'],
  ['Markens gate 1', 'Kristiansand', 58.1450, 7.9956, 'Emma'], ['Storgata 1', 'Hamar', 60.7945, 11.0680, 'Ola'], ['Kongens gate 1', 'Ålesund', 62.4723, 6.1549, 'Maja'],
  ['Nygata 1', 'Fredrikstad', 59.2181, 10.9298, 'Sander'], ['Storgata 1', 'Tromsø', 69.6492, 18.9553, 'Tiril'], ['Storgata 1', 'Kongsberg', 59.6682, 9.6497, 'Even'],
  ['Storgata 1', 'Bodø', 67.2804, 14.4049, 'Ida'], ['Storgata 1', 'Gjøvik', 60.7957, 10.6916, 'Mats'],
];
const PRICE = 129; // kr per sack, as on the order page (ved/public/index.html)
const sacks = (n) => `${n} ${n === 1 ? 'sekk' : 'sekker'}`;
const short = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export default {
  id: 'go-live',
  // the phone console's Taster sheet offers these (the same as pressing the key on the MacBook)
  keys: [{ k: 'r', label: 'Spill av opptaket', sub: 'Bestillinger fra en tidligere kveld, hvis nettet svikter' }],
  room: true, // the room takes part from their phones (a badge in the zoom-out)
  title: 'Gå live',
  themed: true, // shows the design the room picked: the zoom-out picture follows it (thumbs/<id>-<theme>.jpg)
  steps: 6,
  notes: [
    'Siden er ferdig, men den ligger bare på min maskin.',
    'Og den er bygget av dere: prisen, designet, feilene.',
    'Live. Ta frem telefonen og bestill ved.',
    'Bestillingene kommer inn. Ekte, fra dere. (R spiller av opptak hvis nettet svikter.)',
    'Bilen kjører. Følg med på telefonen.',
    'Dagens omsetning, fra dere. Fra idé til inntekt.',
  ],

  create(ctx) {
    const { el, stage, shapes, fx } = ctx;
    el.innerHTML = `
      <div class="pin-tl label">Lansering</div>
      <h2 class="tip" style="position:absolute;left:var(--pad);top:calc(var(--u)*7);font-size:calc(var(--u)*3.4)">Fra idé til<br><em>inntekt</em>.</h2>`;
    const tip = ctx.$('.tip');
    const svg = D.stage(el);
    glow(svg, { cx: 1050, cy: 440 });
    const control = !['preview', 'phone'].includes(new URLSearchParams(location.search).get('view'));
    let P = {};
    let step = -1;
    const orders = [];            // every order seen, live or recorded

    // ---- the relay ----
    let ws = null, wsTimer = null, live = false, closed = false;
    const send = (m) => { if (control && !ctx.deck?.instant && ws?.readyState === 1) ws.send(JSON.stringify(m)); };
    function connect() {
      if (!KEY || closed) return;
      try { ws = new WebSocket(`${WS}/api/ws?role=deck&key=${encodeURIComponent(KEY)}`); } catch { return; }
      ws.onopen = () => { live = true; status(); };
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === 'snapshot') { orders.length = 0; m.orders.filter((o) => Number.isFinite(o.lat)).forEach((o) => orders.push(o)); if (step >= 2) redrawOrders(); if (step >= 4) revenue(false); }
        if (m.type === 'order') {
          add(m.order);
          // the SMS from the bug hunt (Kvalitet), now on the right day: the order's own phone gets it
          if (m.order?.id) send({ type: 'notify', ids: [m.order.id], title: 'Ved.', text: 'Veden kommer i morgen. God jul!' });
        }
      };
      ws.onclose = () => { live = false; status(); clearTimeout(wsTimer); if (!closed) wsTimer = setTimeout(connect, 2000); };
    }
    connect();

    // the fallback: a recorded evening of orders
    function replay() {
      DEMO.forEach(([adresse, sted, lat, lon, navn], k) => setTimeout(() => add({ id: `demo-${Date.now()}-${k}`, navn, adresse, sted, lat, lon, sekker: 1 + (k * 7) % 3, t: Date.now(), demo: true }), 300 + k * 520 + (k % 3) * 140));
    }
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !control) return;
      if (e.key === 'r' || e.key === 'R') replay();
    };
    window.addEventListener('keydown', onKey);

    function add(o) {
      if (orders.some((x) => x.id === o.id) || !Number.isFinite(o.lat)) return;
      orders.push(o);
      if (step >= 2) { P.lm?.add(o, { fresh: true }); feed(o, true); reframe(); D.milestone(0.6); }
      if (step >= 4) revenue(false);
    }
    // the income box: what the room has bought so far; counts up when the step plays, and
    // follows along when orders (or the relay's snapshot) arrive after it is on screen
    const revenueOf = () => ({
      total: orders.reduce((n, o) => n + o.sekker * (relayState.price || PRICE), 0),
      bags: orders.reduce((n, o) => n + o.sekker, 0),
    });
    function revenue(animate, tl) {
      const { total, bags } = revenueOf();
      const num = revEl.querySelector('.rev-n');
      revEl.querySelector('.rev-sub').textContent = orders.length
        ? `${orders.length} ${orders.length === 1 ? 'bestilling' : 'bestillinger'} · ${sacks(bags)} ved · fra dere, i dag`
        : 'Ingen bestillinger ennå';
      if (!animate) { num.textContent = kr(total); return; }
      const c = { v: 0 };
      num.textContent = kr(0);
      tl.to(c, { v: total, duration: 2.4, ease: 'power3.out', onUpdate: () => { num.textContent = kr(c.v); } }, 0.5);
    }

    // the live map lives in the DOM, over the frame's middle; made once, kept across steps
    const mapEl = document.createElement('div');
    mapEl.style.cssText = 'left:calc(var(--u)*36.25);top:calc(var(--u)*8.75);width:calc(var(--u)*58.75);height:calc(var(--u)*40);border-radius:calc(var(--u)*1);box-shadow:0 0 0 2px var(--deco), 0 30px 80px -20px rgba(0,0,0,.8);opacity:0;';
    el.append(mapEl);
    let lm = null;
    const ensureMap = () => (lm ??= liveMap(mapEl, { depot: DEPOT }));
    let frameTimer = null;
    const reframe = () => { clearTimeout(frameTimer); frameTimer = setTimeout(() => P.lm?.frame(), 500); };
    let driving = null;

    // the income: one big number over the map
    const revEl = document.createElement('div');
    revEl.style.cssText = 'position:absolute;left:calc(var(--u)*36.25);top:calc(var(--u)*8.75);width:calc(var(--u)*58.75);height:calc(var(--u)*40);border-radius:calc(var(--u)*1);display:grid;place-content:center;text-align:center;gap:calc(var(--u)*0.8);background:rgba(18,9,5,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;pointer-events:none;';
    revEl.innerHTML = `
      <div style="font:700 calc(var(--u)*1.1)/1 var(--font-mono);letter-spacing:.2em;color:var(--accent)">DAGENS OMSETNING</div>
      <div class="rev-n" style="font:900 calc(var(--u)*9)/1.05 var(--font-display);letter-spacing:-.04em;color:transparent;background:linear-gradient(180deg,#fffbe0,#ffe27a 35%,#ffb020 62%,#c66a12);-webkit-background-clip:text;background-clip:text;filter:drop-shadow(0 calc(var(--u)*.3) 0 #8a3c06) drop-shadow(0 calc(var(--u)*.55) 0 #2a1408) drop-shadow(0 0 calc(var(--u)*2.2) rgba(255,170,60,.45))">0 kr</div>
      <div class="rev-sub" style="font:600 calc(var(--u)*1.6)/1.2 var(--font-display);color:#b8a48e"></div>`;
    el.append(revEl);
    // bursts that go off over the map and the income (the slide's own svg sits under them)
    const top = D.el('svg', { viewBox: '0 0 1600 900', class: 'draw full', preserveAspectRatio: 'xMidYMid meet', style: 'pointer-events: none' }, el);
    const kr = (n) => `${Math.round(n).toLocaleString('nb-NO')} kr`;

    const reset = () => { svg.innerHTML = ''; top.innerHTML = ''; delete svg.__k; delete top.__k; P = {}; driving?.kill(); driving = null; lm?.clear(); gsap.set([mapEl, revEl], { opacity: 0 }); };

    // ---- step 0–1: the browser and the button ----
    function browser() {
      // drawn at x 330 and moved right, clear of the tip at top left
      const g = D.g(svg, { 'data-unit': '' });
      const b = D.g(g, { transform: 'translate(250 0)' });
      const base = D.g(b, { 'data-bg': '' });
      D.el('rect', { x: 334, y: 158, width: 932, height: 560, rx: 16, style: 'fill: #050302; stroke: rgba(255,190,120,.2)', 'stroke-width': 2 }, base);
      D.el('rect', { x: 330, y: 150, width: 940, height: 560, rx: 16, style: 'fill: #0f0a07; stroke: #b98a5e', 'stroke-width': 3 }, b);
      D.el('rect', { x: 332, y: 152, width: 936, height: 48, rx: 14, style: `fill: ${lit(svg, '#2a1e15', { hi: 0.15, lo: 0.2 })}` }, b);
      [0, 1, 2].forEach((k) => D.el('circle', { cx: 358 + k * 20, cy: 176, r: 6, style: `fill: ${['#ff6f9c', '#ffd23f', '#8fe3a2'][k]}` }, b));
      D.el('rect', { x: 470, y: 161, width: 660, height: 30, rx: 15, style: 'fill: #2a1d14' }, b);
      const lock = D.g(b, { opacity: 0 });
      D.el('rect', { x: 490, y: 175, width: 12, height: 10, rx: 2, style: 'fill: #8fe3a2' }, lock);
      D.p(lock, 'M492.5 175 v-3 a3.5 3.5 0 0 1 7 0 v3', '', { style: 'fill: none; stroke: #8fe3a2', 'stroke-width': 2 });
      const addr = D.text(b, 512, 182, 'localhost:8787', 'ad', { style: 'font: 700 16px var(--font-mono); fill: var(--muted)' });
      // the site in the look the room voted for on the prototypes slide (Varm peis if no vote)
      const page = D.g(b, { 'data-bg': '' });
      const draw = (theme) => { page.innerHTML = ''; (LANDINGS.find((l) => l.key === theme) || LANDINGS[3]).draw(page, 340, 206, 920, 496, { bar: true }); };
      draw(relayState.theme);
      P.redrawSite = draw;
      return { g, addr, lock };
    }
    function goButton() {
      // a real button: clicking it (or the clicker) takes the step
      const g = D.g(svg, { 'data-unit': '', 'data-interactive': '', style: 'cursor: pointer' });
      g.addEventListener('click', () => { if (step === 0 && ctx.deck?.step === 1) ctx.deck.next(); });
      const glow = D.el('rect', { x: 590, y: 727, width: 340, height: 76, rx: 38, style: 'fill: #ff5a1f; filter: blur(8px)', opacity: 0.25, 'data-bg': '' }, g);
      D.el('rect', { x: 600, y: 735, width: 320, height: 60, rx: 30, style: 'fill: #7a2a06; stroke: #1a120c', 'stroke-width': 3 }, g);
      const cap = D.g(g);
      D.el('rect', { x: 600, y: 729, width: 320, height: 60, rx: 30, style: `fill: ${lit(svg, '#ff5a1f', { hi: 0.45, lo: 0.3 })}; stroke: #1a120c`, 'stroke-width': 3 }, cap);
      D.el('rect', { x: 624, y: 734, width: 272, height: 18, rx: 9, style: 'fill: #fff; opacity: .3' }, cap);
      D.text(cap, 760, 769, 'Gå live', 'gl', { 'text-anchor': 'middle', style: 'font: 800 28px var(--font-display); fill: #1a120c' });
      // December: everyone in the room knows about code freeze
      const note = D.g(svg, { 'data-unit': '' });
      D.pencil(note, 950, 758, 'Prod-deploy i desember.', { size: 28, rotate: -2 });
      D.pencil(note, 962, 794, 'Modig.', { size: 28, rotate: -2 });
      return { g, glow, note, cap };
    }
    // the QR code as one crisp path
    function qr(parent, x, y, size, pad) {
      const g = D.g(parent);
      if (size > 200) floor(D.g(g, { 'data-bg': '' }), x + size / 2, y + size + 22, size * 0.5);
      D.el('rect', { x: x + 2, y: y + size * 0.03, width: size - 4, height: size, rx: Math.max(8, size * 0.05), style: 'fill: #6b5442', 'data-bg': '' }, g);
      D.el('rect', { x, y, width: size, height: size, rx: Math.max(8, size * 0.05), style: `fill: ${lit(svg, '#fff3e3', { hi: 0.5, lo: 0.08 })}` }, g);
      const code = QRCode.create(SITE, { errorCorrectionLevel: 'M' }).modules;
      const n = code.size, m = (size - pad * 2) / n;
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (code.data[r * n + c]) d += `M${(x + pad + c * m).toFixed(2)} ${(y + pad + r * m).toFixed(2)}h${m.toFixed(2)}v${m.toFixed(2)}h-${m.toFixed(2)}z`;
      }
      D.p(g, d, '', { style: 'fill: #1a120c; stroke: none', 'shape-rendering': 'crispEdges' });
      return g;
    }

    // ---- step 2–3: the feed beside the live map ----
    function feed(o, animate) {
      if (!P.feed) return;
      const g = D.g(P.feed, { 'data-unit': '' });
      D.el('rect', { x: FEED_X, y: FEED_Y + 5, width: 440, height: FEED_H, rx: 14, style: 'fill: #070403', 'data-bg': '' }, g);
      D.el('rect', { x: FEED_X, y: FEED_Y, width: 440, height: FEED_H, rx: 14, style: `fill: ${lit(svg, '#261b13', { hi: 0.12, lo: 0.3 })}; stroke: ${o.demo ? '#b98a5e' : '#ff7a2f'}`, 'stroke-width': 2 }, g);
      const flash = D.el('rect', { x: FEED_X, y: FEED_Y, width: 440, height: FEED_H, rx: 14, style: 'fill: #ffd23f', opacity: 0, 'data-bg': '' }, g);
      [[FEED_X + 26, FEED_Y + 40], [FEED_X + 42, FEED_Y + 40], [FEED_X + 34, FEED_Y + 26]].forEach(([cx, cy]) => D.el('circle', { cx, cy, r: 7, style: `fill: ${lit(svg, '#c9935a', { hi: 0.45, lo: 0.3 })}; stroke: #1a120c`, 'stroke-width': 1.8 }, g));
      D.text(g, FEED_X + 66, FEED_Y + 28, short(o.navn || 'Ny bestilling', 26), 'fb', { style: 'font: 700 17px var(--font-display); fill: var(--fg)' });
      D.text(g, FEED_X + 66, FEED_Y + 50, short(`${o.adresse || ''}, ${o.sted || ''} · ${sacks(o.sekker)}`, 44), 'fd', { style: 'font: 600 15px var(--font-display); fill: #b8a48e' });
      const t = new Date(o.t || Date.now());
      D.text(g, FEED_X + 420, FEED_Y + 28, `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`, 'ft', { 'text-anchor': 'end', style: 'font: 700 13px var(--font-mono); fill: var(--muted)' });
      P.cards.unshift(g);
      // older cards step down; the oldest leaves
      P.cards.forEach((c, k) => {
        const y = k * (FEED_H + FEED_GAP);
        if (k >= FEED_MAX) { gsap.to(c, { opacity: 0, duration: 0.3, onComplete: () => c.remove() }); return; }
        if (k === 0) {
          if (animate) {
            // the newest order lands: in from the left with a bounce, a flash on the card, a pop of confetti
            const tl = ctx.track(gsap.timeline());
            tl.fromTo(c, { opacity: 0, x: -60, scale: 1.08, svgOrigin: `${FEED_X} ${FEED_Y + 32}` }, { opacity: 1, x: 0, scale: 1, svgOrigin: `${FEED_X} ${FEED_Y + 32}`, duration: 0.6, ease: 'back.out(2)' }, 0);
            tl.fromTo(flash, { opacity: 0.3 }, { opacity: 0, duration: 0.7, ease: 'power2.out' }, 0.25);
            boom(tl, svg, FEED_X + 34, FEED_Y + 32, 0.3, { n: 12, spread: 130, coins: 2 });
          }
        }
        else animate ? gsap.to(c, { y, duration: 0.5, ease: 'back.out(1.6)' }) : gsap.set(c, { y });
      });
      P.cards = P.cards.slice(0, FEED_MAX);
      tally(animate);
    }
    // the room's running total in the feed's header: sacks ordered tonight, bumps with each order
    function tally(animate) {
      if (!P.tally) return;
      const n = orders.reduce((a, o) => a + (o.sekker || 0), 0);
      P.tally.textContent = n ? sacks(n) : '';
      if (animate && n) gsap.fromTo(P.tally, { scale: 1.5, svgOrigin: '520 244' }, { scale: 1, svgOrigin: '520 244', duration: 0.7, ease: 'elastic.out(1, 0.4)' });
    }
    function redrawOrders() {
      if (!P.feed) return;
      P.feed.innerHTML = ''; P.cards = [];
      orders.slice(-FEED_MAX).forEach((o) => feed(o, false));
      tally(false);
      P.lm?.clear();
      orders.forEach((o) => P.lm?.add(o));
      P.lm?.frame({ duration: 0 });
    }
    function status() {
      if (!P.status) return;
      P.status.textContent = live ? 'BESTILLINGER · LIVE' : 'BESTILLINGER';
      P.statusDot.setAttribute('style', `fill: ${live ? '#8fe3a2' : '#6b5a48'}`);
    }

    // the stops in driving order: nearest neighbour from the depot; one stop per address
    function stops() {
      const by = new Map();
      orders.forEach((o) => {
        const k = `${o.lat.toFixed(4)},${o.lon.toFixed(4)}`;
        if (!by.has(k)) by.set(k, { lon: o.lon, lat: o.lat, ids: [], real: [], adresse: o.adresse, navn: o.navn });
        by.get(k).ids.push(o.id);
        if (!o.demo) by.get(k).real.push(o.id);
      });
      const left = [...by.values()], out = [];
      let cur = { lon: DEPOT[0], lat: DEPOT[1] };
      const d2 = (a, b) => (a.lon - b.lon) ** 2 * Math.cos(a.lat * Math.PI / 180) ** 2 + (a.lat - b.lat) ** 2;
      while (left.length) {
        left.sort((a, b) => d2(cur, a) - d2(cur, b));
        cur = left.shift();
        out.push(cur);
      }
      return out;
    }
    // real roads from the relay; a straight line for any leg it can't answer
    async function legsFor(st) {
      const points = [DEPOT, ...st.map((p) => [p.lon, p.lat])];
      const straight = points.slice(1).map((b, k) => [points[k], b]);
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(`${SITE}/api/route`, { method: 'POST', body: JSON.stringify({ points }), signal: ctl.signal });
        clearTimeout(t);
        const d = await r.json();
        return d.legs?.length === straight.length ? d.legs : straight;
      } catch { return straight; }
    }

    // ---- step 1: what the room built, credited on the product itself ----
    function credits(tl) {
      const g = D.g(svg);
      D.text(g, 80, 286, 'BYGGET AV SALEN', 'cr', { 'data-unit': '', style: 'font: 700 16px var(--font-mono); letter-spacing: .18em; fill: var(--accent)' });
      const theme = LANDINGS.find((l) => l.key === relayState.theme) || LANDINGS[3];
      const voted = relayState.vote?.phase === 'closed' && relayState.vote?.winner;
      const n = relayState.priceCount || 0;
      const fixers = healCredits();
      const names = fixers.length > 3 ? `${fixers.slice(0, 3).join(', ')} +${fixers.length - 3}` : fixers.join(', ');
      const rows = [
        ['DESIGNET', theme.name, voted ? 'valgt av salen' : 'standard', '#ff7a2f'],
        ['PRISEN', `${relayState.price || PRICE} kr`, n ? `satt av ${n} i salen` : 'standardpris', '#ffd23f'],
        ['FEILENE', fixers.length ? `${fixers.length} funnet` : 'ingen funnet', names, '#8fe3a2'],
      ];
      const cards = rows.map(([label, big, small, c], k) => {
        const y = 310 + k * 128;
        const card = D.g(g, { 'data-unit': '' });
        const lead = D.p(card, `M520 ${y + 54} H576`, '', { style: `fill: none; stroke: ${c}; stroke-dasharray: 5 6`, 'stroke-width': 2.5, 'data-bg': '' });
        card3d(card, 80, y, 440, 108, { color: c, rx: 14, depth: 8, glow: 0.2, stroke: 2.5, unit: false });
        D.el('circle', { cx: 116, cy: y + 54, r: 14, style: `fill: ${lit(svg, c, { hi: 0.5, lo: 0.3 })}; stroke: #1a120c`, 'stroke-width': 2.5 }, card);
        D.el('ellipse', { cx: 111, cy: y + 48, rx: 6, ry: 4, style: 'fill: #fff; opacity: .5', 'data-bg': '' }, card);
        D.text(card, 146, y + 34, label, 'cl', { style: 'font: 700 13px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
        const bigT = D.text(card, 146, y + 70, big, 'cb', { style: 'font: 800 32px var(--font-display); letter-spacing: -.02em; fill: var(--fg)' });
        if (k === 0) P.creditTheme = bigT;   // follows the look if it arrives from the relay later
        D.text(card, 146, y + 94, small, 'cs', { style: 'font: 600 15px var(--font-display); fill: var(--muted)' });
        // each credit swings in from the left, overshoots, settles; its big value pops; the lead draws to the site
        tl.fromTo(card, { opacity: 0, x: -60, rotation: -3, svgOrigin: `80 ${y + 54}` }, { opacity: 1, x: 0, rotation: 0, svgOrigin: `80 ${y + 54}`, duration: 0.7, ease: 'back.out(1.8)' }, 0.3 + k * 0.45);
        tl.fromTo(bigT, { scale: 1.4, svgOrigin: `146 ${y + 60}` }, { scale: 1, svgOrigin: `146 ${y + 60}`, duration: 0.6, ease: 'elastic.out(1, 0.45)', immediateRender: false }, 0.6 + k * 0.45);
        tl.add(D.drawOn(lead, { duration: 0.3 }), 0.75 + k * 0.45);
        return card;
      });
      tl.fromTo(g.firstChild, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.1);
      P.credits = g;
      return cards;
    }

    const play = (i, instant) => {
      // step 1 (the room's credits) was added in front of the button; the rest keep their numbers
      if (i === 1) {
        step = 0;
        const tl = gsap.timeline();
        credits(tl);
        P.btn = goButton();
        tl.fromTo(P.btn.g, { opacity: 0, y: 30, scale: 0.8, svgOrigin: '760 765' }, { opacity: 1, y: 0, scale: 1, svgOrigin: '760 765', duration: 0.7, ease: 'back.out(2.2)' }, 1.8);
        tl.fromTo(P.btn.note, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 2.6);
        tl.to(P.btn.glow, { opacity: 0.7, duration: 0.8, yoyo: true, repeat: 5, ease: 'sine.inOut' }, 2.2);
        return tl;
      }
      return playOld(i === 0 ? 0 : i - 1, instant);
    };
    const playOld = (i, instant) => {
      const tl = gsap.timeline();
      step = i;
      if (i === 0) {
        stage.particles.morphTo(shapes.scatter(stage), { duration: 2, turbulence: 0.3 });
        stage.fly({ pos: [0, 0, 14], look: [0, 0, 0], duration: 2 });
        tl.add(fx.rise(tip, { stagger: 0.015 }), 0);
        P.win = browser();
        tl.fromTo(P.win.g, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6 }, 0.2);
      }

      if (i === 1) {
        // the press: a flash, the particles burst, the address becomes real
        // the press: the cap goes down onto its base, then everything lets go
        tl.to(P.btn.cap, { y: 6, duration: 0.12, ease: 'power2.in' }, 0);
        tl.to(P.btn.cap, { y: 0, duration: 0.3, ease: 'back.out(3)' }, 0.14);
        boom(tl, svg, 760, 765, 0.15, { n: 36, spread: 380, coins: 8 });
        tl.to(svg, { x: 5, duration: 0.045, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 0.15);
        tl.set(svg, { x: 0 }, 0.45);
        const flash = D.el('rect', { x: 0, y: 0, width: 1600, height: 900, style: 'fill: #ffb347', opacity: 0, 'data-bg': '' }, svg);
        tl.to(flash, { opacity: 0.55, duration: 0.12 }, 0.15).to(flash, { opacity: 0, duration: 0.9, ease: 'power2.out' }, 0.27);
        tl.call(() => {
          if (instant) return;
          stage.particles.morphTo(shapes.ring(stage, { r: 7.5, tube: 0.6 }), { duration: 0.9, turbulence: 1.2 });
          setTimeout(() => stage.particles.morphTo(shapes.scatter(stage), { duration: 2.4, turbulence: 0.6 }), 1100);
        }, null, 0.15);
        tl.to([P.btn.g, P.btn.note, P.credits].filter(Boolean), { opacity: 0, duration: 0.3 }, 0.4);
        tl.to(P.win.addr, { opacity: 0, duration: 0.15 }, 0.5);
        tl.call(() => { P.win.addr.textContent = HOST; P.win.addr.setAttribute('style', 'font: 700 16px var(--font-mono); fill: var(--fg)'); }, null, 0.65);
        tl.to(P.win.addr, { opacity: 1, duration: 0.2 }, 0.66);
        tl.to(P.win.lock, { opacity: 1, duration: 0.2 }, 0.66);
        tl.call(() => !instant && send({ type: 'open' }), null, 0.66);
        // the window steps aside; the QR code arrives
        tl.to(P.win.g, { scale: 0.5, x: -500, y: 100, svgOrigin: '580 150', duration: 0.8, ease: 'power3.inOut' }, 1.5);
        P.qr = D.g(svg, { 'data-unit': '' });
        qr(P.qr, 876, 146, 448, 30);
        goldText(P.qr, 1100, 682, 'Bestill ved.', 62, { 'text-anchor': 'middle' });
        D.text(P.qr, 1100, 732, HOST, 'qa', { 'text-anchor': 'middle', style: 'font: 700 24px var(--font-mono); fill: var(--accent)' });
        // the code flips up out of the table: a wind-up, a turn with weight, a settle
        tl.fromTo(P.qr, { opacity: 0, scaleY: 0.05, scaleX: 0.9, y: 40, transformOrigin: '50% 100%' }, { opacity: 1, scaleY: 1, scaleX: 1, y: 0, duration: 0.85, ease: 'back.out(2)' }, 2.2);
        boom(tl, svg, 1100, 370, 2.9, { n: 26, spread: 320, coins: 4 });
      }

      if (i === 2) {
        // the live map: real orders land on it
        tl.to([P.win.g, P.qr], { opacity: 0, duration: 0.4 }, 0);
        P.feed = D.g(svg);
        P.cards = [];
        const head = D.g(svg, { 'data-unit': '' });
        P.statusDot = D.el('circle', { cx: FEED_X + 6, cy: 244, r: 6, style: 'fill: #6b5a48' }, head);
        P.status = D.text(head, FEED_X + 22, 250, 'BESTILLINGER', 'st', { style: 'font: 700 15px var(--font-mono); letter-spacing: .16em; fill: var(--muted)' });
        P.tally = D.text(head, FEED_X + 440, 251, '', 'sy', { 'text-anchor': 'end', style: 'font: 800 22px var(--font-display); fill: var(--accent-2)' });
        status();
        P.small = D.g(svg, { 'data-unit': '' });
        qr(P.small, FEED_X, 662, 110, 9);
        D.text(P.small, FEED_X + 128, 712, 'Bestill ved', 'sq1', { style: 'font: 800 22px var(--font-display); fill: var(--fg)' });
        D.text(P.small, FEED_X + 128, 740, HOST, 'sq2', { style: 'font: 700 14px var(--font-mono); fill: var(--accent)' });
        tl.fromTo([head, P.small, P.feed], { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0.4);
        P.lm = ensureMap();
        tl.to(mapEl, { opacity: 1, duration: 0.8 }, 0.3);
        tl.call(() => { P.lm.ready.then(() => { if (step >= 2) { P.lm.map.resize(); redrawOrders(); } }); }, null, 0.3);
      }

      if (i === 3) {
        // drive: along real roads through every address
        tl.call(() => {
          if (instant || !P.lm) return;
          const st = stops();
          if (!st.length) return;
          send({ type: 'notify', ids: st.flatMap((p) => p.real), title: 'Ved.', text: 'Bilen er på vei.' });
          Promise.all([P.lm.ready, legsFor(st)]).then(([, legs]) => {
            if (step !== 3) return;
            driving = ctx.track(P.lm.drive(st, legs, {
              duration: Math.min(24, 8 + st.length * 0.9),
              onArrive: (k) => {
                P.lm.done(st[k].ids);
                send({ type: 'notify', deliver: true, ids: st[k].real, title: 'Ved.', text: `${st[k].navn ? `Hei ${st[k].navn}! ` : ''}Veden står ved døra i ${st[k].adresse}.` });
              },
            }));
          });
        }, null, 0.1);
      }

      if (i === 4) {
        // the income: what the room just bought, counted up
        const num = revEl.querySelector('.rev-n');
        tl.to(revEl, { opacity: 1, duration: 0.6 }, 0.1);
        revenue(true, tl);
        tl.fromTo(num, { scale: 0.9 }, { scale: 1.08, duration: 0.25, ease: 'power2.out' }, 2.5);
        tl.to(num, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 2.75);
        boom(tl, top, 1050, 420, 2.6, { n: 44, spread: 460, coins: 10, party: true }); // the launch: the one celebration here
        tl.call(() => D.milestone(1.4), null, 2.6);
      }
      return tl;
    };

    const offTheme = onRelay((m) => {
      if (!m.theme) return;
      P.redrawSite?.(m.theme);
      if (P.creditTheme) P.creditTheme.textContent = (LANDINGS.find((l) => l.key === m.theme) || LANDINGS[3]).name;
    });
    const st = D.stepper(ctx, { reset, play });
    return {
      ...st,
      dispose() {
        closed = true;
        offTheme();
        clearTimeout(wsTimer);
        window.removeEventListener('keydown', onKey);
        try { ws?.close(); } catch {}
        lm?.destroy();
      },
    };
  },
};
