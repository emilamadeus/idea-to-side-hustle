# Next level: ideas catalogue

Written 2 Dec 2026 after looking at all 50 sheets (contact sheets of `public/thumbs/`), the engine and `content.md`.
Goal: "how the f*ck is he doing that" moments from visuals, motion, transitions and what a website with a relay can do that PowerPoint can't. No prompts during the talk, nothing that depends on where people sit or what they physically do.

## What I see today

1. **The 3D engine is idle.** 44 of 50 slides call `shapes.scatter`: the particles drift as background dust. Only `full-scope` uses a 3D line model. The three.js world (camera rig, bloom, particles that morph into shapes) is the thing PowerPoint can't do, and the content almost never touches it.
2. **One composition, ~30 times.** Tip top left, chat phone left, diagram right, help line bottom. It reads well, but by sheet 15 the eye knows where everything is, and half of each sheet is empty dark space. Chat text and mono labels are small for the size of the frame.
3. **Every slide starts from zero.** The old slide drifts out, the new one draws in. Nothing carries across the cut: the truck, the product, the phone, the price. The journey exists as a corner marker, not a place you travel through.
4. **The nine dividers are the plainest sheets** (a big word and a line) and they sit at the moments with the most attention: the start of each chapter.
5. **The peaks are underpowered.** The opening is a man and a thought cloud. html-deck's "a normal slide" is a small Agenda card. The closing is "Spørsmål?" over four boxes, where the room's whole evening should land.
6. **The room's input lives in boxes and numbers.** The price, design, orders and finders show up as cards, chips and stats, not as things in the world.

## A. Make the journey a place (the 3D world)

1. **The drawing table.** The whole talk is one big working drawing lying flat in 3D: five areas (Idé → Lansering) on one sheet, the road between them. Dividers stop being slides: the camera lifts off the current sheet, flies low over the table to the next area and dives in. The zoom-out becomes this table seen from above. *(Strongest structural change; replaces 9 plain sheets with the most cinematic moments of the talk.)*
2. **The house is built through the talk.** A 3D line model of Ved's shed or house (`lines3d.js`) gets one stage further at each divider: the plot is pegged out in Idé, the plan drawn in Plan, walls in Bygg, an inspection light sweeps it in Kvalitet, lights on and smoke from the chimney in Lansering. The audience watches one object grow across 25 minutes.
3. **Exploded axonometric views.** *Tried on md-files 2 Dec and reverted: the file tree read better.* Architects explain buildings by lifting the layers apart. Do it on the slides where a structure is the point:
   - md-files: the project lifts into floors (CLAUDE.md, docs, src, tests), and the lit floors are what Claude reads.
   - planning: the task stack as a tower, built floor by floor.
   - sessions: each session is a floor of a building, with the master on the roof.
   - The camera orbits slowly while it happens. The drawing is still flat SVG; the layers sit as planes in 3D.
4. **Particles do the work at key moments, not as dust.** *Caveat found 3 Dec: on the full-screen 16:9 TV the frame is the whole screen, so the particle field never shows on a slide. A drawn spark per answer was tried on price and reverted: phones count the default the moment they open, so there is no moment of answering.*
   - price: each vote is a spark that falls into the sack, and the pile is the histogram.
   - go-live: every order is a log that flies out of the room's side of the screen into the truck.
   - finish: the 16th bar fills with the room's own sparks.
   - The field already morphs; it just needs real targets.
5. **Lighting instead of dimming.** Replace `ctx.focus` dimming on the drawn slides with an architect's desk lamp: a warm pool of light that slides to what the step is about, while the rest of the sheet falls into shadow. Same hierarchy, but it reads as a physical room. Bloom on the light edge.
6. **Depth on every sheet.** *Tried 3 Dec as a paper tilt on the cut (old sheet swings off, new one settles flat) and dropped: it didn't look or feel better.* Put the sheet itself on a plane in 3D with a slight tilt and a soft shadow, and let pointer or step changes shift it a few degrees. The SVG stays crisp (CSS 3D on the DOM layer, synced to the camera). It stops looking like a screen and starts looking like paper on a table.

## B. Transitions and continuity

7. **Objects that survive the cut (magic move).** *Built 2 Dec for the chat phone, the Claude Code window and the attempt badge (`src/engine/carry.js`). No neighbouring slides share the card, sticker or truck in the current order, so those wait for slides that do.*
   - The VEDABONNEMENTET card from interview shrinks into a row of the spec on the next slide.
   - The chat phone glides between slides instead of re-entering.
   - The price sticker rides on the product from price to go-live.
   - The firewood truck drives off one sheet and onto the next.
   - It's built once in `deck.js`: elements tagged `data-carry="truck"` are matched across slides and tweened.
