# Final steps (Dec 2): the playthrough, screen by screen

This is **the** list of what's left. It merges three playtests (Dec 2) with the decisions made with the author the same day, and supersedes the remaining chunk order in `plan-nov29.md` and the open items in `master-change-list.md`. Where they disagree, this file wins.

- **Who builds:** Kiro builds all the code (decision D12). A reviewer chat outside Kiro checks each step and plays the live site. The art chat builds the art. The author does sound on Dec 3.
- **How:** one step at a time, in order. Each step is built, tested (lint, typecheck, unit, e2e), committed with exact paths and pushed. Then the author and the reviewer play it live, and only then does the next step start. The site stays playable at every commit.
- **Deadline:** Sat Dec 5, 03:30 IST (Dec 4, 2:00 PM PST). Submit by about 23:00 IST on Dec 4.
- **Rules that still hold:**
  - desktop only (D10);
  - no words baked into art (D5);
  - "Dread, not shock" (no screen shake, flash limits);
  - honest copy (the banned-words test);
  - escape is always possible;
  - keyboard and screen-reader play;
  - reduced motion respected;
  - never wait for art (every art item has a fallback).

---

## Decisions made on Dec 2

| # | Decision |
|---|---|
| D12 | **Kiro builds all remaining code**; a reviewer outside Kiro checks it. The final-door puzzle is built as a proper Kiro spec. |
| D13 | **Sealed stations keep their chains.** Every station in every room gets an **always-visible label**. Live: bright, with the station name. Sealed: dim, "Sealed in this crypt". |
| D14 | **Station names** (used on labels, in the guide and in copy): The Rune Tablet (rune cipher), The Séance Board (séance board), The Ossuary Shelf (bone ordering), The Binding Loom (bound threads), The Cursed Reliquary (cursed object), The Vault Dial (combination dial). |
| D15 | **The desk letter becomes "Read this first"**, the scholar's guide to the stations. **Import moves** into the Menu and into Your crypts. |
| D16 | **The stations guide opens before every descent** (with a "Don't show this before every crypt" tick), lives in the letter on the desk, and is in the Menu inside the crypt. One component, three places. |
| D17 | **Final-door sigil puzzle**, built to three rules: it never blocks escape; click and keyboard only, no drag; the word comes from the notes. Sample words: HEART, HTTPS, PRESS. |
| D18 | **Long crypts stay** (the printing press stays at 4 rooms). |
| D19 | **The scary pass is art dressing plus code effects, no relighting.** Room backgrounds keep their lighting. |
| D20 | **The Autopsy sits on the same full-screen top-down desk** seen before entering, not a cropped box. |
| D21 | **The title intro plays on every page load.** Returning to the desk within a session skips it. |

---

## Station copy (core copy, `packages/core/src/copy-stations.ts`)

| Lock type | Name | What it asks | One line of lore |
|---|---|---|---|
| rune-cipher | The Rune Tablet | Spell the missing word | Its runes light only for the exact word your notes use. |
| seance-board | The Séance Board | Choose the true answer | The planchette answers once. Make it count. |
| bone-ordering | The Ossuary Shelf | Put the steps in order | The bones were laid out in sequence. Someone disturbed them. |
| bound-threads | The Binding Loom | Match each pair | Every thread belongs to one pin. Tie them true. |
| cursed-object | The Cursed Reliquary | Find the one that doesn't belong | One relic here is false. The others know which. |
| combination-dial | The Vault Dial | Turn in the number | It opens to a single number, and it remembers every wrong turn. |

## Crypt Keeper captions (fixed lines in core copy; captions only, never generated, no voice)

| Moment | Line |
|---|---|
| Enter room 1 | The first chamber. Every station is named on its tag. Every question is from your notes. |
| Enter a later room | Deeper now. The air remembers you. |
| Enter the last room | Fewer scholars reached this room than the one before. |
| First wrong answer | Something followed you. It will ask again. |
| Later wrong answers | Another one follows. |
| Ghost banished | Banished. That one won't follow you again. |
| Skip | Left for later. It will wait. |
| Challenge | Question withdrawn. The crypt can be wrong too. |
| Final door | The final recall. Spell what this crypt was about. |
| Seals | Every seal is something you were taught. |
| Escape | Daylight. Take what you remembered with you. |
| Autopsy | Here is what stayed with you, and what will come back. |

