/*
  The talk's line to the audience's phones (the relay behind ved.atladeus.com).

    phones({ app, title, text }, live)   a banner (and a buzz, where the phone allows it) on every
                                         phone that has the order page open
    relaySend(msg, live)                 a command to the relay (vote-open, vote-close, …)
    onRelay(fn) → off                    every message from the relay: snapshot, vote-state, voted,
                                         chopped, theme, order …
    relayState                           the latest { theme, vote, connected, people }

  Every window listens (the presenter's previews show the votes too), but only the audience
  window sends, so a command goes out once. Slides should also skip sending on instant replays
  (going back, jumping in): pass live = false.
  URL and key come from .env.local (VITE_VED_WS, VITE_VED_KEY); without them this does nothing.
*/

const WS = import.meta.env.VITE_VED_WS || 'wss://ved.atladeus.com';
const KEY = import.meta.env.VITE_VED_KEY || '';
const VIEW = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('view') : null;
const control = typeof location !== 'undefined' && VIEW !== 'preview' && VIEW !== 'phone';

let ws = null, timer = null;
// The heartbeat: a dropped Wi-Fi can leave a connection that looks open while nothing gets through,
// and the browser may take minutes to notice. Every 5 s this window sends "ping"; no "pong" within
// 4 s and it reconnects. Every message stays in `unacked` until a pong confirms it arrived; a new
// connection sends those again (the relay skips any it already had, by page b and number q), then
// the current sheet, so the relay closes or keeps the slide's activity as usual.
const BOOT = Math.random().toString(36).slice(2, 10);
const STREAM = /^(arena-state|tio-state|tio-tok|remote-)/; // snapshots the next one replaces: never sent again
let seq = 0, unacked = [], pingAt = 0, pingMark = 0, lastSheet = null, everOpen = false, beat = null;
const stamp = (msg) => { const q = ++seq; return { q, m: JSON.stringify({ ...msg, b: BOOT, q }) }; };
const subs = new Set();
// ?theme=skog forces a design (the picture script uses it to draw each version); the relay's
// theme is then ignored in this window
const forcedTheme = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('theme') : null;
export const relayState = { theme: forcedTheme || 'peis', vote: null, connected: false, people: [], awards: null, price: 129 };
if (typeof window !== 'undefined') window.relayState = relayState; // handy from the devtools console (try other themes)

function connect() {
  if (!KEY || VIEW === 'phone') return null;
  if (ws && ws.readyState <= 1) return ws;
  try { ws = new WebSocket(`${WS}/api/ws?role=deck&key=${encodeURIComponent(KEY)}`); } catch { return null; }
  ws.onopen = () => {
    relayState.connected = true; pingAt = 0;
    unacked.forEach((u) => ws.send(u.m)); // what never got confirmed (on the first open: what waited)
    // a new connection after a drop: the slide the talk is on now, again (a fresh number, so it counts)
    if (everOpen && lastSheet) send(lastSheet);
    everOpen = true;
  };
  ws.onmessage = (e) => {
    if (e.data === 'pong') { unacked = unacked.filter((u) => u.q > pingMark); pingAt = 0; return; }
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    receive(m);
  };
  ws.onclose = () => { relayState.connected = false; ws = null; clearTimeout(timer); timer = setTimeout(connect, 2000); };
  if (!beat) beat = setInterval(heartbeat, 5000);
  return ws;
}
// every message from the relay (or, in the phone console's copy, mirrored to it): keep the state, then tell the slides
function receive(m) {
    if (m.theme && !forcedTheme) relayState.theme = m.theme;
    if (m.theme && forcedTheme) m = { ...m, theme: forcedTheme };
    if (m.vote) relayState.vote = m.vote;
    // the room: everyone who joined from a phone ({ id, name, n }), in join order
    if (m.people) relayState.people = m.people;
    if (m.type === 'awards') relayState.awards = m.list || [];
    // the orders (the closing slide counts them): the snapshot has them all, then one at a time
    if (m.type === 'snapshot' && Array.isArray(m.orders)) relayState.orders = m.orders.slice();
    // the room's questions for the Q&A (the closing slide shows them)
    if (m.type === 'snapshot' && Array.isArray(m.questions)) relayState.questions = m.questions.slice();
    if (m.type === 'question' && m.q && !(relayState.questions ||= []).some((q) => q.id === m.q.id)) relayState.questions.push(m.q);
    if (m.type === 'roster' && Array.isArray(m.people) && !m.people.length) relayState.questions = []; // the room was emptied: a new run
    if (m.type === 'order' && m.order && !(relayState.orders ||= []).some((o) => o.id === m.order.id)) relayState.orders.push(m.order);
    if (typeof m.price === 'number' && (m.type === 'snapshot' || m.type === 'price-set')) relayState.price = m.price; // the room's price for a sack
    if (m.type === 'price-set' && typeof m.count === 'number') relayState.priceCount = m.count; // how many set it (go-live's credits)
    if (m.type === 'joined' && m.p && !relayState.people.some((p) => p.id === m.p.id)) relayState.people = [...relayState.people, m.p];
    if (m.type === 'joined' && m.p) relayState.people = relayState.people.map((p) => (p.id === m.p.id ? m.p : p));
    // a sudden death ends by itself on the relay; the clicker ends when the holder clicks
    if ((m.type === 'vote-state' && m.vote?.phase === 'closed') || m.type === 'clicker-next') roomCue(false);
    subs.forEach((fn) => { try { fn(m); } catch (err) { console.error(err); } });
}
function heartbeat() {
  if (!ws || ws.readyState !== 1) return;
  if (pingAt && performance.now() - pingAt > 4000) { // no answer: this connection is dead, start a new one now
    const dead = ws; dead.onclose = dead.onmessage = null; try { dead.close(); } catch {}
    ws = null; relayState.connected = false; clearTimeout(timer); connect();
    return;
  }
  if (pingAt) return;
  pingAt = performance.now(); pingMark = seq;
  ws.send('ping');
}
connect();

