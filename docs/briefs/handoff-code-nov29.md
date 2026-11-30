# Handoff: code chats (both people), from Nov 29

You're writing code for **Escape the Crypt** (Kiroween 2026, Costume Contest). The engine is finished. Steps 0–7 of the Nov 28 costume plan are live (no lantern mode, the costume system, the room screen, the lock overlay, the desk menu, the title, the generation transitions, samples by length).

There are **three code chats**, each with its own paths (`plan-nov29.md` section 2):

| Chat | Person | Chunks | Paths |
|---|---|---|---|
| **Front-of-house chat** | A | F0–F4 | `features/title`, `desk`, `dig`, `descent`, `ingest`, `share`, `art-sets`; `app.tsx`, `main.tsx`, `routes.ts`; `styles/`; A's core copy files; A's e2e specs |
| **Crypt chat** | B | R0–R7 | `features/crypt`, `start`, `generate`, `sound`; `state/`; `packages/` (except A's copy files); worker, scripts, `.kiro`, CI and configs; the other e2e specs |
| **Samples chat** | B | S1 | `samples/`, `packages/core/src/sample-crypt/`, `state/sample-crypt-source.ts`, `e2e/sample-nav.ts`, `e2e/crypt-helpers.ts` (until S1 is merged) |

**The first thing to do in a new chat:** say which chat you are, and re-read your row. Everything outside your paths is read-only to you. The halves meet only at the four seams in `plan-nov29.md` section 3 (`renderAutopsy`, `useSound()`, `art-sets`, return to desk).

**Read first, in this order:** `plan-nov29.md`, `master-change-list.md`, `asset-contract.md` (sections 7–13), `sound-contract.md`, `.kiro/steering/*.md`, then this doc.

---

## 1. Non-negotiables

1. **Playable at every commit.** Each patch leaves the live site playable from the title to the Autopsy. Never push a half-built screen.
2. **Never wait for art or sound.** Every v2.0 asset is optional. Build each feature with its fallback first (the fallbacks are listed in the contract), then make it pick up the real file when it exists. Whole-screen sets (`desk-top/`, `final-door/`) switch on only when their `scene.json` and every file it names exist.
3. **Stay inside your chat's paths** (the table above). Code chats never write art, audio, `ASSETS.md` or the contracts. Need something outside your paths? Write it as an **Ask** for your person to raise at the check-in: the exact file, field or behaviour, and why. Log your work in your person's log: `docs/log-a.md` for A, `docs/build-log.md` for B.
4. **One visual system.** Use the costume pieces (`apps/web/src/styles/costume.css`, `features/costume/`) and `tokens.css`. No one-off colours, no browser-default controls.
5. **Readable and comfortable:**
   - real HTML text on evenly lit parchment or stone;
   - body text ≥ 18px (desktop only, D10: no phone layouts; touch devices get the notice);
   - AA contrast;
   - every target ≥ 44px;
   - nothing blocks input for more than 1 s;
   - every clip is skippable.
6. **Accessible:** full keyboard and screen-reader play; one polite live region; a visible focus on every control; `prefers-reduced-motion` respected everywhere (ghosts still, no lightning flashes, no lift or bob); no drag needed. Desk props and ghosts are real `<button>`s with names.
7. **Honest copy:** all learner-facing text lives in `packages/core/src/copy*.ts` and passes the banned-words test.
8. **Steering:** "Dread, not shock" and "Horror through consequence and story" (`design-system.md`, `tone.md`). Flashing: at most 3 flashes in any second, soft, off under reduced motion.

---

## 2. Workflow (Claude can't push and can't run e2e)

1. **Clone in the cloud workspace:** `git clone https://github.com/NotUmesh/escape-the-crypt.git etc && cd etc && corepack enable && corepack prepare pnpm@12.23.0 --activate && pnpm install --frozen-lockfile`. Before each patch: `git fetch && git reset --hard origin/main`.
2. **Change, then run:** `pnpm typecheck`, `pnpm lint`, `cd packages/core && npx vitest run --maxWorkers=50%`, `cd apps/web && npx vitest run --maxWorkers=50%`, `cd apps/worker && npx vitest run`, `pnpm exec vitest run --project scripts`. All green.
3. **Read the affected e2e specs** in `apps/web/e2e/` and update them in the same patch when you change a selector, a heading, a button name or a layout.
4. **Make the patch:** commit with the attribution lines from your system reminder and run `git format-patch -1 HEAD`. Then save it to your person's computer: with `device_commit_files` if the session is linked (into their `patches/` folder beside the repo), otherwise send it with `SendUserFile`. Name it `<A|B><NNNN>-<name>.patch` and number upward within your person's own series, so the two series never clash.
5. **Give your person these commands** (PowerShell on Windows; the same git commands work in bash):
   ```
   git pull --rebase
   git apply --3way ..\patches\<NNNN>-<name>.patch
   git add -- <exact paths, inside your chat's paths only>
   git diff --cached --stat
   git commit -m "<message>"
   git push
   ```
   Give the expected file count for `--stat`.
6. **Wait for CI** (lint, typecheck, unit tests, Playwright on chromium, firefox and pixel). If it's red, fix it in the next patch before anything else. Never stack features on a red CI.
7. **After a green push,** check the live site (https://escape-the-crypt.pages.dev) in the built-in browser at 1280×720 and 1920×1080, if the session has it.
8. **Log it:** one short entry per chunk in your person's log.

**Git on a person's computer:** don't run git there through the device shell. It can't delete files and leaves `.git/*.lock` files behind. If one appears, move it aside (`mv .git/index.lock .git/stale-index-lock`). Never commit `eval/results/ledger-*.json`, `docs/captures/*.yml`, `.blend` files or secrets.

---

## 3. Where things are (code)

- `features/title/`: the title screen (lightning overlay, window layers from `art/desk/*/window-lightning.webp` and `window-ghost.webp`).
- `features/desk/`: the desk hub (`desk-hub.tsx`, props from `art/desk/scene.json` v2), `bring-notes-screen.tsx`, `settings-slot.tsx`, `import-crypt.tsx`, `book-stack.tsx`, `sample-shelf.tsx`, `front-of-house*.tsx` (routing).
- `features/dig/`, `features/descent/`, `features/motion-art.ts`: the stair loop, the clip gate, motion helpers.
- `features/crypt/`:
  - `crypt-flow.tsx` (the run);
  - `room-screen.tsx` and `art-stage.tsx` (layers, hotspots, candles from `scene.json`);
  - `lock-closeup.tsx`, `question-panel.tsx`, `question-controls.tsx` and the six `*-panel.tsx`;
  - `evidence-panel.tsx`;
  - `ghost-layer.tsx`, `drawn-ghosts.ts`, `ghost-assignment.ts`, `ghost-list.tsx`, `haunting-scope.ts`;
  - `final-door*.tsx`, `door-stage.tsx`, `door-layers.tsx`;
  - `autopsy-view.tsx`;
  - `scene-types.ts`, `scene-layout.ts`, `scene-loader*`, `panel-side.ts`.
- `features/share/`: the share card.
- **Engine** (`packages/core/src/runtime/`):
  - Ghosts spawn on a wrong answer (`ghost-queue.ts`) and become due after 3 judged answers (`GHOST_DELAY`), with at most 2 returns per concept.
  - `materialiseDueReturns` (`room-clearing.ts`) turns due ghosts into **Return_Slots** of the current room (`room.dueReturnSlots`, each with `currentQuestionType`). Ghosts that aren't due carry into the next room.
  - Final-door slots are in `final-door-slots.ts`.
  - Spirit candles: `SpiritCandleState`.

---

## 4. The chunks (details; acceptance = the matching section of the master change list)

### Front-of-house chat (Person A)

**F0. Seams on A's side.**
- `apps/web/src/features/art-sets/`: `assetExists(url)` (a HEAD request or image `onerror` probe, cached per session) and `useArtSet(name)`, which returns the parsed `scene.json` only when it and every file it names exist, otherwise `null`. Add typed parsers for `desk-top/scene.json` v3, `final-door/scene.json`, and the room additions (`hauntLane`, `-sealed`, `door-chains`), since B will import them. Add tests.
- **The desktop-only notice (D10):** in `app.tsx`, when `matchMedia('(hover: none) and (pointer: coarse)')` matches, render only the notice: the title poster behind a parchment card with the heading "The crypt needs a bigger desk", one line from `copy-landing.ts` ("Escape the Crypt is made for a desktop or laptop with a mouse or trackpad and a keyboard."), the site link as text, and a "Copy link" plaque. No other app code loads.
- Remove the phone code paths in A's folders: the desk's `mobile` layout (`desk-scene-layout.ts`) and the `-mobile` clip and poster choice (title, to-desk, stairs loop, descent).
- Once B's R0 is merged, mount `SoundProvider` once in `app.tsx`.

**F1. Landing.**
- Replace the periodic flash with the 3 s lightning event: flicker → main flash → afterglow → small second flash, every 10–20 s at random. Never more than 3 flashes in any second; the brightest frame is soft, not white.
- On about 1 in 3 events, show the `window-ghost` layer only while the window is lit (gone after the second flash), and make the candle flame shudder.
- Play `thunder-*` 0.4–2 s after each event, and `figure-swell` on figure events.
- Show three lore lines on stained parchment (`parchment/stain-*` if present; otherwise CSS), revealed one after another.
- Wax seal "Enter the crypt", plus "Skip intro" and a Sound toggle.
- Reduced motion: no flashes; the window slowly brightens and dims and the figure fades.

**F2. Top-down desk** (switches on when `useArtSet('desk-top')` is non-null; until then the current desk stays).
- **Props:**
  - each prop is a `<button>` over its hotspot, with `prop-<id>` and `prop-<id>-shadow` stacked;
  - idle: a 2–4px bob over 4–6 s, each prop out of phase;
  - hover or focus: the prop translates up about 1.5% and scales 1.04 while its shadow stays, grows and blurs; a cold candle-glow rim acts as the focus indicator (plus the standard focus ring under forced colours);
  - labels are real text in the ink font, written on the art's blank tags at `tag`;
  - reduced motion: no bob or lift, just the glow.
- **What each prop does when pressed:**
  - **Book:** `book-open` fills the screen; page 1 (paste or drop, privacy line) on the left page, page 2 (preview, length, difficulty, the "Your notes become the locks" card, the Generate seal) on the right page, with a back plaque. This is one surface, never a panel inside a panel.
  - **Chest:** `chest-open` with three `scroll-sample` sprites at `sampleScrolls`, each tagged with the sample name and length ("Notes left behind").
  - **Stack:** fans the saved crypts out as book spines (reuse `art/desk/books/*`), each with Continue, Start again and Export; a finished crypt shows a tied scroll and reopens its Autopsy.
  - **Letter:** `letter-open` holding the import flow.
  - **Enter the crypt** (contract v2.1: there's no stairs prop any more): a code-drawn arrow button at `enterCrypt` plays `desk-top-tilt`, then `descent-desk`. It continues the latest crypt, or opens the chest if there's none.
- **Title → desk:** play `to-desk-top`, falling back to a crossfade.
- **Fallback for each open state:** the costume parchment sheet on the desk.

**F3. Autopsy scroll** (rendered through B's `renderAutopsy` seam, passed from `front-of-house.tsx`; the data comes from B's selectors, so ask B for any data change).
- Back at the desk (`background-dawn` if present, else a warm CSS overlay); a scroll unrolls inside `scrollArea` (`scroll-top`, a `sheet-tile` body, `scroll-bottom`; fallback: CSS) and `scroll-unroll` plays.
- **Contents, in this order:**
  1. learning outcomes (first time / with hint / on retry / review due / challenged);
  2. rooms and final door counted separately;
  3. the challenge count fixed;
  4. a source passage for each review-due concept;
  5. the share card;
  6. the actions.
- **Actions:**
  - wax seal "Roll it up": the scroll rolls up, `scroll-rolled` slides to `stackDrop`, `scroll-roll` plays, it's saved with the crypt, and focus goes to the stack prop;
  - plaque "Replay this crypt": saves first, then restarts.
- Escape and Menu → Return to desk act as "Roll it up".
- The scroll scrolls internally with its rods fixed. Reduced motion: it appears open, and closes with a fade.
- Once the scroll ships, ask B to delete the old `AutopsyView` path. Reopen read-only from the stack.

**F4. Front-of-house QA.**
- e2e and axe specs for A's screens (title, desk, notes book, import, scroll): update them for the new desk.
- A keyboard pass, and a small-window (1024×640) and 200% zoom pass, on A's screens.
- Then README, `docs/kiro.md` and the Devpost text, with Person A.

### Crypt chat (Person B)

**R0. Foundations and seams on B's side** (push it first: the seams unblock A).
- `renderAutopsy?: (ctx: AutopsyContext) => ReactNode` on `CryptFlow`, used in `crypt-run-view.tsx` in place of `AutopsyView` when it's passed (contract in `plan-nov29.md` section 3).
- `apps/web/src/features/sound/`:
  - `SoundProvider` and `useSound()` → `{ play(cue), setAmbience(cue | null), enabled, setEnabled }`;
  - Web Audio with HTML audio as the fallback; unlocks on the first user click;
  - the preference in `localStorage` (wrapped in try/catch);
  - silent for any cue missing from `audio/manifest.json` or on disk;
  - the `SoundCue` union type matching `sound-contract.md`, with a test that parses the contract's table and compares the IDs.
- Create empty `packages/core/src/copy-landing.ts` and `copy-autopsy-scroll.ts` (each exporting an empty `as const` object), and export them from `index.ts`. They're A's from then on.
- Remove the leftover lantern references (`haunting-scope.ts`) and the overlay's use of `panelSide` (keep the type field for old files).
- **Desktop only (D10):** remove the `pixel` project from `apps/web/playwright.config.ts` and the phone-only branches in e2e (`isMobile` checks, the `'tap'` mode in `sample-nav.ts`: coordinate with the samples chat, which owns that file); remove the crypt's phone layout code (reading `mobile` blocks in `scene-types.ts` / `scene-layout.ts`, the stacked panel CSS). Tests that pin mobile behaviour are removed, not skipped.

**R1. Shell.**
- One full-screen stage component for rooms, the final door and escape. This fixes the 48rem final door: the width override must apply to every stage, not only `.room-screen`.
- A stone HUD bar: "Room N/M · x/y locks · k concepts returning" plus the hint candles.
- A Menu button that is always present (Return to desk, "Progress saved" status, Sound on/off).
- Return to desk and Replay this crypt as distinct actions.
- No blank close-up while loading: show the closed art or poster immediately.
- No save warning after replay.

**R2. Question panel.**
- Close-up on the left, parchment on the right, about 50/50 (desktop only; at 200% zoom the parchment scrolls).
- Every action under the answers: wax-seal Submit, plaques for Hint (n), Skip, Challenge, then one Close.
- Full-row option targets with smaller radios.
- Evidence in place.
- A skip settles the lock with a **broken-seal** mark, no candle and no light pass.
- A challenge shows "Question withdrawn" and the replacement.
- Keep every accessible name the e2e specs use, or update the specs.

**R3. Rooms.**
- **Chapter cards:** a parchment card, about 2.5 s, dismissible, announced politely, with copy in core:
  - sample intro;
  - "CHAPTER I · THE BURIAL CHAMBER" for each room;
  - "SOMETHING FOLLOWED YOU" for the first wrong answer;
  - "THE FINAL RECALL" for the final door;
  - "YOU ESCAPED. WHAT STAYED WITH YOU?" at escape.
- **Live and sealed stations:**
  - draw the room's 3 live locks;
  - draw every other station as sealed: the `lock-<lock>-sealed` layer, or the fallback (dimmed with a code padlock);
  - sealed stations aren't focusable, but get `aria-hidden` decoration plus one sentence in the room description ("Three stations are sealed.").
- **Room cleared:**
  - if `door-chains` exists, it drops and fades (600 ms; instant under reduced motion) and `chains-fall` plays;
  - then the door opens to the next chamber (`door-open`, `light-door`), `door-open` plays, and the "Go to the next room" seal appears.

**R4. Ghosts** (the signature mechanic; take care with performance: CSS transforms only, at most 5 drawn).
- **Spawn:**
  - on a wrong answer, after the evidence is dismissed, a 0.5 s edge shimmer plays;
  - the ghost rises from that lock and sweeps across the room to the `hauntLane` while the candles gutter for 600 ms, and `ghost-sweep` plays;
  - the first time only, the "SOMETHING FOLLOWED YOU" chapter card shows first.
- **Drift:** slow paths inside `hauntLane` (or between `ghostAnchors`), 20–40 s loops; each ghost uses a sprite variant (`ghost-1..3`), falling back to the drawn ghost.
- **Ghosts between rooms:** they stay in the run state and appear in the next room's lane.
- **Escalation:** 2+ ghosts increase the candle flicker; 3+ add a frost vignette at the edges (never over text); above 5, draw 5 and thicken a mist band in the lane.
- **Each ghost is a button:**
  - its name is "<concept>, returns later"; a tag shows on hover or focus;
  - the HUD shows "k concepts returning"; the Menu lists them;
  - the live region announces spawns and returns.
- **Return** (when the engine adds a Return_Slot to the room):
  - the ghost drifts down and possesses the sealed station whose lock type matches `currentQuestionType`;
  - the station gets a cold glow and becomes clickable with the name "Haunted: <concept>"; if the room has no such sealed station, the ghost settles at the nearest `ghostAnchor` and is clickable itself;
  - `ghost-return` plays;
  - the question opens in the same panel with that lock type's close-up.
- **Answering the return:**
  - correct: the ghost dissolves into a `spirit-candle` with a cold flame at the station or anchor, labelled "Recalled on retry", and `spirit-candle` plays;
  - wrong: it stays and goes on to the final door or "review due", following the engine.
- **Reduced motion:** ghosts appear in place, faint and still, with no sweep.

**R5. Final door.**
- Its own stage, using `final-door/` or the fallback: the last room's `door-closed` plus costume wax seals.
- The "THE FINAL RECALL" card, then the HUD reads "N seals remain".
- Seals sit at `seals[i]`; each opens the same question panel.
- On an answer, skip or challenge, `seal-intact` turns to `seal-broken` and `seal-break` plays.
- Outstanding ghosts are seals and drift near their seal.
- The scratches line is also shown as real text on the card.
- After the last seal, play the `escape` clip with `escape-door`, then the "YOU ESCAPED" card, then hand over to `renderAutopsy` (A's scroll).
- The door never claims to be open while seals remain.

**R6. Autopsy data.**
- In the core selectors: learning outcomes in order (first time, with hint, on retry, review due, challenged); rooms and final door counted separately; the challenge count fixed; a source passage for each review-due concept.
- The `AutopsyContext.state` already carries this. Expose any new derived data as selectors A can call.

**R7. Sound wiring and QA** (crypt side; A wires the title, desk and scroll cues in F1–F3).
- Ambience for the crypt scenes (crossfade about 1.5 s): rooms → `amb-crypt`, final door → `amb-final-door`, escape → `amb-dawn`. A sets the rest in F1–F3: title → `amb-title`, desk → `amb-desk`, generation wait → `amb-stairs`, and the Autopsy scroll keeps `amb-dawn`.
- Each event plays its cue from the contract table.
- Throttle `ui-hover` to once per 250 ms. Never play the same cue twice at once. Pause ambience when the tab is hidden.
- The Sound toggle in the Menu (B) and on the title (A) both use `useSound().setEnabled`; it starts on and is remembered.
- Sound is never the only signal for anything.
- **QA:**
  - crypt e2e updated for the panel, ghosts, final door and sealed stations;
  - axe on every crypt screen; a full keyboard run; a screen-reader run;
  - a small-window and 200% zoom pass, and the drifting-ghost performance;
  - the Power bundle; the release tag.

### Samples chat (Person B)

**S1. Samples** (only this chat touches the sample files until S1 is merged).
- The room layouts are in `packages/core/src/sample-crypt/<sample>.ts` (the builders) and the questions in `samples/questions/<sample>.json`, with each question's `lockType`, `role` (primary or alternate), its evidence quoted exactly from `samples/<sample>.txt` (4–25 words) and its hint.
- **The human heart:** Short. 2 rooms × 3 locks, covering all six lock types across the two rooms, with alternates for each concept (ghost returns need them) and 2–4 final-door questions.
- **HTTPS:** Standard, 3 rooms × 3 locks.
- **The printing press:** Long, 4 rooms × 3 locks; room 4 uses room 1's art unless `crypt-hall` exists.
- Bump `SAMPLE_MANIFEST_IDS` to `-v3`, keeping v2 and the legacy IDs resolving, so saved runs still load their old layout.
- Each new question must pass `runChecks`. Run the sample tests (`packages/core/src/sample-crypt/*.test.ts` and `packages/core/src/mapper/*.test.ts`).
- Update `apps/web/e2e/crypt-helpers.ts` and `sample-nav.ts` for the new layouts (they answer sample questions), then the room-binding tests in `apps/web/src/state/` if they pin counts. Those `state/` tests are the crypt chat's area: tell Person B, so the two patches aren't applied at the same time.
- Copy that frames each sample as a lost scholar's notes is A's (F2).

## 5. Working with your person

- Plain status: what's done, what isn't, what's risky. Exact commands and exact `--stat` counts.
- One feature per patch. Say which CI result you're waiting for.
- At the 13:00 and 21:00 IST check-ins, give your person four lines to post: **Pushed / Next / Blocked / Asks.**
- Any change in behaviour that isn't in the master change list: propose it, and if both people agree, edit `master-change-list.md` in the same patch.
- After the 20:00 IST Dec 4 cut-off: bug fixes only.