Captions appear as a short typed line in a stone strip at the bottom centre (about 4 s; instantly in full under reduced motion), announced through the polite live region, and never cover the question panel.

---

## Step 1: Landing
1. **The intro plays on every load (D21).** Remove the localStorage gate in `apps/web/src/features/title/intro-seen.ts`. Returning to the desk within a session (Menu → Return to desk, Roll it up) still goes straight to the desk. "Skip intro" stays. Update the e2e specs that rely on the old flag.
2. **Lightning and the figure more often:**
   - first event 1.5 s after the title appears, and the figure **always** shows on it;
   - then an event every 5–8 s at random;
   - the figure on about every other event, and never more than 2 events in a row without it;
   - alternate full events (flicker → main flash → afterglow → small second flash) with short ones (a single soft flash); the figure holds a beat longer on full events.
   - **Safety unchanged:** at most 3 flashes in any second, the brightest frame soft and never white, no flashes under reduced motion (the slow brighten and the figure fade keep the new rhythm).
   - **Cues:** `thunder-far` or `thunder-near` 0.4–2 s after each event; `thunder-near` plus `figure-swell` on figure events.
   - **Same commit:** update `.kiro/steering/design-system.md` ("every 5–8 s, first event within 2 s") and `master-change-list.md`.
3. **Tagline** under the title: "Every lock is a question from your notes, and every answer shows the passage that proves it." It goes in `copy-landing.ts` and the README.

**Done when:** a reload always shows the title; the first flash shows the figure within 2 s; a minute of watching never shows a strobe feel; reduced motion has no flashes.

## Step 2: Desk
1. **The props are visible.** In `apps/web/src/styles/costume.css`, add `.desk-top__target` to every `:not(:where(.room-hotspot, .final-door__seal--placed button))` exclusion (around lines 63, 73, 112, 183). Add a Playwright check that the desk-top prop images are visible and the target buttons have a transparent background.
2. **The letter is "Read this first" (D15):**
   - **Unread:** the wax seal is drawn unbroken, with a soft glint every few seconds; tag "Read this first". It's the only prop that calls attention.
   - **Opening it:** the letter unfolds full screen as a two-page spread (`desk-top/desktop/letter-open.webp` if present, otherwise the costume parchment).
     - **Left page:** the scholar's note, three lore lines, then three lines on how it works (your notes become the locks; every answer shows its passage; mistakes come back as ghosts).
     - **Right page:** the stations guide (item 3).
   - "Fold the letter" returns to the desk. From then on the seal shows broken; the read state is saved in localStorage, wrapped in try/catch.
3. **The stations guide** is one component, `StationsGuide`, with three modes: `letter`, `before-descent` and `menu`.
   - A grid of the six stations, each with its close-up picture (`art/locks/<type>/closed.webp`), name, what it asks and its lore line (station copy above).
   - In `before-descent`, the heading is "Before you descend"; the stations used in this crypt are bright and the rest are dim; it has a "Begin" seal and a "Don't show this before every crypt" tick (localStorage).
   - Keyboard: focus starts on the heading; Escape closes in the `letter` and `menu` modes.
4. **Before every descent (D16):**
   - **Sample:** pick a scroll in the chest → its card ("The human heart · Short · 2 rooms, 6 locks") → the guide → Begin → `desk-top-tilt` → `descent-desk`/`descent`.
   - **Continue or the Enter arrow:** straight to the guide → Begin → the same clips.
   - **Your notes:** see step 3.
   - If the tick is set, the guide is skipped, but it's still reachable from the letter and the Menu.
5. **Import moves (D15):** remove Import from the desk; add "Import a crypt" to the Menu (desk and crypt) and as a plaque in the Your crypts fan.
6. **The sample chest:** each scroll gets a fixed slot and a one-line tag ("The human heart · Short"). No overlap at 1024×640, 1280×720 or 1920×1080.
7. **The notes book:**
   - "Before you bring your notes" on the left page; the paste box, length, difficulty and Generate on the right page.
   - A "Use example notes" plaque that fills in about 200 words on photosynthesis (the text goes in core copy).
   - The "Enter the crypt" button beside Generate becomes a plain text link, "Try a sample instead".

**Done when:** a first-time visitor sees the props, notices the letter, can read the guide, and starts a sample through the guide; Import is in the Menu; nothing overlaps.