8. **The plotter draws every new sheet.** A pen-plotter carriage (a small drawn head on a rail along the top) traces each new sheet's lines in. The engine draws strokes in with `stroke-dashoffset`, ordered by position, fast, with the head following. One consistent mechanical signature, entirely on-brand for a working drawing.
9. **The drawing set grows.** Every finished sheet flies to a stack in the corner and gets stamped GODKJENT. By the end the stack is thick, and the finale fans it out across the screen. Progress you can feel, replacing the STEG dots as the "where are we" cue.
10. **Redlining.** When an attempt fails, the reviewer's red pen marks the drawing: a circle, a strike, a margin note. Attempt 2 is a fresh sheet sliding over the redlined one. That makes "FORSØK 2 · NY SESSION" visual instead of a badge.
11. **Chapter-end ritual.** The last slide of each stage folds into the title block's mini map, and the truck moves one station on the road (A1) before the next chapter opens.

## C. What a website can do that PowerPoint can't

12. **X-ray.** Hold a key and the current sheet peels back to show its own source code, the lines that draw what is on screen highlighted as each element animates. Let go and it closes. Use it once in Bygg as a tease, and fully in html-deck.
13. **The deck builds itself (timelapse from git).** In html-deck: render the title slide (or one key sheet) at every commit in the repo's history, offline and ahead of the talk. On stage, scrub through 300 versions in 10 seconds, from a blank page to tonight's deck. It's real history, so no metrics are needed: they see it grow. It's reliable because it's a pre-rendered image sequence.
14. **Infinite zoom into itself.** html-deck already shows the deck inside itself. Make it a dive: the camera pushes into the inner screen, which holds the deck, which holds the deck, four live levels deep, with each level's particles still moving. A video can't do that live; a web page rendering itself can.
15. **Change one value, everything changes.** Fly into `theme.js`, change the accent value with a key press, and the talk, particles and every phone change colour together. Change it back. One local value, sent out on the same path as the design vote.
16. **A wall of everyone's phones.** The TV shows 15 small live phones, each rendering exactly what that person's screen shows now, with their name (from relay state, not screenshots). One click and every phone, and every mirror on the TV, flips at once. That makes the "the slide and the phones are one system" point visible.
17. **The presenter view reveal.** Show the console's Salen panel for five seconds: every name, who is connected, who is awake. Kept light, no shaming.
18. **Live sites that react to the room.** In projects, the embedded home.atladeus.com responds to the audience: phones get a joystick and orbit the 3D house on the TV together (averaged).

## D. The peaks

19. **Cold open.** Start dark on the drawing table (A1), every sheet still blank. Each person who joins lights a sheet. When the room is in, the camera dives into sheet 1. The opening line is then said over a lit table. The joining moment becomes the opening scene instead of a waiting screen.
20. **Dividers as events** (if A1 is too big): each divider gets one stage of the house (A2) as a big 3D line model that the plotter draws (B8), turning slowly, with the stage word written in as the title block's sheet name.
21. **html-deck as the climax.**
    - The fake PowerPoint gets bigger and funnier: full screen, real default Calibri, and a "Click to add title" placeholder.
    - Then the wall breaks: the 3D world tears through it.
    - Then X-ray (C12), timelapse (C13) and the infinite zoom (C14), in one sequence of about a minute.
22. **The final image.** Closing: the drawing table (A1) from above with the finished house (A2) lit, one light per order, the room's names drifting as motes. "Spørsmål?" written by the plotter. The four stats ride in as title-block cells, not boxes.
23. **Callbacks paid off visually.**
    - The opening's chequered flag in the thought cloud lands on the finished house at the end.
    - The firewood sack from price is the one the truck delivers in go-live.
    - The 15-projects chart's 16th bar is built from the sheet stack (B9).

## E. Craft upgrades on every sheet

24. **Scale up.** One hero per sheet that takes 60 % of the frame. Chat bubbles at 24–28 px instead of ~18, mono labels at least 14 px. On a 100" screen through AirPlay, bigger always wins.
25. **Break the composition on purpose.**
    - Full-bleed scenes: the map in goal, the bridge in effort, the night window in watchdog.
    - Centred hero objects: the spec, the house.
    - Split screens: before and after on the same object.
    - The phone-left layout stays for the conversation slides, but not 20 of them in a row.
26. **Character acting.**
    - Idle breathing.
    - Blinks.
    - Anticipation before moves.
    - Reactions to what happens on the sheet: the speaker figure flinches at "Ferdig! ✅", leans in at the screenshot.
    - The kit (`characters.js`) already has expressions; it needs secondary motion.
