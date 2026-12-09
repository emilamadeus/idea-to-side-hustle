import { judge as healJudge, BUGS as HEAL_BUGS, W as HEAL_W, H as HEAL_H } from '../public/js/healpage.js';
/*
  ved.atladeus.com: the firewood shop from the talk, live.
    GET  /            the order page (static, ./public)
    GET  /api/state   { open }
    GET  /api/sok?q=  address suggestions from Kartverket (all of Norway)
    POST /api/order   { navn, adresse, sted, lat, lon, sekker } → { id }     only while the shop is open
    POST /api/route   { points: [[lon, lat], …] } → { legs: [[[lon, lat], …], …] }  real roads (OSRM),
                      a straight line for any leg the router can't answer
    GET  /api/ws      websocket
         ?role=deck&key=…   the talk: gets a snapshot and every new order; sends open/close/reset/notify
         ?role=customer&id=a,b  a phone: gets open/close, and messages addressed to its orders
  The vote (the talk's prototypes slide): phones pick one of four visual directions for this very
  site. Deck: vote-open → vote-close. A tie becomes a 15-second sudden death: phones chop at the
  tied contenders and the most chops wins. The winner becomes the site's theme. No votes, or a
  tie that stays tied, keeps the default (peis) when it is in the running.
    deck: sudden-start skips the vote: all four go straight into a 15-second sudden death.
    deck: theme-set { theme } sets the look by hand (the presenter console's Design switch).
    phone → { type: 'vote', choice } · { type: 'chop', choice }
    deck  ← { type: 'vote-state', vote } on every change · { type: 'voted', choice, prev, p } ·
            { type: 'chopped', choice }
  The room (the talk's audience):
    phone → { type: 'join', name }            first name, optional; a word filter keeps the screen clean;
                                             no name gets a made-up one, unique in the room (made: true)
    deck  ← { type: 'joined', p }              p = { id, name, n } (n: join order)
    phone ← state.room (the roster) · { type: 'room-joined', p }   the lobby's orbit
    deck  → watch-start { sessions } · watch-alert { k, text } · watch-calm · watch-end      the room keeps watch
            (an alarm lasts until someone answers, the next alarm, watch-calm or the end: then the
             master takes it and its phones say so; the shift ends with its sheet or a fresh deck page)
    phone → { type: 'watch-ack', k }           deck ← { type: 'watch-acked', k, name, ms }
    deck  → light { mode, delay, dur } · light-off                              the finale light-up (runs until light-off; capped at 10 min)
    deck  → deck-open · deck-close            phone ← the same; state.deckOpen   the talk itself on every phone (/deck/, js/deckview.js)
    deck  → price-open · price-close         phone ← price-open · price-set { price, mine }   phone → price { kr }
            deck ← price-state · price-vote { p, kr } · price-set { price, count }
    deck  → heal-start · heal-end            phone ← heal-start { fixed } · heal-ok { bug, ms, rank } · heal-miss { reason }
                                             · heal-fix { bug, by } (every phone) · heal-done   phone → heal-circle { pts }
            deck ← heal-try { p, pts, ok, bug, reason, ms, rank, tries } (every circle, hit or miss)
    deck  → react-start { id, from, title, text, buttons: [{ k, label }] } · react-end
                                             a one-tap reaction: every phone gets the message and its buttons
            phone ← react-start { …, mine } · react-end      phone → react { b }
            deck ← react-vote { id, p, b, prev } (every tap; a changed mind sends prev)
    deck  → pick-start { id, title, items: [{ k, label }] } · pick-end
                                             one pick from a list (the takeaways: which tip you try tomorrow)
            phone ← pick-start { …, mine } · pick-end      phone → pick { b }
            deck ← pick-vote { id, p, b, prev }
    phone → question { text }                 a question for the Q&A, any time during the talk (no name shown)
            phone ← question-ok · question-no { why: 'slow' | 'bad' }
            deck ← question { q: { id, text, t, sheet: { n, title } } } · the snapshot carries questions: [...]
    deck  → frame { url, title } · frame-end  a live site on every phone (only *.atladeus.com), until frame-end
            phone ← frame { url, title } · frame-end
    deck  → clicker-start · clicker-end      phone ← clicker · clicker-done · clicker-end   phone → clicker-next
            deck ← clicker-holder { p } · clicker-next { p }
    The speaker's phone console (/remote/, ?role=remote&token=…):
    deck  → remote-pair { token }          the console's QR: only a phone with this token may drive the talk
    deck  → remote-deck { slides } · remote-state { … } · remote-progress { p, done }   passed on to the remote
    remote → cmd { action, index?, step?, min?, game?, k? }   deck ← remote-cmd { … } (a short list of actions)
    deck  ← remote-on { n }                 how many remotes are connected (a new one: the deck sends its state)
    remote ← remote-room { people, act }    the room and the open activity, once a second while it changes
    remote ← room-live { list }             the room panel; remote → room-live · person-away · spotlight ·
                                            person-rename · person-remove (as the console's Salen) · room-close
    A slide's activity (price, heal, clicker, react, pick, frame) belongs to the sheet that opened it: when the
    deck reports another sheet, or a fresh deck page boots, the relay closes it as its slide would have.
    deck  → tio-open · tio-go { delay, dur } · tio-end { … } · tio-state / tio-tok / tio-roster / tio-ev / tio-eat (to every phone)
            phone ← tio { phase, at, dur, now } and the deck's tio-* messages     phone → tin { x, y, b } · tab
            deck ← tin { id, x, y, b } · tab { id }      (Token.io, the break game)
    deck  → mc-open · mc-round { … } · mc-result { … } · mc-end { … }      (Merge Conflict, the break's tournament)
            phone ← mc { phase, last } and the deck's mc-* messages     phone → mjoin · mpick { k }
            deck ← mjoin { id } · mpick { id, k }
    deck  → arena-open { R } · arena-go { delay } · arena-out { id, rank, total, by } · arena-end { winner, name }
            arena-roster { list } · arena-state { … } (passed straight to the phones)
            phone ← arena { phase, R, at, now } · the deck's arena-* messages        phone → apos { x, y, a } · afire { x, y, a } · acheer
            deck ← apos / afire { id, x, y, a } · acheer { id }
    deck  → sms { text }                     one named phone (in front if any) gets the delivery SMS, {name} filled in
            phone ← notify { title, text }     deck ← sms-to { p } (p null: nobody to send to)
    deck  → sheet { n, total, part, title }    phone ← sheet { sheet } · state.sheet       the slide the talk is on
 The room panel (the console's "Salen"):
    deck  → room-live                        deck ← room-live { list: [{ id, name, n, on, vis }] } (also sent on every change)
    deck  → person-rename { id, name }       the name sticks, also when that phone reconnects
    deck  → person-remove { id }             gone from the room; that phone asks for a name again
    deck  → person-away { id, away }         the presenter sets where someone is: in the room or on the network (sticks)
    phone → join { name, gen, away }         away: true = following on the network (Teams); prizes and room picks are for the room
    phone → look { k }                       the design this phone is looking at while the vote is open (null: none / voted)
            deck ← look { id, n, k }          the TV shows one dot per phone above the design it is on (14 prototypes)
    deck  → spill { lines } · spill-end       the big CLAUDE.md overflows the TV onto every phone (11 md-files)
    phone → away { away }                    changed on the phone later (the latest change wins, the presenter's or the phone's)
    deck  → spotlight { id }                 phone ← spotlight ("Du har ordet") · deck ← spotlight { p } (the TV shows the name)
    phone → vis { on }                       the page is in front (on) or in the background
    deck  → recap                             "Din kveld" (the closing slide): every phone gets its own facts
                                             phone ← recap { facts } (also in state.recap after a reload)
    deck  → deck-boot                         a fresh deck page: the arena / Token.io it ran are gone (ended), no pause
    deck  → sync-start · sync-end            "update phones" (U): between the two the deck replays the current step;
                                             an activity it opens again keeps its data, any other one is closed;
                                             then phone ← resync (every phone reloads and gets the state fresh)
    deck  → pause { on, left }                 phone ← pause { on, left } · state.pause      the break's countdown (ms left)
    deck  → stack · stack-end                  phone ← stack · stack-end   the launch stack as a card (no links, no wake-up), until stack-end
    deck  → talk { on } · tip { id, n, total, part, text, em }   phone ← talk { on, tips } · tip { tip } · state.talk/tips
                                               the tip list that replaces the waiting room once the talk starts
    deck  → where { label }                    phone ← where { label }       the talk's current part, shown in the lobby
    deck  → awards · awards-end                deck ← { type: 'awards', list }; winners' phones get a card that stays until awards-end
  One Durable Object ("Room") holds the state, so every connection sees the same shop.
  No payment. An order is an address (any address; it is shown on the screen) and a number of sacks.
*/