// The TV's cue that a room activity is open: a yellow phone cell in the title block. It follows
// the commands that open and close an activity on the phones; a slide without def.room clears it.
const CUE_ON = ['price-open', 'heal-start', 'clicker-start', 'arena-open', 'vote-open', 'sudden-start', 'watch-start', 'react-start', 'pick-start', 'tio-open', 'mc-open', 'frame'];
const CUE_OFF = ['price-close', 'heal-end', 'clicker-end', 'arena-end', 'vote-close', 'watch-end', 'reset', 'people-reset', 'react-end', 'pick-end', 'tio-end', 'mc-end', 'frame-end'];
export function roomCue(on) {
  if (typeof document === 'undefined') return;
  document.body.classList.toggle('room-on', !!on);
}
export function relaySend(msg, live = true) {
  if (!live || !control || !KEY) return;
  if (CUE_ON.includes(msg.type)) roomCue(true);
  if (CUE_OFF.includes(msg.type)) roomCue(false);
  if (msg.type === 'sheet') lastSheet = msg;
  send(msg);
}
function send(msg) {
  const u = stamp(msg);
  if (!STREAM.test(msg.type)) { unacked.push(u); if (unacked.length > 400) unacked.shift(); }
  const s = connect();
  if (s?.readyState === 1) s.send(u.m); // not open: it waits in unacked (a stream snapshot is just dropped)
}
export function phones({ app = 'claude', title = 'Claude Code', text = '' }, live = true) {
  relaySend({ type: 'broadcast', app, title, text }, live);
}
export function onRelay(fn) { subs.add(fn); return () => subs.delete(fn); }
// a message delivered to this window only, as if the relay had sent it (headless checks of room slides)
export function relayLocal(m) { subs.forEach((fn) => { try { fn(m); } catch (err) { console.error(err); } }); }

// Rehearsal keys, on every slide (audience window only), with a small confirmation on screen:
//   X  empty the shop's orders (phones go back to the shop)
//   C  close the shop (phones show "Åpner straks")
//   V  reset the vote and the site's look (back to Varm peis)
//   N  empty the room: everyone who joined is gone, and open phones ask for a name again
export function relayToast(text) { toast(text); }
function toast(text) {
  const t = document.createElement('div');
  t.textContent = text;
  t.style.cssText = 'position:fixed;left:50%;top:24px;transform:translateX(-50%);z-index:9999;padding:10px 18px;border-radius:99px;background:rgba(20,12,8,.92);border:1.5px solid rgba(255,190,120,.55);color:#fff3e3;font:700 15px var(--font-mono,monospace);letter-spacing:.06em;pointer-events:none;transition:opacity .4s';
  document.body.append(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 450); }, 1600);
}
if (control && typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target?.closest?.('input, textarea, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    const msg = { x: [{ type: 'reset' }, 'Bestillingene er tømt'], c: [{ type: 'close' }, 'Butikken er stengt'], v: [{ type: 'vote-reset' }, 'Avstemningen er nullstilt'], n: [{ type: 'people-reset' }, 'Salen er tømt'] }[k];
    if (!msg) return;
    if (!KEY) { toast('Ingen kobling til ved.atladeus.com'); return; }
    relaySend(msg[0]);
    toast(relayState.connected ? msg[1] : `${msg[1]} (sendes når koblingen er oppe)`);
  });
}
export const relayControl = control;

// The phones' copy of the talk (?view=phone) has no line to the relay: the order page around it
// passes the room in ({ type: 'room', people, theme }), so the zoom-out shows everyone by name.
if (VIEW === 'phone' && typeof window !== 'undefined') {
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.type !== 'room') return;
    const m = { type: 'room', people: Array.isArray(e.data.people) ? e.data.people : [] };
    if (e.data.theme && !forcedTheme) { relayState.theme = e.data.theme; m.theme = e.data.theme; }
    relayState.people = m.people;
    relayLocal(m);
  });
}

// The speaker's phone console shows this copy live (?view=preview, no key, so no line of its own).
// The console mirrors everything the relay tells the TV: first the snapshot, left in sessionStorage
// before this page loads (so slides render with the room's price, design and people from the start),
// then each message as it happens, posted in ({ type: 'mirror', m }). It sends nothing.
if (VIEW === 'preview' && !KEY && typeof window !== 'undefined') {
  try { const snap = JSON.parse(sessionStorage.getItem('remote-snap') || 'null'); if (snap) receive(snap); } catch {}
  window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.type === 'mirror' && e.data.m) receive(e.data.m); });
}