## Step 3: Generation wait
1. **The worker sends stage progress with counts,** and the dig screen renders it (it already has stage rows: `dig-stages.ts`, `dig-stage-list.tsx`). Labels:
   - "Concepts found 7"
   - "Questions drafted 14"
   - "Rejected: answer not in your notes 3"
   - "Set aside by blind review 1"
   - "Locks placed 8"

   Keep the honest wording rules. The counts show in a stone bar above the guide.
2. **The stations guide** (`before-descent` mode) fills the wait. When the crypt is ready, "Begin" becomes "Descend". Cancel stays.
3. *(Only if trivial)* Each rejection drops a small cracked tablet into the pit.

**Done when:** a generated crypt shows real counts as each stage finishes, and the guide is readable during the wait.

## Step 4: Descent and entering a room
1. **Station labels on every station (D13).** A small parchment tag near each station's base, always visible.
   - **Live:** bright, with the name.
   - **Sealed:** dim, "Sealed in this crypt".
   - **Position:** from the optional `labels` field in `scene.json` (asset contract v2.4); otherwise the bottom centre of the hotspot. Tags never cover another hotspot.
   - **Screen readers:** each live station's accessible name starts with the station name.
2. **Crypt Keeper captions** (the table above) at room entry; the first chapter card adds "Every station is named on its tag."
3. **Lock glint on entry:** each live station glints once (about 1 s, staggered). Off under reduced motion.
4. **Scary code effects (D19), using what exists:**
   - **Candle flicker:** random small brightness changes on the light and candle layers.
   - **Mist:** a slow drift layer between the background and the stations, never over text or the panel.
   - **A figure in a dark archway:** a half-second glimpse, now and then (every 40–90 s, never during a question), at the `figureSpots` from `scene.json` using `art/ghosts/figure.webp`; until that art exists, use the window figure sprite.
   - All off or static under reduced motion.
5. **Dressing layers (art):** if `dressing-back.webp` exists, draw it between the background and the stations; if `dressing-front.webp` exists, draw it in front of the stations, never interactive and never covering a hotspot.
6. **The room fills the window** (no black bands). The HUD is one line: room name · Room N/M · x/y locks · k concepts returning · hint candles · Menu. The Menu holds Return to desk, Stations guide, Import a crypt, Sound, save status.

## Step 5: Rooms, the gameplay moments
1. **Zoom into the object:** clicking a station scales the room toward the hotspot centre (about 2.2× over 450 ms), then fades to the close-up; reversed on close. A crossfade under reduced motion.
2. **A correct answer happens in the world first:** the close-up holds for about 900 ms, crossfades `closed` → `open`, with a warm light bloom, `lock-open` + `candle-catch`, and the room candle for that station lights; then the evidence slides in. **No camera shake.**
3. **The ghost as antagonist:**
   - **Wrong answer:** a full-size ghost (`art/ghosts/ghost-1..3.webp`) bursts from the station's hotspot centre, with a brief darken and cold tint plus `ghost-sweep`. The first time, the centred "SOMETHING FOLLOWED YOU" card and caption follow.
   - **Afterwards:** it drifts in the haunt lane at about 2× today's size, following you between rooms.
   - **When its question is due:**
     - the top bar says "A ghost waits: answer it to open the way";
     - the ghost takes over the matching sealed station (cold glow, pulsing; that station becomes clickable with "Haunted: <concept>"), otherwise it settles large at a ghost anchor;
     - focus moves to it after the last lock.
   - **Answered right:** a banish animation (the ghost dissolves upward with `ghost-return`), the line "Banished: <concept>" and the caption; the spirit candle stays at the station.
4. **Solved, wrong and skipped look different:**
   - solved: warm glow and lit candle;
   - wrong: cold tint and the ghost;
   - skipped: broken seal;
   - no lingering cyan outline after a station is settled (keep the normal focus ring).
5. **Shorter evidence:** show only the passage that proves the right answer, with the proving line highlighted and one line on why. Fold the other options behind "Show all options' evidence". Continue must be visible without scrolling at 1280×720.
6. **The ghost list text** at the bottom of rooms becomes screen-reader only.
7. **The Rune Tablet:** each typed letter fills its box.
8. **The Séance Board planchette and the Vault Dial (if the art layers exist):**
   - the planchette slides toward the selected option (`locks/seance-board/planchette.webp` over `closed-board.webp`);
   - the dial face rotates on +/− (`locks/combination-dial/dial-face.webp`).

   Without the layers, nothing changes. Keyboard behaviour is unchanged.

