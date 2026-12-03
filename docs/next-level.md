# Next level

Rewritten 3 Dec 2026 from what the tries taught us. Ordered by impact.

Ground rules these follow:
- Don't restyle sheets that already read well (the exploded view, the spark and the tilt all lost).
- Nothing on a slide relies on particles: on the TV the frame is the whole screen, so the field never shows there.
- Nothing waits for the room to answer: phones count their default as soon as they open.
- No prompts, no 3rd-party services, no camera, positions or people moving. Phones in hands are fine.
- The wow comes from what a web page with a relay can do across the TV and every phone at once.

## 1. The truck drives off the TV and onto every phone

On go-live, the delivery truck drives out of the TV's right edge. A beat later it drives in from the left edge of every phone in the room, crosses the phone, and the phone becomes the delivery ("Veden står ved døra").

It is the carry across the cut (which works) taken across devices. Everyone sees the object leave the big screen and arrive in their hand. The latency (~150 ms) disappears inside the beat between the edges.

## 2. The room is the helpers

On helpers, the lead on the TV fans its task out, and each phone becomes one helper:
- a small terminal that reads files and fills a token meter;
- each helper finishes after its own time;
- when a helper finishes, its result leaves the phone and lands in the lead's list on the TV, one by one, until the lead sums up.

Parallel work stops being a diagram and happens in the room. No one has to do anything, because each phone runs on its own timer.

## 3. The deck ends up in their hands

On html-deck, one click and every phone shows the sheet on the TV, then changes with it, step for step. Then control is let go: each phone opens the zoom-out of the whole talk to browse on its own while the TV stays on the speaker.

It is the proof that the slides are a web page, and the audience leaves holding the talk.

## 4. X-ray

On html-deck, hold a key and the sheet peels back to its own source code. The line that draws each element lights up as that element animates. Let go, and it closes.

It answers "how is he doing that" on the spot, with the real code of the slide on screen.

## 5. The deck builds itself

On html-deck, the title sheet scrubs through every commit in the repo's history, from a blank page to tonight's deck, in about ten seconds. The frames are rendered ahead of the talk, so it can't fail live, and it's real history, not a mock.