const MAX_ORDERS = 400;
const THEMES = ['skog', 'nordisk', 'rask', 'peis'];
const DEFAULT_THEME = 'peis';
const SUDDEN_MS = 15000;
const DEPOT = [10.7522, 59.9139]; // the truck's start, for "furthest away"
// names go on a big screen: a short filter keeps it clean (anything matching becomes "Gjest")
const BLOCK = /(faen|fitte|kuk|pikk|hore|jævl|dritt|helvete|fuck|shit|dick|cunt|puss|nigg|neger|nazi|hitler|penis|rumpe|ræv|tiss|bæsj)/i;
const cleanName = (v) => {
  const n = String(v ?? '').replace(/[^\p{L}\p{M} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18);
  return n && !BLOCK.test(n) ? n : '';
};
// no name (skipped, or caught by the filter): a made-up one, obviously not real and different from
// everyone else's in the room, so the person can find themselves on the screen ("Kvikk Elg")
const ADJ = ['Kvikk', 'Lun', 'Sprek', 'Klok', 'Modig', 'Rolig', 'Blid', 'Tøff', 'Lur', 'Høflig', 'Sulten', 'Søvnig', 'Lilla', 'Grønn', 'Gul', 'Varm', 'Myk', 'Rask', 'Stille', 'Glad', 'Snill', 'Sta', 'Sjenert', 'Fersk'];
const NOUN = ['Elg', 'Rev', 'Ugle', 'Gaupe', 'Bever', 'Måke', 'Mår', 'Vedkubbe', 'Ostehøvel', 'Brunost', 'Vaffel', 'Pepperkake', 'Nisse', 'Lusekofte', 'Termos', 'Lavvo', 'Kjøttkake', 'Fjellrev', 'Spikerpistol', 'Gummistøvel', 'Hoggestabbe', 'Tyttebær', 'Snømann', 'Polarlue'];
// both words fresh while the lists last (no two "… Fjellrev" side by side); after that only the
// whole name has to be unique
const madeName = (taken) => {
  const used = new Set([...taken].flatMap((n) => n.split(' ')));
  const pick = (list) => { const free = list.filter((w) => !used.has(w.toLowerCase())); const from = free.length ? free : list; return from[Math.floor(Math.random() * from.length)]; };
  for (let i = 0; i < 200; i++) {
    const n = `${pick(ADJ)} ${pick(NOUN)}`;
    if (!taken.has(n.toLowerCase())) return n;
  }
  let k = 2; while (taken.has(`gjest ${k}`)) k++; return `Gjest ${k}`;
};
const km = (a, b) => {
  const r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

// what the speaker's phone console may ask the deck to do (the same as the presenter console's buttons)
const REMOTE_ACTIONS = ['next', 'prev', 'goto', 'black', 'overview', 'zoom-out', 'zoom-in', 'zoom-close', 'pause', 'pause-min', 'pause-arena', 'phones-sync', 'state', 'key'];
// the keys the phone console may press: the slides' own (R replay, S sudden death) and the resets
const REMOTE_KEYS = ['r', 's', 'x', 'c', 'v', 'n'];
// the activities a slide opens on the phones; each ends when the talk is on another sheet
const SLIDE_GAMES = ['price', 'heal', 'clicker', 'react', 'pick', 'frame'];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (url.pathname === '/api/sok') return search(url.searchParams.get('q') || '');
    if (url.pathname === '/api/route' && req.method === 'POST') return route(req);
    const room = env.ROOM.get(env.ROOM.idFromName('talk'));
    return room.fetch(req);
  },
};

const UA = { 'user-agent': 'ved-atladeus-demo/1.0 (talk demo)' };

// address suggestions: Kartverket's open address register
async function search(q) {
  q = q.trim().slice(0, 80);
  if (q.length < 3) return json([]);
  const u = `https://ws.geonorge.no/adresser/v1/sok?sok=${encodeURIComponent(q)}&fuzzy=true&treffPerSide=6&utkoordsys=4258`;
  try {
    const r = await fetch(u, { headers: UA, cf: { cacheTtl: 3600, cacheEverything: true } });
    const d = await r.json();
    return json((d.adresser || []).filter((a) => a.representasjonspunkt).map((a) => ({
      adresse: a.adressetekst, sted: titleCase(a.poststed || a.kommunenavn || ''), postnr: a.postnummer,
      lat: a.representasjonspunkt.lat, lon: a.representasjonspunkt.lon,
    })));
  } catch { return json([]); }
}
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase());