## Step 6: Final door (the puzzle is a Kiro spec)
1. **Layout:**
   - the stray "Sample crypt" bar goes into the header;
   - a full-screen stage with no scrollbars at 1024×640 and up;
   - seal questions open in the same overlay as the stations;
   - the seals are spaced evenly.
2. **Seals and ghosts:** a ghost whose concept is on a seal takes over that seal (cold glow, the ghost hovering in front). Answered right: banished, as in step 5.
3. **The sigil puzzle (D17). Write it as a Kiro spec:** `.kiro/specs/final-recall-sigils/` with requirements, design and tasks.
   - **The word:** each crypt has an optional `recallWord`.
     - Samples: HEART, HTTPS, PRESS (added to the sample data).
     - Generated crypts: the pipeline picks the crypt's most-cited concept term when it's a single word of 4–8 letters that appears verbatim in the notes; otherwise there's no word and no puzzle.
   - **The sigils:**
     - each settled room station (solved, wrong-settled, skipped or challenged) drops one letter, in station order, until the word is covered;
     - solved stations give a bright sigil, the others a cracked one;
     - letters not covered by stations are pre-placed and cracked.
   - **At the door,** before the seals: "THE FINAL RECALL" card, the empty slots and the shuffled sigils (a deterministic shuffle seeded from the run ID).
   - **Controls:** pick a sigil, then pick a slot, or use the arrow keys plus Enter; the same accessible controls as the Ossuary Shelf. No drag.
   - **Help:**
     - "Place one sigil" places a correct letter (unlimited, not scored);
     - "Skip the recall" is always there;
     - either way the seals then open.
   - **When it's solved:** the sigils flare, `seal-press` plays, and the seals become active.
   - **Engine:** new reducer events; the state is plain JSON (no Set or Map); it saves and resumes; old saves without `recallWord` load fine; the export and import format accepts it as optional.
   - **The Autopsy** shows "Final recall: HEART (arranged / placed with help / skipped)". It is not part of the learning outcomes.
   - **Property tests:**
     - escape is reachable from any final-door state without solving the puzzle;
     - the sigils always spell exactly the word;
     - save and resume keep the puzzle state.
4. **Captions:** "The final recall…" then "Every seal is something you were taught."

## Step 7: Escape
1. After the last seal: the `escape` clip with `escape-door`, then hold on the daylight doorway (or the dawn desk) behind "YOU ESCAPED. WHAT STAYED WITH YOU?" and the escape caption. Never drop back into the last room (the sealed stations show as silhouettes there).

## Step 8: Autopsy
1. **The same full-screen top-down desk (D20):**
   - the same framing, scale and props as the desk before entering, props dimmed (`background-dawn.webp` if present, otherwise a warm overlay);
   - the scroll unrolls across `scrollArea`, and "Roll it up" sends it onto the Your crypts stack;
   - no letterbox, no cropped box, no page scroll (the scroll scrolls inside).
2. **Fixes:**
   - "Show source excerpt" goes on its own line under each concept;
   - the challenged counts come from one selector, with a property test that the outcome totals equal the rooms plus final-door totals.
3. **An Autopsy you watch:**
   - rows reveal one by one (about 250 ms apart, with a count-up and a quill scratch);
   - then a wax-seal verdict stamps: "Escaped clean" (no ghosts left) or "Escaped haunted" (some remain);
   - the Autopsy caption;
   - reduced motion shows everything at once.

## Step 9: Write-up and README (author + reviewer; Kiro may draft)
- Remove every TODO from `docs/kiro.md` and `README.md`. Where there's no capture, cut the claim.
- Fill the results table from `eval/results/2026-11-28.json`, or delete it.
- One "Kiro caught this" story with its commit hash. Note the second Kiro surface if one was used.
- An honest disclosure: planning, reviews, art and the Dec 1–2 polish were done outside Kiro; the engine, specs, tests and hooks, and the Dec 2+ steps, were done with Kiro.

## If time allows (only after step 8 is live)
- "Face your ghosts": a short replay of only the missed concepts, using the existing alternates.
- A ghost hovering over Your crypts when a saved crypt has review-due concepts ("2 ghosts are waiting").

## Not doing
Camera shake; Sonniss audio; an in-scene HUD (chain per lock, ghosts in the rose window); room relighting; committing the eval ledger files; cutting Long crypts; removing the sealed stations; asking for a reason on each challenge; a retroactive design-critic report.
