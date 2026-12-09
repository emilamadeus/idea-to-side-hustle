// To add a slide: copy _template.js, then import it here.
import { HELP } from './help.js';
import { chapter, part } from './chapter.js';
import takeaways from './takeaways.js';
import readyToBuild from './ready-to-build.js';
import opening from './opening.js';
import validate from './validate.js';
import price from './price.js';
import title, { rejoin } from './00-title.js';
import mdFiles from './md-files.js';
import goal from './goal.js';
import visualRef from './visual-ref.js';
import gameRef from './game-ref.js';
import arena from './arena.js';
import commits from './commits.js';
import rewind from './rewind.js';
import fullScope from './full-scope.js';
import sideQuest from './side-quest.js';
import alwaysWorking from './always-working.js';
import sessions from './sessions.js';
import globalMd from './global-md.js';
import helpers from './helpers.js';
import watchdog from './watchdog.js';
import nested from './nested.js';
import spec from './spec.js';
import assetLoop from './asset-loop.js';
import knowAGuy from './know-a-guy.js';
import selfCheck from './self-check.js';
import planning from './planning.js';
import show from './show.js';
import heal from './heal.js';
import fails from './fails.js';
import gateway from './gateway.js';
import prototypes from './prototypes.js';
import effort from './effort.js';
import remote from './remote.js';
import htmlDeck from './html-deck.js';
import projects from './projects.js';
import skills from './skills.js';
import goLive from './go-live.js';
import ship from './ship.js';
import awards from './awards.js';
import closing from './closing.js';
import finish from './finish.js';
import interview from './interview.js';
import eyes from './eyes.js';

// Story order: the journey, three parts and a closing.
//   1. The journey from idea to launch, five stages; each opens with chapter(k) and its slides get
//      `stage` so the corner marker shows where we are. Only slides that move the product forward.
//   2. Arbeidsflyt: how you run the AI day to day (sessions, helpers, watchdog, remote, effort, work).
//   3. Bak kulissene: side effects.
//   4. Ekte prosjekter: the speaker's live sites, and what side projects did for him.
//   5. Avslutning, the ending, once and on the peak: the takeaways sheet, the room's awards, then
//      the meta finale (the deck is a web page; it zooms out to the whole talk with every name in
//      it), then questions.
// Slides in parts 2–5 get `part`, which the corner marker shows instead of the journey.
// Callbacks that depend on order: full-scope "Alt fungerer." → fails "Fikset!"; helpers (research only) → watchdog (catches a helper that never reported back);
//   watchdog 03:12 → always-working; side-quest's 80 % → asset-loop (right after it).
const STAGED = [
  [validate, price],                            // Idé (the room sets the price)
  [spec, fullScope, interview, planning, mdFiles], // Plan (full scope says you need every requirement; the interview is how you get them)
  [readyToBuild, prototypes, visualRef, goal, rewind, commits],  // Bygg
  [selfCheck, eyes, heal, show, fails],         // Kvalitet (the room circles the bugs)
  [ship, goLive],                               // Lansering
];
const PARTS = [
  // the app slides (sessions, global-md, helpers, watchdog, remote) are broken up by drawn ones (effort, skills);
  // helpers stays right before watchdog, which catches the helper that never reported back
  { name: 'Arbeidsflyt', slides: [sessions, globalMd, effort, helpers, watchdog, nested, skills, remote, gateway] },
  { name: 'Bak kulissene', slides: [sideQuest, assetLoop, gameRef, arena, alwaysWorking] },
  { name: 'Ekte prosjekter', slides: [projects, knowAGuy] }, // launch.js (the Fab shop page) folded into asset-loop's last step
  { name: 'Avslutning', slides: [takeaways, awards, finish, htmlDeck, closing] }, // finish: the opening's chart, a 16th bar over the line
];
export const slides = [
  title,
  opening, // cold open: the idea, and where it ended up
  ...STAGED.flatMap((group, k) => [chapter(k), ...group.map((s) => Object.assign(s, { stage: k }))]),
  // after lunch: the room comes back, newcomers join (the title's arrival state, part 2's name)
  Object.assign(rejoin, { part: PARTS[0].name }),
  ...PARTS.flatMap((p, k) => [part(k + 2, p.name, ['Reisen', ...PARTS.map((q) => q.name)]), ...p.slides.map((s) => Object.assign(s, { part: p.name }))]),
];

// Help lines live in help.js so all on-screen copy can be edited in one place.
slides.forEach((s) => { if (!s.help && HELP[s.id]) s.help = HELP[s.id]; });