// the drive: one router call per leg, in parallel; a straight line when a leg fails
async function route(req) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad request' }, 400); }
  const pts = (body?.points || []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).slice(0, 41);
  const legs = await Promise.all(pts.slice(1).map(async (b, k) => {
    const a = pts[k];
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=simplified&geometries=geojson`,
        { headers: UA, signal: AbortSignal.timeout(7000), cf: { cacheTtl: 86400, cacheEverything: true } });
      const d = await r.json();
      const c = d.routes?.[0]?.geometry?.coordinates;
      if (c?.length > 1) return [a, ...c, b];
    } catch {}
    return [a, b];
  }));
  return json({ legs });
}

// the talk (another origin) reads /api/route, so answers carry an open CORS header
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' },
});

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.recent = new Map(); // ip → last order time (in memory; good enough against double taps)
    // the heartbeat: the TV and the phones send "ping" every few seconds and reconnect when no "pong"
    // comes back (a connection that looks open but is dead); answered here without waking the object
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.deckSeen = new Map(); // deck page (b) → the last message number (q) it sent that arrived
    ctx.blockConcurrencyWhile(async () => {
      this.open = (await ctx.storage.get('open')) ?? false;
      this.orders = (await ctx.storage.get('orders')) ?? [];
      this.theme = (await ctx.storage.get('theme')) ?? DEFAULT_THEME;
      this.vote = (await ctx.storage.get('vote')) ?? { phase: 'idle', votes: {}, chops: {}, contenders: [], endsAt: 0, winner: null };
      this.people = (await ctx.storage.get('people')) ?? {}; // voter → { name, n, t, chops, watch }
      this.alert = (await ctx.storage.get('alert')) ?? null;         // survives hibernation between alarm and tap
      this.watchNames = (await ctx.storage.get('watchNames')) ?? null;
      this.watchSheet = (await ctx.storage.get('watchSheet')) ?? null; // the sheet the shift belongs to
      this.remoteToken = (await ctx.storage.get('remoteToken')) ?? null; // the speaker's phone console
      this.where = (await ctx.storage.get('where')) ?? '';
      this.deckOpen = (await ctx.storage.get('deckOpen')) ?? false;
      this.light = (await ctx.storage.get('light')) ?? null;             // the finale's light-up, while it runs
      this.deckSheet = (await ctx.storage.get('deckSheet')) ?? 0; // html-deck's finale gave every phone the talk (stays, for later)
      this.g = (await ctx.storage.get('game')) ?? null;               // the running room game (price, bug, clicker, arena)
      this.price = (await ctx.storage.get('price')) ?? 129;
      this.talk = (await ctx.storage.get('talk')) ?? false;           // the talk has started: phones show the tip list
      this.tips = (await ctx.storage.get('tips')) ?? [];
      this.questions = (await ctx.storage.get('questions')) ?? [];
      this.recapOn = (await ctx.storage.get('recapOn')) ?? false;   // "Din kveld" has been sent (a reloading phone gets it again)      // the room's questions for the Q&A              // the tips so far, one per slide, in talk order
      // reset counters: N (people-reset) bumps room, X (reset) bumps shop. A phone that missed the
      // reset (locked, closed) sees an older number when it reconnects and forgets its join or orders
      this.roomGen = (await ctx.storage.get('roomGen')) ?? 0;
      this.shopGen = (await ctx.storage.get('shopGen')) ?? 0;
      this.sheet = (await ctx.storage.get('sheet')) ?? null;
      this.pause = (await ctx.storage.get('pause')) ?? { on: false, until: 0 };   // the presenter's break, with a countdown          // the slide the talk is on { n, total, part, title }          // kr per sack; the room can set it            // the talk's current part, for the phones' lobby
    });
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/api/state') return json({ open: this.open, theme: this.theme, price: this.price });
    // which code this room runs (npm run ved:deploy waits until it is the version just deployed)
    if (url.pathname === '/api/version') return json({ id: this.env.CF_VERSION?.id || '' });
    if (url.pathname === '/api/order' && req.method === 'POST') return this.order(req);
    if (url.pathname === '/api/ws') return this.connect(url);
    return json({ error: 'not found' }, 404);
  }

  async order(req) {
    if (!this.open) return json({ error: 'closed' }, 403);
    if (this.orders.length >= MAX_ORDERS) return json({ error: 'full' }, 429);
    const ip = req.headers.get('cf-connecting-ip') || 'local';
    const now = Date.now();
    if (now - (this.recent.get(ip) || 0) < 4000) return json({ error: 'slow down' }, 429);
    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad request' }, 400); }
    const clean = (v, n) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, n);
    const navn = clean(body?.navn, 24), adresse = clean(body?.adresse, 70), sted = clean(body?.sted, 40);
    const lat = Number(body?.lat), lon = Number(body?.lon);
    const sekker = Math.max(1, Math.min(4, Math.round(Number(body?.sekker) || 1)));
    // anywhere in Norway, roughly (Svalbard included)
    if (!adresse || !(lat > 57 && lat < 81 && lon > 3 && lon < 34)) return json({ error: 'adresse' }, 400);
    this.recent.set(ip, now);
    const voter = String(body?.voter ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
    const o = { id: crypto.randomUUID().slice(0, 8), navn, adresse, sted, lat: +lat.toFixed(5), lon: +lon.toFixed(5), sekker, t: now, voter };
    this.orders.push(o);
    await this.ctx.storage.put('orders', this.orders);
    this.send('deck', { type: 'order', order: o });
    return json({ id: o.id });
  }

  connect(url) {
    const role = url.searchParams.get('role');
    if (role === 'deck' && url.searchParams.get('key') !== this.env.DECK_KEY) return json({ error: 'forbidden' }, 403);
    if (role === 'remote') return this.connectRemote(url);
    if (role !== 'deck' && role !== 'customer') return json({ error: 'role' }, 400);
    const [client, server] = Object.values(new WebSocketPair());
    // a phone may hold several orders: ?id=a,b,c (a socket takes at most ten tags)
    const ids = (url.searchParams.get('id') || '').split(',').map((x) => x.replace(/[^a-z0-9-]/gi, '').slice(0, 12)).filter(Boolean).slice(0, 8);
    const voter = (url.searchParams.get('voter') || '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
    this.ctx.acceptWebSocket(server, role === 'deck' ? ['deck'] : ['cust', ...ids.map((x) => `c:${x}`)]);
    server.serializeAttachment({ voter, chopT: 0, chopN: 0, vis: true });
    if (role !== 'deck') this.liveSoon();
    server.send(JSON.stringify(role === 'deck'
      ? this.deckSnapshot()
      : { type: 'state', open: this.open, theme: this.theme, vote: this.public(voter), me: this.people[voter] ? this.person(voter) : null, room: this.roster(), where: this.where, price: this.price, talk: this.talk, tips: this.tips, sheet: this.sheet, pause: this.pauseFor(), game: this.gameFor(voter), recap: this.recapOn && this.people[voter] ? this.recapFor(voter) : null, roomGen: this.roomGen, shopGen: this.shopGen, deckOpen: this.deckOpen, light: this.lightFor(voter) }));
    // a deck that (re)connects learns whether the speaker's phone is already here
    if (role === 'deck') server.send(JSON.stringify({ type: 'remote-on', n: this.ctx.getWebSockets('remote').length }));
    return new Response(null, { status: 101, webSocket: client });
  }

  // the speaker's phone console: only with the token the presenter console paired (its QR code)
  connectRemote(url) {
    const token = String(url.searchParams.get('token') || '');
    if (!this.remoteToken || token.length < 16 || token !== this.remoteToken) return json({ error: 'forbidden' }, 403);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, ['remote']);
    server.send(JSON.stringify({ type: 'remote-hello', deck: this.ctx.getWebSockets('deck').length > 0 }));
    this.send('deck', { type: 'remote-on', n: this.ctx.getWebSockets('remote').length });
    this.remoteLast = '';
    if (!this.remoteTick) this.remoteTick = setInterval(() => this.remoteRoom(), 1000);
    return new Response(null, { status: 101, webSocket: client });
  }
  // what the speaker's phone shows about the room: who is here, and the activity that is open
  remoteRoom() {
    if (!this.ctx.getWebSockets('remote').length) { clearInterval(this.remoteTick); this.remoteTick = null; return; }
    const on = new Set(this.connected()), all = Object.keys(this.people);
    const people = { joined: all.length, on: all.filter((v) => on.has(v)).length, room: all.filter((v) => on.has(v) && this.inRoom(v)).length };
    const g = this.g, v = this.vote;
    let act = null;
    if (g?.kind === 'price') {
      const vals = Object.values(g.votes).sort((a, b) => a - b), mid = vals.length >> 1;
      act = { kind: 'price', title: 'Prisen', n: vals.length, of: people.on, value: vals.length ? (vals.length % 2 ? vals[mid] : Math.round((vals[mid - 1] + vals[mid]) / 2)) : null, close: true };
    } else if (g?.kind === 'react' || g?.kind === 'pick') {
      const counts = {};
      Object.values(g.votes || {}).forEach((b) => { counts[b] = (counts[b] || 0) + 1; });
      const opts = g.kind === 'react' ? g.card.buttons : g.card.items;
      act = { kind: g.kind, title: g.card.title || '', n: Object.keys(g.votes || {}).length, of: people.on, top: opts.map((o) => ({ label: o.label, n: counts[o.k] || 0 })).sort((a, b) => b.n - a.n).slice(0, 4), close: true };
    } else if (g?.kind === 'heal') {
      act = { kind: 'heal', title: 'Finn feilene', n: Object.keys(g.fixed || {}).length, of: 5, tries: g.tries || 0, close: true };
    } else if (g?.kind === 'clicker') {
      act = { kind: 'clicker', title: 'Fjernkontrollen', who: g.holder ? this.who(g.holder).name : '', close: true };
    } else if (g?.kind === 'frame') {
      act = { kind: 'frame', title: g.title || 'Nettsiden', close: true };
    } else if (g && ['arena', 'tio', 'mc'].includes(g.kind)) {
      act = { kind: g.kind, title: { arena: 'Arenaen', tio: 'Token.io', mc: 'Merge Conflict' }[g.kind], phase: g.phase || '' };
    } else if (v.phase === 'open' || v.phase === 'sudden') {
      const t = this.tally();
      act = { kind: 'vote', title: v.phase === 'sudden' ? 'Hogg for favoritten' : 'Designet', n: Object.keys(v.votes).length, of: people.on, top: Object.entries(t).map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n), close: v.phase === 'open' };
    }
    if (this.watchSheet != null && this.watchSheet === this.sheet?.n) act ??= { kind: 'watch', title: 'Vakta', n: Object.values(this.people).filter((p) => Number.isInteger(p.watch)).length };
    const msg = JSON.stringify({ type: 'remote-room', people, act });
    if (msg === this.remoteLast) return;
    this.remoteLast = msg;
    this.send('remote', msg);
  }
  async fromRemote(ws, m) {
    if (m.type === 'ping') { ws.send('{"type":"pong"}'); return; }
    if (m.type === 'mirror-snap') { ws.send(JSON.stringify({ type: 'mirror-snap', m: this.deckSnapshot() })); return; }
    // the console's Salen panel, from the phone (the same handling as from the deck)
    if (['room-live', 'person-away', 'spotlight', 'person-rename', 'person-remove'].includes(m.type)) {
      await this.fromDeck(m, JSON.stringify(m)); // room-live answers to the deck and the phone (sendLive)
      return;
    }
    // close the open activity now, the way its slide would have
    if (m.type === 'room-close') {
      if (this.g && SLIDE_GAMES.includes(this.g.kind)) await this.endSlideGame();
      else if (this.vote.phase === 'open') await this.fromDeck({ type: 'vote-close' }, '');
      this.remoteLast = ''; this.remoteRoom();
      return;
    }
    if (m.type !== 'cmd' || !REMOTE_ACTIONS.includes(m.action)) return;
    const n = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(x) || 0)));
    const c = { type: 'remote-cmd', action: m.action };
    if (m.action === 'goto') { c.index = n(m.index, 0, 500); c.step = n(m.step, 0, 99); }
    if (m.action === 'pause-min') c.min = n(m.min, 0, 10);
    if (m.action === 'key') { if (!REMOTE_KEYS.includes(m.k)) return; c.k = m.k; }
    if (m.action === 'pause-arena') c.game = ['arena', 'tokenio', 'merge'].includes(m.game) ? m.game : 'arena';
    this.send('deck', c);
  }

  async webSocketMessage(ws, raw) {
    // the room ticker for the speaker's phone is a plain timer: it does not survive the object
    // sleeping or restarting while the phone stays connected, so any message starts it again
    if (!this.remoteTick && this.ctx.getWebSockets('remote').length) { this.remoteLast = ''; this.remoteTick = setInterval(() => this.remoteRoom(), 1000); }
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (this.ctx.getTags(ws).includes('remote')) { await this.fromRemote(ws, m); return; }
    if (!this.ctx.getTags(ws).includes('deck')) return this.fromPhone(ws, m); // phones: vote and chop only
    // after a dropped connection the TV sends again what was never confirmed: skip what already arrived
    if (m.b && Number.isInteger(m.q)) {
      if (m.q <= (this.deckSeen.get(m.b) ?? 0)) return;
      this.deckSeen.set(m.b, m.q);
      if (this.deckSeen.size > 20) this.deckSeen.delete(this.deckSeen.keys().next().value);
    }
    // every activity remembers which sheet opened it ("update phones" keeps only the current one's)
    const g0 = this.g;
    await this.fromDeck(m, raw);
    if (this.g && this.g !== g0 && this.g.sheet == null) { this.g.sheet = this.sheet?.n ?? 0; await this.saveGame(); }
  }

  async fromDeck(m, raw) {
    // the speaker's phone console: pair a new token (the old phone is let go), pass the deck's state on
    if (m.type === 'remote-pair' && /^[A-Za-z0-9_-]{16,64}$/.test(String(m.token || ''))) {
      if (m.token === this.remoteToken) { this.send('deck', { type: 'remote-on', n: this.ctx.getWebSockets('remote').length }); return; }
      this.remoteToken = m.token;
      await this.ctx.storage.put('remoteToken', m.token);
      for (const w of this.ctx.getWebSockets('remote')) { try { w.close(4001, 'paired again'); } catch {} }
      this.send('deck', { type: 'remote-on', n: 0 });
      return;
    }
    if (['remote-deck', 'remote-state', 'remote-progress', 'remote-pause'].includes(m.type)) { this.send('remote', raw); return; }
    // during "update phones" the replayed slide's cleanup must not end what it is about to keep
    if (this.sync && ((/-end$/.test(m.type) && !/^(arena|tio|sync)-/.test(m.type)) || ['price-close', 'vote-close', 'light-off'].includes(m.type))) return;
    if (m.type === 'open' || m.type === 'close') {
      this.open = m.type === 'open';
      await this.ctx.storage.put('open', this.open);
      this.send('cust', { type: 'state', open: this.open });
      this.send('deck', { type: 'state', open: this.open });
    }
    if (m.type === 'vote-open' && !(this.sync && this.vote.phase === 'open')) {
      this.vote = { phase: 'open', votes: {}, chops: {}, contenders: [...THEMES], endsAt: 0, winner: null, sheet: this.sheet?.n ?? null }; // its slide: another sheet closes it
      await this.saveVote();
    }
    if (m.type === 'vote-close' && this.vote.phase === 'open') await this.closeVote();
    if (m.type === 'vote-open' || m.type === 'vote-close' || m.type === 'sudden-start') this.looks = {};
    if (m.type === 'spill') this.send('cust', { type: 'spill', lines: (Array.isArray(m.lines) ? m.lines : []).slice(0, 80).map((l) => String(l).slice(0, 80)) });
    if (m.type === 'spill-end') this.send('cust', { type: 'spill-end' });
    // straight to sudden death, all four in it (the presenter's choice instead of a regular vote)
    if (m.type === 'sudden-start' && (this.vote.phase === 'idle' || this.vote.phase === 'open' || this.vote.phase === 'closed')) {
      this.vote = { phase: 'sudden', votes: {}, chops: Object.fromEntries(THEMES.map((k) => [k, 0])), contenders: [...THEMES], endsAt: Date.now() + SUDDEN_MS, winner: null, only: true };
      await this.ctx.storage.setAlarm(this.vote.endsAt + 200);
      await this.saveVote();
    }
    // the presenter picks a look by hand (the console's Design switch)
    if (m.type === 'theme-set' && THEMES.includes(m.theme)) {
      this.theme = m.theme;
      await this.ctx.storage.put('theme', this.theme);
      this.send('cust', { type: 'theme', theme: this.theme });
      this.send('deck', { type: 'theme', theme: this.theme });
    }
    if (m.type === 'vote-reset') {
      this.vote = { phase: 'idle', votes: {}, chops: {}, contenders: [], endsAt: 0, winner: null };
      this.theme = DEFAULT_THEME;
      await this.ctx.storage.put('theme', this.theme);
      await this.saveVote();
      this.send('cust', { type: 'theme', theme: this.theme });
      this.send('deck', { type: 'theme', theme: this.theme });
    }
    // ---- the room ----
    if (m.type === 'watch-start' && Array.isArray(m.sessions) && m.sessions.length) {
      const names = m.sessions.map((x) => String(x).slice(0, 24));
      Object.entries(this.people).sort((a, b) => a[1].n - b[1].n).forEach(([v, p], i) => { p.watch = i % names.length; });
      this.watchNames = names;
      this.watchSheet = this.sheet?.n ?? null;
      await this.ctx.storage.put('watchSheet', this.watchSheet);
      await this.ctx.storage.put('people', this.people);
      await this.ctx.storage.put('watchNames', names);
      this.eachPhone((ws, v) => { const p = this.people[v]; if (p) ws.send(JSON.stringify({ type: 'watch', k: p.watch, session: names[p.watch] })); });
      const roster = names.map((n, k) => Object.values(this.people).filter((p) => p.watch === k).map((p) => p.name || 'Gjest'));
      this.send('deck', { type: 'watch-roster', roster });
    }
    if (m.type === 'watch-alert' && Number.isInteger(m.k)) {
      await this.calmAlert(); // the last one, if nobody took it
      this.alert = { k: m.k, t: Date.now(), acked: false };
      await this.ctx.storage.put('alert', this.alert);
      const msg = JSON.stringify({ type: 'watch-alert', k: m.k, session: this.watchNames?.[m.k] || `Session ${m.k + 1}`, text: String(m.text || '').slice(0, 80) });
      this.eachPhone((ws, v) => { if (this.people[v]?.watch === m.k) ws.send(msg); });
    }
    if (m.type === 'watch-calm') await this.calmAlert();
    if (m.type === 'watch-end') await this.endWatch();
    if (m.type === 'light') {
      // a synchronised light-up: each phone gets its place in the join order, for the wave. It is
      // kept while it runs, so a phone that connects late (woken, reloaded, new) joins in on the beat.
      this.light = { mode: m.mode || 'wave', start: Date.now() + (Number(m.delay) || 1500), dur: Math.min(Number(m.dur) || 14000, 600000), total: Object.keys(this.people).length || 1 };
      await this.ctx.storage.put('light', this.light);
      this.eachPhone((ws, v) => { const l = this.lightFor(v); if (l) ws.send(JSON.stringify(l)); });
    }
    if (m.type === 'light-off') { this.light = null; await this.ctx.storage.delete('light'); this.send('cust', { type: 'light-off' }); }
    if (['price-open', 'price-close', 'heal-start', 'heal-end', 'clicker-start', 'clicker-end', 'react-start', 'react-end', 'pick-start', 'pick-end', 'frame', 'frame-end'].includes(m.type)) {
      const before = this.g;
      await this.deckGame(m);
      // a slide's activity belongs to that slide (see endSlideGame)
      if (this.g && this.g !== before && SLIDE_GAMES.includes(this.g.kind)) { this.g.sheet = this.sheet?.n ?? null; await this.saveGame(); }
    }
    if (typeof m.type === 'string' && m.type.startsWith('arena-')) await this.arenaDeck(m, raw);
    if (typeof m.type === 'string' && m.type.startsWith('tio-')) await this.tioDeck(m, raw);
    if (typeof m.type === 'string' && m.type.startsWith('mc-')) await this.mcDeck(m, raw);
    // the tip list on the phones: the talk starts (title's first click), then each tip slide adds one
    if (m.type === 'talk') {
      this.talk = !!m.on; await this.ctx.storage.put('talk', this.talk);
      this.send('cust', { type: 'talk', on: this.talk, tips: this.tips });
    }
    if (m.type === 'sheet') {
      const clean = (v, n) => String(v ?? '').slice(0, n);
      this.sheet = { n: Number(m.n) || 0, total: Number(m.total) || 0, part: clean(m.part, 30), title: clean(m.title, 60) };
      await this.ctx.storage.put('sheet', this.sheet);
      this.send('cust', { type: 'sheet', sheet: this.sheet });
      // the talk on the phones belongs to the sheet that opened it: any other sheet takes it away
      // (also if that sheet's own deck-close never came: a closed tab, an older deck page)
      if (this.deckOpen && this.sheet.n !== this.deckSheet) await this.setDeckOpen(false);
      // the talk moved on: whatever the break was, it is over
      if (this.pause?.on) await this.pauseOff();
      // a slide's activity ends when the talk is on another sheet (also if its own close never came)
      if (this.g && SLIDE_GAMES.includes(this.g.kind) && this.g.sheet !== this.sheet.n) await this.endSlideGame();
      if (this.vote.phase === 'open' && this.vote.sheet !== this.sheet.n) await this.closeVote(); // the design vote, too
      // the watch belongs to its sheet: any other sheet ends the shift (also if its watch-end never came)
      if (this.watchSheet != null && this.sheet.n !== this.watchSheet) await this.endWatch();
    }
    if (m.type === 'tip' && m.id) {
      const clean = (v, n) => String(v ?? '').slice(0, n);
      const t = { id: clean(m.id, 40), n: Number(m.n) || 0, total: Number(m.total) || 0, part: clean(m.part, 30), text: clean(m.text, 140), em: clean(m.em, 60) };
      this.tips = [...this.tips.filter((x) => x.id !== t.id), t].sort((a, b) => a.n - b.n);
      await this.ctx.storage.put('tips', this.tips);
      this.send('cust', { type: 'tip', tip: t });
    }
    if (m.type === 'where') { this.where = String(m.label || '').slice(0, 40); await this.ctx.storage.put('where', this.where); this.send('cust', { type: 'where', label: this.where }); }
    if (m.type === 'awards-end') this.send('cust', { type: 'awards-end' });
    if (m.type === 'awards') {
      const list = this.awards();
      this.send('deck', { type: 'awards', list });
      this.eachPhone((ws, v) => { const won = list.filter((a) => a.voter === v); if (won.length) ws.send(JSON.stringify({ type: 'award', titles: won.map((a) => a.title) })); });
    }
    // the room panel
    if (m.type === 'room-live') this.sendLive();
    if (m.type === 'person-rename') {
      const v = this.byShort(m.id), name = cleanName(m.name);
      if (!v || !name) return;
      Object.assign(this.people[v], { name, made: false, lock: true });
      await this.ctx.storage.put('people', this.people);
      const p = this.person(v);
      this.send('deck', { type: 'joined', p, again: true });
      this.send('cust', { type: 'room-joined', p });
      this.eachPhone((ws, x) => { if (x === v) ws.send(JSON.stringify({ type: 'me', me: p, total: Object.keys(this.people).length })); });
      this.sendLive();
    }
    if (m.type === 'person-remove') {
      const v = this.byShort(m.id);
      if (!v) return;
      delete this.people[v];
      await this.ctx.storage.put('people', this.people);
      this.eachPhone((ws, x) => { if (x === v) ws.send(JSON.stringify({ type: 'room-reset', roomGen: this.roomGen })); });
      this.send('cust', { type: 'room', room: this.roster() });
      this.send('deck', { type: 'people', people: this.roster() });
      this.sendLive();
    }
    if (m.type === 'person-away') {
      const v = this.byShort(m.id);
      if (!v) return;
      Object.assign(this.people[v], { away: !!m.away, awayLock: true });
      await this.ctx.storage.put('people', this.people);
      const p = this.person(v);
      this.eachPhone((ws, x) => { if (x === v) ws.send(JSON.stringify({ type: 'me', me: p, total: Object.keys(this.people).length })); });
      this.sendLive();
    }
    if (m.type === 'spotlight') {
      const v = this.byShort(m.id);
      if (!v) return;
      this.eachPhone((ws, x) => { if (x === v) ws.send(JSON.stringify({ type: 'spotlight' })); });
      this.send('deck', { type: 'spotlight', p: this.person(v) });
    }
    if (m.type === 'recap') {
      this.recapOn = true; await this.ctx.storage.put('recapOn', true);
      this.eachPhone((ws, v) => { if (v && this.people[v]) ws.send(JSON.stringify({ type: 'recap', facts: this.recapFor(v) })); });
    }
    if (m.type === 'deck-open' || m.type === 'deck-close') await this.setDeckOpen(m.type === 'deck-open');
    if (m.type === 'people-reset') {
      await this.setDeckOpen(false);
      this.light = null; await this.ctx.storage.delete('light');
      this.recapOn = false; await this.ctx.storage.put('recapOn', false);
      // a new run: the room, the talk's start and the tip list all go
      this.talk = false; this.tips = []; this.questions = [];
      await this.ctx.storage.put('talk', false); await this.ctx.storage.put('tips', []); await this.ctx.storage.put('questions', []);
      this.send('cust', { type: 'talk', on: false, tips: [] });
      this.roomGen++; await this.ctx.storage.put('roomGen', this.roomGen);
      this.people = {}; await this.ctx.storage.put('people', this.people); this.send('deck', { type: 'roster', people: [] }); this.send('cust', { type: 'room-reset', roomGen: this.roomGen }); }
    if (m.type === 'reset') {
      this.orders = [];
      this.shopGen++; await this.ctx.storage.put('shopGen', this.shopGen);
      this.price = 129; await this.ctx.storage.put('price', this.price);
      await this.ctx.storage.put('orders', this.orders);
      this.send('cust', { type: 'reset', shopGen: this.shopGen });
      this.send('deck', { type: 'snapshot', open: this.open, orders: [] });
    }
    // a fresh deck page: the games it simulated died with the old page, and it starts unpaused
    if (m.type === 'deck-boot') {
      if (this.deckOpen) await this.setDeckOpen(false); // a fresh deck page: the phones' copy goes too
      if (this.light) { this.light = null; await this.ctx.storage.delete('light'); this.send('cust', { type: 'light-off' }); }
      if (this.g?.kind === 'arena') { this.g = null; await this.saveGame(); this.send('cust', { type: 'arena-end', winner: '', name: '' }); }
      if (this.g?.kind === 'tio') { this.g = null; await this.saveGame(); this.send('cust', { type: 'tio-end', winner: '', name: '', ranks: [] }); }
      if (this.g?.kind === 'mc') { this.g = null; await this.saveGame(); this.send('cust', { type: 'mc-end', name: '' }); }
      if (this.pause?.on) await this.pauseOff();
      if (this.watchSheet != null) await this.endWatch();
      if (this.g && SLIDE_GAMES.includes(this.g.kind)) await this.endSlideGame();
      if (this.vote.phase === 'open') await this.closeVote();
    }
    // update phones: the deck replays its current step between these two (see the top)
    if (m.type === 'sync-start') this.sync = { before: this.g, kept: false };
    if (m.type === 'sync-end') {
      // an activity from another sheet than the one the talk is on is stale: closed
      if (this.sync && !m.keep && this.g && this.g === this.sync.before && !this.sync.kept && this.g.sheet !== this.sheet?.n) { this.g = null; await this.saveGame(); }
      this.sync = null;
      this.send('cust', { type: 'resync' });
    }
    // the break: every phone shows the countdown; the presenter can drag it while it runs
    if (m.type === 'pause') {
      const left = Math.max(0, Math.min(90 * 60000, Number(m.left) || 0));
      this.pause = { on: !!m.on, until: Date.now() + left };
      await this.ctx.storage.put('pause', this.pause);
      this.send('cust', { type: 'pause', ...(this.pauseFor() || { on: false }) });
    }
    // the launch stack (ship slide): a quiet card on every phone with the three services and links
    if (m.type === 'stack' || m.type === 'stack-end') this.send('cust', { type: m.type });
    // a message to every open phone: { type: 'broadcast', app, title, text } (the talk's own buzzes)
    if (m.type === 'broadcast') {
      this.send('cust', { type: 'notify', app: String(m.app || '').slice(0, 20), title: String(m.title || '').slice(0, 60), text: String(m.text || '').slice(0, 140), all: true });
    }
    // the delivery SMS (goal slide): one person in the room gets it on their phone, addressed by
    // name: { type: 'sms', text } with {name} in the text. Picked at random, a name they typed and a
    // phone in front first.
    // deck ← { type: 'sms-to', p } (p null: no phone on the line)
    if (m.type === 'sms') {
      const tiers = [];
      for (const ws of this.ctx.getWebSockets('cust')) {
        const a = ws.deserializeAttachment() || {};
        const p = a.voter && this.people[a.voter];
        if (!p?.name) continue;
        // in the room beats on the network; then a name they typed beats a made-up one; in front beats in the background
        const k = (p.away ? 0 : 4) + (p.made ? 0 : 2) + (a.vis !== false ? 1 : 0);
        (tiers[k] ||= new Set()).add(a.voter);
      }
      const pool = [...([7, 6, 5, 4, 3, 2, 1, 0].map((k) => tiers[k]).find((t) => t?.size) || [])];
      const to = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
      if (to) {
        const name = this.people[to].name;
        const msg = JSON.stringify({ type: 'notify', title: 'Ved.', text: String(m.text || '').replace('{name}', name).slice(0, 140) });
        this.eachPhone((ws, v) => { if (v === to) ws.send(msg); });
      }
      this.send('deck', { type: 'sms-to', p: to ? this.who(to) : null });
    }
    // a message to the phones behind some orders: { type: 'notify', ids: [...], title, text, deliver? }
    if (m.type === 'notify' && Array.isArray(m.ids)) {
      const msg = { type: 'notify', title: String(m.title || '').slice(0, 60), text: String(m.text || '').slice(0, 140) };
      // deliver: the truck reached this stop; the phone plays the delivery of this order (js/deliver.js)
      for (const id of m.ids.slice(0, MAX_ORDERS)) {
        const o = m.deliver && this.orders.find((x) => x.id === id);
        this.send(`c:${id}`, o ? { ...msg, deliver: { sekker: o.sekker, adresse: o.adresse, sted: o.sted || '', navn: o.navn || '' } } : msg);
      }
    }
  }

  // ---- the vote ----
  tally() {
    const t = Object.fromEntries(THEMES.map((k) => [k, 0]));
    Object.values(this.vote.votes).forEach((c) => { if (c in t) t[c]++; });
    return t;
  }
  // what a phone (or the deck) may see: counts, never who voted for what; a phone also gets its own vote
  public(voter = null) {
    const v = this.vote;
    return { phase: v.phase, tally: this.tally(), chops: v.chops, contenders: v.contenders, endsAt: v.endsAt, winner: v.winner, only: !!v.only, mine: voter ? v.votes[voter] ?? null : undefined, now: Date.now() };
  }
  async saveVote() {
    await this.ctx.storage.put('vote', this.vote);
    this.send('deck', { type: 'vote-state', vote: this.public() });
    for (const ws of this.ctx.getWebSockets('cust')) {
      const a = ws.deserializeAttachment() || {};
      try { ws.send(JSON.stringify({ type: 'vote-state', vote: this.public(a.voter) })); } catch {}
    }
  }
  async fromPhone(ws, m) {
    const a = ws.deserializeAttachment() || {};
    const v = this.vote;
    if (m.type === 'away' && a.voter && this.people[a.voter]) {
      Object.assign(this.people[a.voter], { away: !!m.away, awayLock: true }); // their own change now, so a reconnect keeps it
      await this.ctx.storage.put('people', this.people);
      ws.send(JSON.stringify({ type: 'me', me: this.person(a.voter), total: Object.keys(this.people).length }));
      this.liveSoon();
      return;
    }
    if (m.type === 'join' && a.voter) {
      // joined before the room was emptied: ask for a name again instead of coming back
      if (typeof m.gen === 'number' && m.gen !== this.roomGen) { ws.send(JSON.stringify({ type: 'room-reset', roomGen: this.roomGen })); return; }
      const name = cleanName(m.name);
      const known = this.people[a.voter];
      const p = known ?? { n: Object.keys(this.people).length + 1, t: Date.now(), chops: 0 };
      if (known?.lock) { /* the presenter renamed this one: keep it */ }
      else if (name) { p.name = name; p.made = false; }
      // where they follow from: the phone says so on join; the presenter's setting wins (awayLock)
      if (!p.awayLock && typeof m.away === 'boolean') p.away = m.away;
      if (!name && !p.name) { // no name (skipped, or refused by the filter with none from before)
        // a made-up name, unique in the room (a reconnecting phone keeps the one it got)
        const taken = new Set(Object.entries(this.people).filter(([v]) => v !== a.voter).map(([, q]) => String(q.name || '').toLowerCase()));
        p.name = madeName(taken); p.made = true;
      }
      this.people[a.voter] = p;
      await this.ctx.storage.put('people', this.people);
      this.send('deck', { type: 'joined', p: this.person(a.voter), again: !!known });
      this.send('cust', { type: 'room-joined', p: this.person(a.voter) }); // the lobby on every phone
      ws.send(JSON.stringify({ type: 'me', me: this.person(a.voter), total: Object.keys(this.people).length }));
      this.liveSoon();
      return;
    }
    // the page went to the background, or came back (the panel shows who is awake)
    if (m.type === 'vis') { a.vis = !!m.on; ws.serializeAttachment(a); this.liveSoon(); return; }
    if (['price', 'heal-circle', 'clicker-next', 'react', 'pick'].includes(m.type) && a.voter) return this.phoneGame(ws, a.voter, m);
    if (m.type === 'question' && a.voter) {
      // a question for the Q&A: kept short and clean, at most one every 3 s per phone, no name
      const text = String(m.text ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const now = Date.now();
      // never silent: the phone says "Sendt" only on question-ok, and explains anything else
      if (now - (a.qT || 0) < 3000) { ws.send(JSON.stringify({ type: 'question-no', why: 'slow' })); return; }
      if (text.length < 3 || BLOCK.test(text) || this.questions.length >= 100) { ws.send(JSON.stringify({ type: 'question-no', why: 'bad' })); return; }
      a.qT = now; ws.serializeAttachment(a);
      // which sheet the talk was on when it was asked (the deck sends 'sheet' on every slide)
      const sh = this.sheet ? { n: this.sheet.n, title: this.sheet.title } : null;
      const q = { id: crypto.randomUUID().slice(0, 8), text, t: now, sheet: sh };
      this.questions.push(q);
      await this.ctx.storage.put('questions', this.questions);
      this.send('deck', { type: 'question', q });
      ws.send(JSON.stringify({ type: 'question-ok' }));
      return;
    }
    if (['apos', 'afire', 'acheer'].includes(m.type) && a.voter && this.g?.kind === 'arena') return this.arenaPhone(ws, a, m);
    // Token.io: the stick (x, y in −100…100, b = boost) and the ability button, straight to the deck
    // Merge Conflict: joining and the secret pick, straight to the deck
    if (['mjoin', 'mpick'].includes(m.type) && a.voter && this.g?.kind === 'mc') {
      const id = a.voter.slice(0, 6);
      const k = ['impl', 'test', 'refac'].includes(m.k) ? m.k : null;
      if (m.type === 'mjoin') this.send('deck', { type: 'mjoin', id });
      if (m.type === 'mpick' && k) this.send('deck', { type: 'mpick', id, k });
      return;
    }
    if (['tin', 'tab'].includes(m.type) && a.voter && this.g?.kind === 'tio') {
      const n = (x) => Math.max(-100, Math.min(100, Math.round(Number(x) || 0)));
      this.send('deck', m.type === 'tab' ? { type: 'tab', id: a.voter.slice(0, 6) } : { type: 'tin', id: a.voter.slice(0, 6), x: n(m.x), y: n(m.y), b: m.b ? 1 : 0 });
      return;
    }
    if (m.type === 'watch-ack' && this.alert && !this.alert.acked && m.k === this.alert.k && this.people[a.voter]?.watch === m.k) {
      this.alert.acked = true;
      await this.ctx.storage.put('alert', this.alert);
      this.send('deck', { type: 'watch-acked', k: m.k, name: this.people[a.voter].name || 'Gjest', ms: Date.now() - this.alert.t });
      const done = JSON.stringify({ type: 'watch-done', k: m.k, by: this.people[a.voter].name || 'Gjest' });
      this.eachPhone((w, vv) => { if (this.people[vv]?.watch === m.k) w.send(done); });
      return;
    }
    if (m.type === 'look' && a.voter && v.phase === 'open') {
      const k = THEMES.includes(m.k) ? m.k : null;
      if ((this.looks ||= {})[a.voter] === k) return;
      this.looks[a.voter] = k;
      this.send('deck', { type: 'look', id: a.voter.slice(0, 6), n: this.people[a.voter]?.n || 0, k });
      return;
    }
    if (m.type === 'vote' && v.phase === 'open' && a.voter && THEMES.includes(m.choice)) {
      // a vote ends the looking: the dot leaves (the log takes over)
      if (this.looks?.[a.voter]) { this.looks[a.voter] = null; this.send('deck', { type: 'look', id: a.voter.slice(0, 6), n: this.people[a.voter]?.n || 0, k: null }); }
      const prev = v.votes[a.voter] ?? null;
      if (prev === m.choice) return;
      v.votes[a.voter] = m.choice;
      this.note(a.voter, { vote: m.choice });
      this.send('deck', { type: 'voted', choice: m.choice, prev, p: this.people[a.voter] ? this.who(a.voter) : null }); // p: the log carries the thrower's name on the TV
      await this.saveVote();
    }
    if (m.type === 'chop' && v.phase === 'sudden' && v.contenders.includes(m.choice) && Date.now() < v.endsAt) {
      // at most 12 chops a second per phone: fast thumbs, not scripts
      const now = Date.now();
      if (now - a.chopT > 1000) { a.chopT = now; a.chopN = 0; }
      if (++a.chopN > 12) return;
      ws.serializeAttachment(a);
      v.chops[m.choice] = (v.chops[m.choice] || 0) + 1;
      if (this.people[a.voter]) this.people[a.voter].chops = (this.people[a.voter].chops || 0) + 1;
      this.send('deck', { type: 'chopped', choice: m.choice });
      // the running count goes out at most every 250 ms
      if (!this.chopTimer) this.chopTimer = setTimeout(async () => { this.chopTimer = null; await this.saveVote(); }, 250);
    }
  }
  async closeVote() {
    const t = this.tally();
    const max = Math.max(...Object.values(t));
    const top = THEMES.filter((k) => t[k] === max);
    if (max === 0) return this.finish(DEFAULT_THEME);
    if (top.length === 1) return this.finish(top[0]);
    // a tie: sudden death between the tied contenders
    this.vote.phase = 'sudden';
    this.vote.contenders = top;
    this.vote.chops = Object.fromEntries(top.map((k) => [k, 0]));
    this.vote.endsAt = Date.now() + SUDDEN_MS;
    await this.ctx.storage.setAlarm(this.vote.endsAt + 200);
    await this.saveVote();
  }
  async alarm() {
    if (this.vote.phase !== 'sudden') return;
    const c = this.vote.chops;
    const max = Math.max(...Object.values(c));
    const top = this.vote.contenders.filter((k) => c[k] === max);
    // still tied: the default if it is in the running, else the first of them
    await this.finish(top.length === 1 ? top[0] : (top.includes(DEFAULT_THEME) ? DEFAULT_THEME : top[0]));
  }
  async finish(winner) {
    this.vote.phase = 'closed';
    this.vote.winner = winner;
    this.theme = winner;
    await this.ctx.storage.put('theme', this.theme);
    await this.saveVote();
    this.send('cust', { type: 'theme', theme: this.theme });
    this.send('deck', { type: 'theme', theme: this.theme });
  }

  // ---- room games: one runs at a time, kept in storage (the object sleeps between messages) ----
  //   price   the room sets the price of a sack: a slider on every phone, the median wins
  //   heal    ring rundt feilen: five bugs on the order page; a ring round one heals it on every phone
  //   clicker one random phone gets the deck's next button for a single click
  async saveGame() { if (this.g) await this.ctx.storage.put('game', this.g); else await this.ctx.storage.delete('game'); }
  // the phones on the line now, in join order (named people first, then the rest)
  connected() {
    const seen = new Set();
    for (const ws of this.ctx.getWebSockets('cust')) { const a = ws.deserializeAttachment() || {}; if (a.voter) seen.add(a.voter); }
    const n = (v) => this.people[v]?.n ?? 1e9;
    return [...seen].sort((x, y) => n(x) - n(y));
  }
  // a person's moments, kept as they happen (saved a moment later, so a busy round writes once)
  note(v, patch) {
    if (!v || !this.people[v]) return;
    Object.assign(this.people[v], patch);
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => this.ctx.storage.put('people', this.people), 600);
  }
  // the room as the panel sees it: everyone who joined, if their phone is on the line, and if it is in front
  liveList() {
    const on = new Map();
    for (const ws of this.ctx.getWebSockets('cust')) {
      const a = ws.deserializeAttachment() || {};
      if (a.voter) on.set(a.voter, (on.get(a.voter) || false) || a.vis !== false);
    }
    return Object.entries(this.people).map(([v, p]) => ({ id: v.slice(0, 6), name: p.name || '', n: p.n, on: on.has(v), vis: !!on.get(v), made: !!p.made, lock: !!p.lock, away: !!p.away }))
      .sort((x, y) => x.n - y.n);
  }
  sendLive() { clearTimeout(this.liveTimer); this.liveTimer = null; const msg = JSON.stringify({ type: 'room-live', list: this.liveList() }); this.send('deck', msg); this.send('remote', msg); }
  liveSoon() { if (!this.liveTimer) this.liveTimer = setTimeout(() => this.sendLive(), 800); }
  byShort(id) { id = String(id || '').slice(0, 6); return id ? Object.keys(this.people).find((x) => x.slice(0, 6) === id) : undefined; }
  // "Din kveld": one person's evening, as facts (the phone writes the sentences)
  recapFor(v) {
    const p = this.people[v] || {}, mine = this.orders.filter((o) => o.voter === v);
    const awards = this.awards().filter((a) => a.voter === v).map((a) => a.title);
    return {
      name: p.name || '', n: p.n || 0, total: Object.keys(this.people).length,
      vote: p.vote || null, theme: this.theme, price: p.price || null, roomPrice: this.price,
      healMs: p.healMs || null, trust: !!p.trustT, chops: p.chops || 0,
      orders: mine.length ? { n: mine.length, sacks: mine.reduce((s, o) => s + (o.sekker || 0), 0), sted: mine[0].sted || '' } : null,
      pick: p.pick || null, arena: p.arenaWin ? { rank: 1 } : p.arena || null, tio: p.tio || null, mc: p.mc || null, awards,
    };
  }
  who(v) { const p = this.people[v]; return { id: v.slice(0, 6), name: p?.name || 'Gjest', n: p?.n || 0 }; }
  gameFor(v) {
    const g = this.g;
    if (!g || !v) return null;
    if (g.kind === 'price') return { type: 'price-open', mine: g.votes[v] ?? null, price: this.price };
    if (g.kind === 'heal') return Date.now() - g.t < 4 * 60000 ? { type: 'heal-start', fixed: Object.keys(g.fixed) } : null; // a round left open is over after 4 min
    if (g.kind === 'clicker' && g.holder === v) return { type: 'clicker' };
    if (g.kind === 'frame') return Date.now() - g.t < 15 * 60000 ? { type: 'frame', url: g.url, title: g.title } : null;
    if (g.kind === 'react') return Date.now() - g.t < 10 * 60000 ? { type: 'react-start', ...g.card, mine: g.votes[v] ?? null } : null;
    if (g.kind === 'pick') return Date.now() - g.t < 15 * 60000 ? { type: 'pick-start', ...g.card, mine: g.votes[v] ?? null } : null;
    if (g.kind === 'arena') return { type: 'arena', phase: g.phase, R: g.R, at: g.at, now: Date.now(), out: g.out?.[v.slice(0, 6)] || null };
    if (g.kind === 'tio') return { type: 'tio', phase: g.phase, at: g.at, dur: g.dur, now: Date.now() };
    if (g.kind === 'mc') return { type: 'mc', phase: g.phase, last: g.last || null, age: g.lastAt ? Date.now() - g.lastAt : 0 }; // age: how old last is, so a countdown in it can be shortened
    return null;
  }
  async deckGame(m) {
    // during "update phones": the activity that is already running is kept, with its votes
    if (this.sync && this.g && this.g === this.sync.before) {
      const same = { 'price-open': 'price', 'heal-start': 'heal', 'clicker-start': 'clicker', 'react-start': 'react', 'pick-start': 'pick', 'frame': 'frame' }[m.type];
      const id = this.g.card?.id;
      if (same && same === this.g.kind && (!id || id === String(m.id ?? '').slice(0, 24)) && (m.type !== 'frame' || this.g.url === m.url)) {
        this.sync.kept = true;
        // the replayed slide counts from zero: send it the votes it already had
        const g = this.g;
        for (const [v, b] of Object.entries(g.votes || {})) {
          if (g.kind === 'pick') this.send('deck', { type: 'pick-vote', id: g.card.id, p: this.who(v), b, prev: null });
          if (g.kind === 'react') this.send('deck', { type: 'react-vote', id: g.card.id, p: this.who(v), b, prev: null });
          if (g.kind === 'price') this.send('deck', { type: 'price-vote', p: this.who(v), kr: b });
        }
        return;
      }
    }
    if (m.type === 'price-open') {
      this.g = { kind: 'price', votes: {} };
      await this.saveGame();
      this.send('cust', { type: 'price-open', mine: null, price: this.price });
      this.send('deck', { type: 'price-state', votes: [] });
    }
    if (m.type === 'price-close' && this.g?.kind === 'price') {
      const vals = Object.values(this.g.votes).sort((a, b) => a - b);
      if (vals.length) {
        const mid = vals.length >> 1;
        this.price = vals.length % 2 ? vals[mid] : Math.round((vals[mid - 1] + vals[mid]) / 20) * 10;
        await this.ctx.storage.put('price', this.price);
      }
      const votes = this.g.votes;
      this.g = null; await this.saveGame();
      this.eachPhone((ws, v) => ws.send(JSON.stringify({ type: 'price-set', price: this.price, mine: votes[v] ?? null })));
      this.send('deck', { type: 'price-set', price: this.price, count: vals.length });
    }
    if (m.type === 'heal-start') {
      this.g = { kind: 'heal', t: Date.now(), fixed: {}, tries: 0 };
      this.healLast = new Map();
      await this.saveGame();
      this.send('cust', { type: 'heal-start', fixed: [] });
    }
    if (m.type === 'frame') {
      // only the speaker's own sites, and only over https
      let url = '';
      try { const u = new URL(String(m.url || '')); if (u.protocol === 'https:' && /(^|\.)atladeus\.com$/.test(u.hostname)) url = u.href; } catch {}
      if (!url) return;
      this.g = { kind: 'frame', t: Date.now(), url, title: String(m.title || '').slice(0, 40) };
      await this.saveGame();
      this.send('cust', { type: 'frame', url, title: this.g.title });
    }
    if (m.type === 'react-start') {
      const str = (x, n) => String(x ?? '').slice(0, n);
      const buttons = (Array.isArray(m.buttons) ? m.buttons : []).slice(0, 3)
        .map((b) => ({ k: str(b?.k, 10), label: str(b?.label, 16) })).filter((b) => b.k && b.label);
      const card = { id: str(m.id, 24), from: str(m.from, 30), title: str(m.title, 40), text: str(m.text, 320), buttons };
      if (!buttons.length) return;
      this.g = { kind: 'react', t: Date.now(), card, votes: {} };
      await this.saveGame();
      this.send('cust', { type: 'react-start', ...card, mine: null });
    }
    if (m.type === 'pick-start') {
      const str = (x, n) => String(x ?? '').slice(0, n);
      const items = (Array.isArray(m.items) ? m.items : []).slice(0, 40)
        .map((b) => ({ k: str(b?.k, 10), label: str(b?.label, 60) })).filter((b) => b.k && b.label);
      if (!items.length) return;
      const card = { id: str(m.id, 24), title: str(m.title, 60), items };
      this.g = { kind: 'pick', t: Date.now(), card, votes: {} };
      await this.saveGame();
      this.send('cust', { type: 'pick-start', ...card, mine: null });
    }
    if (m.type === 'clicker-start') {
      const all = this.connected();
      const room = all.filter((v) => this.inRoom(v));
      const phones = room.length ? room : all; // the remote goes to someone in the room
      const named = phones.filter((v) => this.people[v]?.name);
      const pool = named.length ? named : phones;
      const holder = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
      this.g = holder ? { kind: 'clicker', holder } : null;
      await this.saveGame();
      if (holder) this.send('cust', { type: 'clicker-pick', holder: holder.slice(0, 6) });
      this.eachPhone((ws, v) => { if (v === holder) ws.send(JSON.stringify({ type: 'clicker' })); });
      this.send('deck', { type: 'clicker-holder', p: holder ? this.who(holder) : null });
    }
    if (m.type.endsWith('-end')) {
      const kind = m.type.slice(0, -4);
      if (this.g?.kind === kind) { this.g = null; await this.saveGame(); }
      this.send('cust', { type: m.type });
    }
  }
  async phoneGame(ws, v, m) {
    const g = this.g;
    if (!g) return;
    if (m.type === 'price' && g.kind === 'price') {
      const kr = Math.max(50, Math.min(300, Math.round(Number(m.kr) / 10) * 10 || 130));
      if (g.votes[v] === kr) return;
      g.votes[v] = kr;
      this.note(v, { price: kr });
      this.send('deck', { type: 'price-vote', p: this.who(v), kr });
      if (!this.priceTimer) this.priceTimer = setTimeout(async () => { this.priceTimer = null; await this.saveGame(); }, 400);
    }
    if (m.type === 'heal-circle' && g.kind === 'heal') {
      // one ring a second per phone, and never more than 60 in a round
      const now = Date.now();
      this.healLast ??= new Map();
      const last = this.healLast.get(v) || { t: 0, n: 0 };
      if (now - last.t < 900 || last.n >= 60) { ws.send(JSON.stringify({ type: 'heal-miss', reason: 'slow' })); return; }
      this.healLast.set(v, { t: now, n: last.n + 1 });
      const pts = (Array.isArray(m.pts) ? m.pts : []).slice(0, 80)
        .map((q) => [Math.max(0, Math.min(HEAL_W, Math.round(Number(q?.[0]) || 0))), Math.max(0, Math.min(HEAL_H, Math.round(Number(q?.[1]) || 0)))]);
      const r = healJudge(pts, Object.keys(g.fixed));
      g.tries = (g.tries || 0) + 1;
      const ms = now - g.t;
      if (!r.ok) {
        ws.send(JSON.stringify({ type: 'heal-miss', reason: r.reason }));
        this.send('deck', { type: 'heal-try', p: this.who(v), pts, ok: false, bug: r.bug || null, reason: r.reason, ms, tries: g.tries });
        return;
      }
      const rank = Object.keys(g.fixed).length + 1;
      g.fixed[r.bug] = { v: v.slice(0, 6), ms, rank };
      await this.saveGame();
      const p = this.people[v];
      if (p) { p.healN = (p.healN || 0) + 1; if (!p.healMs || ms < p.healMs) p.healMs = ms; await this.ctx.storage.put('people', this.people); }
      ws.send(JSON.stringify({ type: 'heal-ok', bug: r.bug, ms, rank }));
      this.send('cust', { type: 'heal-fix', bug: r.bug, by: p?.name || 'Gjest', id: v.slice(0, 6) });
      this.send('deck', { type: 'heal-try', p: this.who(v), pts, ok: true, bug: r.bug, ms, rank, tries: g.tries });
      // all five found: the round is over, so a phone that reloads goes back to the talk
      if (rank >= HEAL_BUGS.length) { this.g = null; await this.saveGame(); this.send('cust', { type: 'heal-done' }); }
      return;
    }
    if (m.type === 'react' && g.kind === 'react') {
      const b = String(m.b ?? '');
      if (!g.card.buttons.some((x) => x.k === b)) return;
      const prev = g.votes[v] ?? null;
      if (prev === b) return;
      g.votes[v] = b;
      // full-scope's «Alt fungerer»: a 👍 is remembered for the award "Stolte på AI-en"
      // (the first tap's time; changing to 🤨 takes it back)
      if (g.card.id === 'fs-works' && this.people[v]) {
        if (b === 'up') this.people[v].trustT ??= Date.now(); else delete this.people[v].trustT;
        await this.ctx.storage.put('people', this.people);
      }
      this.send('deck', { type: 'react-vote', id: g.card.id, p: this.who(v), b, prev });
      if (!this.reactTimer) this.reactTimer = setTimeout(async () => { this.reactTimer = null; await this.saveGame(); }, 400);
    }
    if (m.type === 'pick' && g.kind === 'pick') {
      const b = String(m.b ?? '');
      if (!g.card.items.some((x) => x.k === b)) return;
      const prev = g.votes[v] ?? null;
      if (prev === b) return;
      g.votes[v] = b;
      if (g.card.id === 'tomorrow') this.note(v, { pick: g.card.items.find((x) => x.k === b)?.label || '' });
      this.send('deck', { type: 'pick-vote', id: g.card.id, p: this.who(v), b, prev });
      if (!this.pickTimer) this.pickTimer = setTimeout(async () => { this.pickTimer = null; await this.saveGame(); }, 400);
    }
    if (m.type === 'clicker-next' && g.kind === 'clicker' && g.holder === v) {
      this.g = null; await this.saveGame();
      ws.send(JSON.stringify({ type: 'clicker-done' }));
      this.send('deck', { type: 'clicker-next', p: this.who(v) });
    }
  }

  // ---- the arena: last one standing. The deck runs the game; the relay only passes things along.
  //   Phones own their position (so steering is instant there) and send it ~15 times a second;
  //   the deck decides every hit and sends the whole state back ~12 times a second.
  //   Inputs are never stored: only the phase changes are (the object may sleep between rounds).
  // ---- Token.io (the break): the deck runs the game; the relay opens, starts and ends the round
  // for the phones (and for a phone that reloads mid-round) and passes everything else through.
  // ---- Merge Conflict (the break): the deck pairs, times and decides; the relay opens it on the
  // phones, keeps the latest round (a phone that reloads gets it) and passes the rest through.
  async mcDeck(m, raw) {
    if (m.type === 'mc-open') {
      this.g = { kind: 'mc', phase: 'lobby', last: null }; await this.saveGame();
      this.send('cust', { type: 'mc', phase: 'lobby', last: null, now: Date.now() }); return;
    }
    if (this.g?.kind !== 'mc') return;
    if (m.type === 'mc-round' || m.type === 'mc-result') { this.g.phase = 'play'; this.g.last = m; this.g.lastAt = Date.now(); await this.saveGame(); }
    if (m.type === 'mc-end') {
      this.g = null; await this.saveGame();
      for (const [id, out] of m.ranks || []) this.note(this.byShort(id), { mc: { out: Number(out) || 0, of: Number(m.of) || 0 } });
    }
    this.send('cust', raw);
  }
  async tioDeck(m, raw) {
    if (m.type === 'tio-open') {
      this.g = { kind: 'tio', phase: 'lobby', at: 0, dur: 0 };
      await this.saveGame();
      this.send('cust', { type: 'tio', phase: 'lobby', now: Date.now() });
      return;
    }
    if (this.g?.kind !== 'tio') return;
    if (m.type === 'tio-go') {
      this.g.phase = 'fight'; this.g.at = Date.now() + (Number(m.delay) || 0); this.g.dur = Number(m.dur) || 100000;
      await this.saveGame();
      this.send('cust', { type: 'tio', phase: 'fight', at: this.g.at, dur: this.g.dur, now: Date.now() });
      return;
    }
    if (m.type === 'tio-end') {
      this.g = null; await this.saveGame();
      for (const [id, place, score] of m.ranks || []) this.note(this.byShort(id), { tio: { place: Number(place) || 0, total: Number(m.total) || 0, score: Number(score) || 0 } });
    }
    this.send('cust', raw); // tio-state, tio-roster, tio-ev, tio-end: straight to every phone
  }

  async arenaDeck(m, raw) {
    if (m.type === 'arena-open') {
      this.g = { kind: 'arena', phase: 'lobby', R: Number(m.R) || 400, at: 0, out: {} };
      await this.saveGame();
      this.send('cust', { type: 'arena', phase: 'lobby', R: this.g.R, now: Date.now() });
      return;
    }
    if (this.g?.kind !== 'arena') return;
    if (m.type === 'arena-go') {
      this.g.phase = 'fight'; this.g.at = Date.now() + (Number(m.delay) || 3000);
      await this.saveGame();
      this.send('cust', { type: 'arena', phase: 'fight', R: this.g.R, at: this.g.at, now: Date.now() });
      return;
    }
    if (m.type === 'arena-out') {
      // one phone is out: its place, for the ghost card (kept, for a phone that reloads)
      const id = String(m.id || '').slice(0, 6);
      this.g.out[id] = { rank: m.rank, total: m.total, by: String(m.by || '').slice(0, 18) };
      this.note(this.byShort(id), { arena: { rank: Number(m.rank) || 0, total: Number(m.total) || 0 } });
      this.eachPhone((ws, v) => { if (v && v.slice(0, 6) === id) ws.send(raw); });
      if (!this.outTimer) this.outTimer = setTimeout(async () => { this.outTimer = null; await this.saveGame(); }, 500);
      return;
    }
    if (m.type === 'arena-end') {
      const id = String(m.winner || '').slice(0, 6);
      const v = id && Object.keys(this.people).find((x) => x.slice(0, 6) === id);
      if (v) { this.people[v].arenaWin = (this.people[v].arenaWin || 0) + 1; this.people[v].arenaT = Date.now(); await this.ctx.storage.put('people', this.people); }
      this.g = null; await this.saveGame();
      this.send('cust', raw);
      return;
    }
    // the roster, the state, the cheers: straight through to every phone
    this.send('cust', raw);
  }
  arenaPhone(ws, a, m) {
    const id = a.voter.slice(0, 6);
    if (m.type === 'acheer') {
      const now = Date.now();
      if (now - (a.cheerT || 0) < 300) return;
      a.cheerT = now; ws.serializeAttachment(a);
    }
    const n = (x) => Math.round(Number(x) || 0);
    this.send('deck', m.type === 'acheer' ? { type: 'acheer', id } : { type: m.type, id, x: n(m.x), y: n(m.y), a: n(m.a) });
  }

  // ---- the room ----
  person(v) { const p = this.people[v]; return p && { id: v.slice(0, 6), name: p.name || '', n: p.n, made: !!p.made, away: !!p.away }; }
  inRoom(v) { return !!v && !!this.people[v] && !this.people[v].away; }
  // the break as a phone sees it: time left rather than a clock time (phones' clocks differ);
  // a break whose time ran out over a minute ago is over
  async pauseOff() {
    this.pause = { on: false, until: 0 };
    await this.ctx.storage.put('pause', this.pause);
    this.send('cust', { type: 'pause', on: false });
  }
  pauseFor() {
    const p = this.pause;
    if (!p?.on || Date.now() - p.until > 60000) return null;
    return { on: true, left: Math.max(0, p.until - Date.now()) };
  }
  roster() { return Object.keys(this.people).map((v) => this.person(v)).sort((a, b) => a.n - b.n); }
  // the running light-up as one phone gets it (null when there is none, or it has run out)
  lightFor(v) {
    const l = this.light;
    if (!l || Date.now() > l.start + l.dur) return null;
    return { type: 'light', mode: l.mode, start: l.start, now: Date.now(), dur: l.dur, n: this.people[v]?.n || 1, total: Math.max(l.total, this.people[v]?.n || 1), theme: this.theme };
  }
  // the talk itself on every phone (html-deck's finale): open while the talk stays on that sheet
  // close the activity a slide opened, the way its slide would have (the price vote sets the price)
  async endSlideGame() {
    const k = this.g?.kind;
    if (!SLIDE_GAMES.includes(k)) return;
    await this.deckGame({ type: k === 'price' ? 'price-close' : `${k}-end` });
  }
  // an alarm nobody answered: the master takes it, and its phones are told (their button would do nothing now)
  async calmAlert() {
    if (!this.alert) return;
    const { k, acked } = this.alert;
    this.alert = null;
    await this.ctx.storage.delete('alert');
    if (acked) return;
    const msg = JSON.stringify({ type: 'watch-done', k, by: '', master: true });
    this.eachPhone((w, v) => { if (this.people[v]?.watch === k) w.send(msg); });
  }
  async endWatch() {
    await this.calmAlert();
    this.watchSheet = null;
    await this.ctx.storage.delete('watchSheet');
    this.send('cust', { type: 'watch-end' });
  }

  async setDeckOpen(on) {
    this.deckOpen = on;
    this.deckSheet = on ? (this.sheet?.n ?? 0) : 0;
    await this.ctx.storage.put('deckOpen', on);
    await this.ctx.storage.put('deckSheet', this.deckSheet);
    this.send('cust', { type: on ? 'deck-open' : 'deck-close' });
  }
  eachPhone(fn) {
    for (const ws of this.ctx.getWebSockets('cust')) { const a = ws.deserializeAttachment() || {}; try { fn(ws, a.voter); } catch {} }
  }
  // the evening's awards, from what the room actually did
  // only people in the room: the prizes are handed over physically (people on the network never win)
  awards() {
    const P = Object.fromEntries(Object.entries(this.people).filter(([, p]) => !p.away)), nameOf = (v, fallback) => (P[v]?.name || fallback || 'Gjest');
    const out = [];
    // ring rundt feilen (Kvalitet): the fastest to circle a bug
    const bug = Object.entries(P).filter(([, p]) => p.healMs > 0).sort((a, b) => a[1].healMs - b[1].healMs)[0];
    if (bug) out.push({ title: 'Skarpeste øye', voter: bug[0], name: nameOf(bug[0]), detail: `fant en feil på ${(bug[1].healMs / 1000).toFixed(1).replace('.', ',')} s` });
    const orders = this.orders.filter((o) => o.voter && P[o.voter]);
    const first = [...orders].sort((a, b) => a.t - b.t)[0];
    if (first) out.push({ title: 'Første kunde', voter: first.voter, name: nameOf(first.voter, first.navn), detail: first.sted || first.adresse });
    const far = [...orders].sort((a, b) => km(DEPOT, [b.lon, b.lat]) - km(DEPOT, [a.lon, a.lat]))[0];
    if (far) out.push({ title: 'Lengst unna', voter: far.voter, name: nameOf(far.voter, far.navn), detail: `${far.sted || far.adresse}, ${Math.round(km(DEPOT, [far.lon, far.lat])).toLocaleString('nb-NO')} km` });
    const sacks = {};
    orders.forEach((o) => { const k = o.voter || o.id; sacks[k] = (sacks[k] || { n: 0, o }); sacks[k].n += o.sekker; });
    const most = Object.entries(sacks).sort((a, b) => b[1].n - a[1].n)[0];
    if (most) out.push({ title: 'Mest ved', voter: most[1].o.voter, name: nameOf(most[1].o.voter, most[1].o.navn), detail: `${most[1].n} sekker` });
    const arena = Object.entries(P).filter(([, p]) => p.arenaWin).sort((a, b) => b[1].arenaT - a[1].arenaT)[0];
    if (arena) out.push({ title: 'Sist igjen', voter: arena[0], name: nameOf(arena[0]), detail: 'vant arenaen' });
    // full-scope: who gave 👍 to «Alt fungerer og er klart for produksjon» (the first to do it wins)
    const trust = Object.entries(P).filter(([, p]) => p.trustT).sort((a, b) => a[1].trustT - b[1].trustT);
    if (trust.length) out.push({ title: 'Stolte på AI-en', voter: trust[0][0], name: nameOf(trust[0][0]), detail: trust.length > 1 ? `og ${trust.length - 1} ${trust.length === 2 ? 'annen' : 'andre'}` : 'ga 👍 til «Alt fungerer»' });
    const early = Object.entries(P).sort((a, b) => a[1].n - b[1].n)[0];
    if (early) out.push({ title: 'Først inne', voter: early[0], name: nameOf(early[0]), detail: `først av ${Object.keys(P).length}` });
    return out;
  }

  webSocketClose(ws, code) {
    try { ws.close(code, 'bye'); } catch {}
    if (this.ctx.getTags(ws).includes('remote')) { this.send('deck', { type: 'remote-on', n: this.ctx.getWebSockets('remote').filter((w) => w !== ws).length }); return; }
    this.liveSoon();
    // a phone that left takes its dot off the vote
    const a = ws.deserializeAttachment?.() || {};
    if (a.voter && this.looks?.[a.voter] && !this.connected().includes(a.voter)) {
      this.looks[a.voter] = null;
      this.send('deck', { type: 'look', id: a.voter.slice(0, 6), n: this.people[a.voter]?.n || 0, k: null });
    }
  }

  send(tag, msg) {
    const s = typeof msg === 'string' ? msg : JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets(tag)) { try { ws.send(s); } catch {} }
    // the speaker's phone console shows a copy of the talk with no line of its own: it gets what the TV gets
    // (not the game streams, which only the pause sheet shows, nor the console's own traffic)
    if (tag === 'deck') {
      const type = typeof msg === 'string' ? (msg.match(/"type":"([^"]+)"/) || [])[1] : msg.type;
      if (type && !/^(remote-|arena-state|tio-state|tio-tok|mc-state)/.test(type)) this.send('remote', `{"type":"mirror","m":${s}}`);
    }
  }
  // what a deck gets when it connects (and the phone console's copy, mirrored)
  deckSnapshot() { return { type: 'snapshot', open: this.open, orders: this.orders, theme: this.theme, vote: this.public(), people: this.roster(), price: this.price, questions: this.questions }; }
}
