import { relaySend, onRelay } from './relay.js';

/*
  The speaker's phone console (ved.atladeus.com/remote/), deck side. The presenter console pairs a
  phone with a QR code (a token the relay checks); from then on the phone drives the talk through the
  relay, exactly like the console's buttons, and sees what the console sees.

    remoteBridge(deck, command)   in the audience window (the one that owns the state)
      command(m)                  runs a { action, index?, step?, min?, game? } like a console command
      .emit()                     the deck moved: send the phone the slide, step, notes and what is next
      .progress(p, done)          the current step's animation (a few times a second at most)
      .pause(state)               the break: on, until, the game over it

  Nothing is sent while no phone is connected (the relay says how many with remote-on).
  Messages to the phone: remote-deck { slides }, remote-state { … }, remote-progress { p, done },
  remote-pause { on, until, game }. From it: remote-cmd { action, … } (the relay allows a short list).
  A slide's def.keys [{ k, label, sub, steps?, hold? }] go to the phone's Taster sheet; action 'key' presses that key here.
*/
const STAGES = ['Idé', 'Plan', 'Bygg', 'Kvalitet', 'Lansering'];
const text = (html) => String(html ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();

export function remoteBridge(deck, command) {
  let n = 0, lastP = -1, lastDone = null, lastT = 0, pauseState = null;
  const part = (d) => (d.stage !== undefined ? STAGES[d.stage] : d.part || '');
  const slides = () => deck.defs.map((d, i) => ({
    id: d.id, title: d.title || '', part: part(d), steps: deck.stepsOf(i), room: !!d.room,
    divider: /^(kap-|del-)/.test(d.id) || d.id === 'rejoin',
  }));
  const state = () => {
    const i = deck.index, s = deck.step, d = deck.defs[i] || {};
    const notes = (Array.isArray(d.notes) ? d.notes : [d.notes ?? '']).map(text);
    let ni = i, ns = s + 1;
    if (ns >= deck.stepsOf(i)) { ni = i + 1; ns = 0; }
    const nd = deck.defs[ni];
    return {
      type: 'remote-state', index: i, step: s, steps: deck.stepsOf(i), total: deck.defs.length, id: d.id, title: d.title || '',
      part: part(d), notes, black: !!deck.black,
      keys: (d.keys || []).filter((x) => !x.steps || x.steps.includes(s)).map(({ k, label, sub, hold }) => ({ k, label, sub: sub || '', hold: !!hold })), room: !!d.room, help: text(d.help?.[s] ?? d.help ?? ''),
      next: nd ? { index: ni, step: ns, id: nd.id, title: nd.title || '', note: text((Array.isArray(nd.notes) ? nd.notes : [nd.notes ?? ''])[ns]) } : null,
    };
  };
  const all = () => {
    relaySend({ type: 'remote-deck', slides: slides() });
    relaySend(state());
    relaySend({ type: 'remote-progress', p: lastP < 0 ? 0 : lastP, done: !!lastDone });
    if (pauseState) relaySend({ type: 'remote-pause', ...pauseState });
  };
  onRelay((m) => {
    if (m.type === 'remote-on') { const was = n; n = Number(m.n) || 0; if (n > was) all(); }
    if (m.type === 'remote-cmd') {
      if (m.action === 'state') { n = Math.max(n, 1); all(); return; }
      // a command proves a phone is there, even if this page was reloaded after it connected
      if (!n) { n = 1; all(); }
      command(m);
    }
  });
  return {
    emit() { if (n) relaySend(state()); },
    progress(p, done) {
      if (!n) { lastP = p; lastDone = done; return; }
      const now = performance.now();
      if (done !== lastDone || (Math.abs(p - lastP) > 0.06 && now - lastT > 220)) {
        lastP = p; lastDone = done; lastT = now;
        relaySend({ type: 'remote-progress', p, done });
      }
    },
    pause(st) { pauseState = st; if (n) relaySend({ type: 'remote-pause', ...st }); },
  };
}
