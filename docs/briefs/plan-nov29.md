# Finishing plan, Nov 29 → Dec 5 (two people)

The single plan for finishing Escape the Crypt. It splits the remaining work between two people so they never edit the same files and never contradict each other. Every new chat reads this first, then its own handoff.

| Doc | What it decides |
|---|---|
| `docs/briefs/master-change-list.md` | **What** we're building (features, tagged with chunk IDs) |
| `docs/briefs/plan-nov29.md` (this) | **Who** builds what, **when**, the code seams between the two halves, and the rules that keep them from colliding |
| `docs/briefs/asset-contract.md` (v2.0) | The art interface: every image and clip name, size and `scene.json` field (owner A) |
| `docs/briefs/sound-contract.md` (v1.0) | The sound interface: cue IDs, formats, loudness (owner B) |
| `docs/briefs/handoff-code-nov29.md` | How the code chats work, for both people, with every chunk's details |
| `docs/briefs/handoff-art-nov29.md` | The art chats (Person A) |
| `docs/briefs/handoff-sound-nov29.md` | The sound chats (Person B) |
| `.kiro/steering/*.md` | Product rules; rewritten Nov 29 to match this plan |

**If two docs disagree:** the contracts win on names, sizes and fields; the master change list wins on behaviour; this plan wins on ownership, seams and dates. Older docs (`handoff-art-chat.md`, the project's `handoff-*-nov28.md`, the mockup and front-of-house briefs) are background only.

---

## 1. The two people

| | **Person A: art + front-of-house code** | **Person B: sound + crypt code** |
|---|---|---|
| Builds | The screens **above ground**: landing, top-down desk, notes book, import, Your crypts, the Autopsy scroll, plus every image and clip | The screens **below ground**: the run shell, question panel, rooms, ghosts, final door, the engine, samples, plus every sound |
| Runs | One front-of-house code chat, art chats (Blender MCP) | One crypt code chat, one samples chat (in parallel), sound chats |
| Also owns | Demo video, Devpost text and media, README, `docs/kiro.md` | CI, e2e infrastructure, the Power bundle, the release tag |

Why this split: each person's code mostly consumes their own assets (A's desk code uses A's desk renders), so most art-to-code back-and-forth happens inside one person's head. Sound is lighter than art, so B carries more of the code.

---

## 2. Ownership map

Nobody edits a path the other person owns. Reading and importing from the other side is fine; editing isn't. If you need a change there, raise it as an **Ask** (section 5).

**Person A**
- `apps/web/src/features/title/**`, `desk/**`, `dig/**`, `descent/**`, `ingest/**`, `share/**`, and the new `art-sets/**`
- `apps/web/src/app.tsx`, `main.tsx`, `routes.ts`
- `apps/web/src/styles/**` (the shared costume pieces and tokens; B uses them as they are and asks A for any new shared piece)
- Core copy files: `packages/core/src/copy-front-of-house.ts`, `copy-import.ts`, `copy-share.ts`, `copy-judge.ts`, and the new `copy-landing.ts` and `copy-autopsy-scroll.ts` (B creates these two empty in R0 and adds their exports; they're A's from then on)
- e2e: `title-screen`, `front-of-house`, `desk-nav`, `ingest*`, `import-crypt`, `judge-access`, `run-settings`
- `apps/web/public/art/**`, `docs/briefs/asset-contract.md`, the **Art** section of `ASSETS.md`, `docs/log-a.md` (A's log, for art and code)
- `README.md`, `docs/kiro.md`, the Devpost text

**Person B**
- `apps/web/src/features/crypt/**`, `start/**`, `generate/**`, the new `sound/**`, `motion-art.ts`, `use-prefers-reduced-motion.ts`
- `apps/web/src/state/**`, `apps/web/src/test-support/**`
- `packages/**` except A's copy files above (including `packages/core/src/index.ts`; A asks for any new export line)
- `apps/worker/**`, `scripts/**`, `powers/**`, `.kiro/**`, `.github/**`, `package.json`, `pnpm-lock.yaml`, all config files
- Every e2e file not listed under A, including the shared helpers
- `apps/web/public/audio/**`, `docs/briefs/sound-contract.md`, the **Sound** section of `ASSETS.md`, `docs/build-log.md` (B's log), `docs/deploy.md`
- **B's samples chat only, until S1 is merged:** `samples/**`, `packages/core/src/sample-crypt/**`, `apps/web/src/state/sample-crypt-source.ts`, `apps/web/e2e/sample-nav.ts`, `apps/web/e2e/crypt-helpers.ts`. B's main code chat stays out of these until then.

**Shared, changed only when both agree** (the person making the edit commits it): `plan-nov29.md`, `master-change-list.md`, `handoff-code-nov29.md`. `eval/**` belongs to the author.

---

## 3. The code seams (the only places the two halves meet)

Each seam is added by its owner in their **first** patch and works **with or without** the other side, so neither person ever waits on the other.

1. **The Autopsy hand-off** (B adds it in R0).
   - `CryptFlow` gets an optional prop `renderAutopsy?: (ctx: AutopsyContext) => ReactNode`, where `AutopsyContext = { state, assets, dispatch, announce, sampleTitle, onRollUp: () => void, onReplay: () => void }`.
   - `onRollUp` saves the run and returns to the desk. `onReplay` saves, then restarts the crypt.
   - When the prop isn't passed, the old `AutopsyView` shows, so nothing breaks before A's scroll exists. A passes it from `front-of-house.tsx` in F3.
   - Autopsy **data** (counts, outcomes, the challenge-count fix) is engine work, so it's B's (R6). A renders whatever the selectors return.
2. **The sound API** (B adds it in R0).
   - `apps/web/src/features/sound/` exports `SoundProvider` and `useSound()`, which returns `{ play(cue), setAmbience(cue | null), enabled, setEnabled }`, plus the `SoundCue` union type matching `sound-contract.md`.
   - Before any sound file exists, every call is silent.
   - A mounts `SoundProvider` once in `app.tsx` (F0) and calls `play` and `setAmbience` from the title, desk and scroll. B calls them from the crypt.
3. **The art-set check** (A adds it in F0).
   - `apps/web/src/features/art-sets/` exports `useArtSet(name)` and `assetExists(url)`, cached per session. A set counts as present only when its `scene.json` and every file it names exist.
   - B uses it for `final-door/`, ghosts, sealed layers and the other room additions. Until F0 lands, B builds the fallbacks first, which B needs anyway.
4. **Return to desk.** B's Menu uses the existing return-to-start path (`renderStart`), so the desk (A's) appears. Neither side changes how that routing works.
5. **Copy.** Each person adds strings only to their own copy files. Both keep the banned-words test green.

---

## 4. The chunks

### Person A: art and front-of-house code

| ID | Chunk | Target |
|---|---|---|
| **F0** | `art-sets` helper; the **desktop-only notice** for touch devices (D10); remove phone code paths in A's folders (desk mobile layout, `-mobile` clip choice); mount `SoundProvider` in `app.tsx` once B's R0 is merged | Nov 30 |
| **W1** | Art: top-down desk, desktop: empty desk plate, five props with separate shadow layers, blank tags, `desk-top/scene.json` v3 | Nov 30 |
| **W2** | Art: ghosts ×3, spirit candle, parchment set (sheet, scroll ends, rolled scroll, stains) | Nov 30–Dec 1 |
| **F1** | Landing: 3 s lightning event, the figure on about 1 in 3 events, stained-parchment lore, Skip intro, Sound toggle, safe-flash rules, thunder cues | Dec 1 |
| **W3** | Art: open book, open chest with scrolls, open letter, dawn desk, the title → desk-top clip | Dec 1 |
| **F2** | Top-down desk: props as the only buttons, bob and lift with the shadow staying, code labels on the tags, in-scene opens (book form on its pages, chest scrolls, stack fan, letter import), desk cues | Dec 2 |
| **W4** | Art: sealed lock layers, door chains plus chainless doors, door-open showing the next chamber, `hauntLane` in each room's `scene.json`; finish crisp v1.6 rooms | Dec 2 |
| **F3** | Autopsy scroll on the desk via `renderAutopsy`: unroll, the order of contents, Roll it up into the stack, Replay, reopen read-only from the stack, scroll cues | Dec 3 |
| **W5** | Art: final-door stage (sealed door with scratches, intact and broken seals, `final-door/scene.json`) | Dec 3 |
| **F4** | Own-area e2e and axe updates, keyboard pass, small-window and 200% zoom pass | Dec 4 |
| **W6** | Art: fixes from B's review; once F0 and R0 are merged, delete every mobile art file (`*/mobile/`, `*-mobile*` clips and posters) and the `mobile` blocks in `scene.json` | Dec 4 |
| **V1** | Demo video on the live build after the cut-off; Devpost text and media; README and `docs/kiro.md` | Dec 4–5 |

### Person B: sound and crypt code

| ID | Chunk | Target |
|---|---|---|
| **R0** | Foundations: `renderAutopsy` seam; `sound/` (provider, cue type, unlock on first click, toggle remembered, silent without files); create the empty `copy-landing.ts` and `copy-autopsy-scroll.ts` and export them; remove the last lantern references and the overlay's use of `panelSide`; **desktop only (D10)**: drop the `pixel` Playwright project and the phone-only e2e branches (`isMobile`, `'tap'`), and remove the crypt's phone layout code (scene `mobile` blocks, the stacked panel) | Nov 30 |
| **R1** | Shell: one full-screen stage (rooms, final door, escape); HUD; Menu (Return to desk, save status, Sound); Return vs Replay; fix the 48rem final door, the blank close-up and the save warning after replay | Nov 30–Dec 1 |
| **R2** | Question panel: 50/50, actions under the answers, one Close, full-row options; skip = broken seal (no candle); challenged state; evidence | Dec 1 |
| **S1** | *(samples chat, in parallel)* The human heart as 2 rooms × 3 locks covering all six types; HTTPS 3 rooms; the printing press 4 rooms; all questions pass the checks; manifest IDs bumped to v3; sample e2e helpers updated | Dec 1–2 |
| **R3** | Rooms: chapter cards, 3 live locks, sealed stations, chains fall, the next chamber shows, "Go to the next room" | Dec 2 |
| **SND1** | Sound: ambience loops (title, desk, stairs, crypt, final door, dawn) | Dec 2 |
| **R4** | Ghosts: rise and sweep, haunt-lane drift, follow you, escalation, tags, HUD count and Menu list, possession of the return lock, spirit candle, reduced motion and screen reader | Dec 2–3 |
| **R5** | Final door: sealed stage, THE FINAL RECALL, seals in the same panel, ghosts as seals, scratches as text, escape clip, YOU ESCAPED card, then hand to `renderAutopsy` | Dec 3 |
| **R6** | Autopsy data: learning-outcome order, room and door counts kept separate, the challenge count fixed, source passages for review-due concepts | Dec 3 |
| **SND2** | Sound: all one-shots | Dec 3 |
| **R7** | Crypt-side sound wiring (ambience per scene, event cues, throttling); the mixer; then QA: crypt e2e, axe, keyboard, small-window and 200% zoom, performance; Power bundle; release tag | Dec 4–5 |

---

## 5. How the two people stay in sync

1. **Two check-ins a day,** 13:00 and 21:00 IST, in your shared chat (not the repo). Four lines each:
   - **Pushed:** what's live now;
   - **Next:** chunk IDs;
   - **Blocked:** waiting on the other person;
   - **Asks:** changes needed in the other person's paths (exact file, field or behaviour, and why).
2. **Contract changes:**
   - A owns the art contract and B owns the sound contract.
   - A change is requested as an Ask; the owner edits the contract, bumps its version, adds a changelog line and pushes.
   - Additions are always optional; nothing gets renamed without both agreeing.
   - Seam changes (section 3) need both people's agreement and go in this plan in the same commit.
3. **Git:**
   - Both on `main`. Before every push: `git pull --rebase`.
   - Commit **exact paths** inside your own areas only (never `git add -A` or `.`), and check `git diff --cached --stat`.
   - Logs are separate: `docs/log-a.md` for A, `docs/build-log.md` for B.
   - `ASSETS.md`: A edits only its Art section, B only its Sound section.
   - Push one thing at a time and wait for CI to go green. Whoever turns CI red fixes it before anyone pushes again.
4. **Review on the live site** after each green push (https://escape-the-crypt.pages.dev, at 1280×720 and 1920×1080). If something of yours shows up wrong in the other person's area, post an Ask with a screenshot.
5. **A decision made in chat isn't a decision** until it's in the master change list. Whoever proposes it edits the list in the same commit as the change.

---

## 6. Calendar

| Day | Person A (art + front-of-house code) | Person B (sound + crypt code) |
|---|---|---|
| **Sun Nov 29, evening** | Read the docs; set up the desk-top Blender scene | Read the docs; start R0; make the sound sourcing list |
| **Mon Nov 30** | F0, W1, start W2 | R0 (push it early: it holds the seams), R1 |
| **Tue Dec 1** | F1, W2, W3 | R1 done, R2; samples chat starts S1 |
| **Wed Dec 2** | F2, W4 | R3, SND1; S1 merged |
| **Thu Dec 3** | F3, W5 | R4, R5, R6, SND2 |
| **Fri Dec 4** | F4 and W6 by 20:00; **merge cut-off 20:00 IST**; then record V1 | R7 wiring by 14:00, QA until 20:00 |
| **Sat Dec 5** | Video edit, Devpost text and media, README | Bug fixes only, Power bundle, release tag; submit together, well before the deadline (confirm the exact time on Devpost) |

After the Dec 4 cut-off: bug fixes only, and nothing that changes how a screen looks in the video.

---

## 7. Decisions (final; reopen only with both agreeing)

- **D1.** High contrast always; there is no lantern mode.
- **D2.** Layered pre-rendered art, not real-time 3D.
- **D3.** Samples: the human heart is Short (2 rooms × 3 locks, all six types); HTTPS is Standard (3 rooms); the printing press is Long (4 rooms; room 4 reuses room 1's art unless `crypt-hall` exists).
- **D4.** The question overlay always puts the parchment on the right; the overlay ignores `panelSide`.
- **D5.** No words baked into art. Tags and labels are blank; code writes on them. The final door's scratches are decoration and are also shown as real text.
- **D6.** Sound starts after the first click. It's on by default, with a visible Sound toggle on the title and in the Menu, and the choice is remembered. Sound never carries meaning on its own. CC0 or self-made only, credited in `ASSETS.md`.
- **D7.** Ghosts:
  - A wrong answer spawns a ghost that drifts in the room's `hauntLane` and follows you between rooms.
  - When its return question becomes due, it possesses that room's sealed station of the same lock type, or else settles at a `ghostAnchor`; either way it becomes the clickable thing.
  - Right turns it into a spirit candle; a second miss leaves it "review due".
- **D8.** The Autopsy is a scroll on the top-down desk. "Roll it up" saves it into Your crypts and leaves you at the desk; Escape and Menu → Return to desk do the same.
- **D9.** Steering rules: "Dread, not shock" and "Horror through consequence and story".
- **D10. Desktop only** (decided Nov 30).
  - There are no phone or tablet layouts, art or tests.
  - Touch-only devices (`(hover: none) and (pointer: coarse)`) get one full-screen notice instead of the app: the title art behind a parchment card reading "The crypt needs a bigger desk", one line saying it's made for a desktop or laptop, the site link, and a "Copy link" plaque.
  - Desktop windows from 1024×640 upward are supported and designed for 1280×720 to 1920×1080; below 1024 wide, the stage keeps its layout and the page scrolls.
  - 200% browser zoom must still work (text grows; panels scroll).
  - Order: F0 and R0 remove the phone code first, then W6 deletes the mobile art, so nothing ever points at a deleted file.