27. **Handwriting that writes.** Pencil notes trace in stroke by stroke (Caveat as SVG paths, or a hand-drawn path font), with a pencil tip that follows.
28. **Material texture.**
    - A very faint paper grain on the sheets (large enough to survive AirPlay).
    - Ink with slight wobble on the drawn lines (`roughEllipse` exists).
    - Stamps with uneven ink.
    - Bold, not noisy.
29. **Light that comes from the content.** The fireplace in Varm peis lights the sheet around it. The phone screens cast a glow on the figures holding them. Night scenes (watchdog) are lit by the monitor.
30. **Kinetic titles.** The tip title lands word by word with weight (Bricolage 800 has the mass for it). The key word, in italic orange, arrives last with a small overshoot.

## F. Per-slide upgrades (weakest first)

| Sheet | Today | Next level |
|---|---|---|
| 2 opening | figure and thought cloud | cold open on the dark table (D19) or the house still a pegged-out plot |
| kap-1…5, del-2…5 | big word and line | the table fly-over (A1) or the house stage (A2/D20) |
| 49 html-deck | small Agenda card | the climax sequence (D21) |
| 50 closing | "Spørsmål?" and four boxes | the final image (D22) |
| 14 prototypes | phone and one empty area | four prototypes fanned out as sheets on the table, the chosen one pulled forward, the rest slide into a drawer |
| 44 know-a-guy | grey blobs | an architect's site map of the company, districts lit as you learn them, a road from the figure to each |
| 28 sessions | one app window | the building (A3): one session per floor, the lit floors working |
| 11 md-files | file tree list | the exploded project (A3) |
| 46 takeaways | dense grid of tags | the whole table (A1) from above, each tip a pin on the sheet where it was taught; zoom in on any |
| 47 awards | medals on a rail (good) | each winner's name flies in from their mote in the world (they have been there all evening) |

## Top 10, ranked by effect per effort (2 Dec, superseded by the re-check below)

1. **Objects survive the cut (B7).** One engine feature; every transition gets better.
2. **The house built through the talk (A2).** One 3D model, five states; it gives the dividers and the ending a payoff.
3. **The html-deck climax (D21)** with the git timelapse (C13) and the infinite zoom (C14).
4. **The plotter draws each sheet (B8).** A signature you see 50 times.
5. **The final image (D22).** The room's evening lands in the world, not in boxes.
6. **Exploded axonometric views (A3)** on md-files, planning and sessions.
7. **Desk lamp lighting instead of dimming (A5).**
8. **The drawing table as the talk's map (A1).** Biggest and riskiest; do it after 1–7 if time allows.
9. **Scale up and break the composition (E24, E25).** A pass over every sheet.
10. **A wall of everyone's phones (C16).**

## Built from the second round (3 Dec)

- **The SMS goes to someone in the room** (goal.js, relay `sms`): when the green car reaches B, one named person gets the delivery SMS on their phone, and the TV shows who.

## Re-check 3 Dec: what we learned, ranked by impact

What the tries showed:
- Restyling sheets that already read well has lost every time: the exploded view (A3), the spark (A4) and the tilt on the cut (A6).
- The particle field never shows on a slide on the TV, cabled or AirPlay, because the 16:9 frame is the whole screen. The 3D world is only visible in the zoom-out and the divider fly-through.
- Phones count their default the moment they open, so nothing can hang on a moment of answering.
- The room already has about 15 activities. A new one competes with them; room data woven into the story doesn't.
- What landed: carried objects across the cut (B7) and the SMS to a real person (goal).

Ranked by impact:
1. **Real names in the story's roles.** This is the SMS pattern again: the customer in interview, the person who reports the bug in fails, the first buyer called out in go-live. It needs no new activity and no restyle, and uses relay names that already exist.
2. **The html-deck climax: the git timelapse (C13).** Scrub the title sheet through every commit, pre-rendered. It is new content at the talk's peak, it is true, and it has no live risk. X-ray (C12) can follow if time allows. The infinite zoom (C14) is the riskiest part because it renders the deck four levels deep live.
3. **Every phone becomes the deck (a light C16).** At html-deck, one click and every phone shows the sheet on the TV, then flips with it. This makes "the slides and the phones are one system" visible, using the existing broadcast path.
4. **The presenter view reveal (C17).** Five seconds of the console's Salen panel. It is cheap, real and a quick "how".
5. **The room inside the zoom-out world.** That is the one place the 3D world shows. The room's choices (design, price, names) already live on the themed panels, so this is about putting more of the evening there. It is unproven, so build it only after 1–3.

Dropped: A1, A2 and D20 (new dividers), A5 (the lamp), B8 (the plotter), B9–B11 and E24–E30 restyle sheets that already work, the same pattern that failed three times. D19 and D22 depend on particles that never show on the TV. C15 repeats the design vote. C18 needs changes to a live site during the talk.
