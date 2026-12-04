# Finishing plan, Nov 29 → Dec 5 (two people)

The single plan for finishing Escape the Crypt. **Updated Nov 30, 15:45: all code is now Person A's (D11).** Person B does sound, playtesting and the video. Every new chat reads this first, then its own handoff.

| Doc | What it decides |
|---|---|
| `docs/briefs/master-change-list.md` | **What** we're building (features, tagged with chunk IDs) |
| `docs/briefs/plan-nov29.md` (this) | **Who** builds what, **when**, and the rules that keep the two people from colliding |
| `docs/briefs/asset-contract.md` (v2.2) | The art interface: every image and clip name, size and `scene.json` field (owner A) |
| `docs/briefs/sound-contract.md` (v1.0) | The sound interface: cue IDs, formats, loudness (owner B) |
| `docs/briefs/handoff-code-nov29.md` | The code chat: every chunk's details |
| `docs/briefs/handoff-art-nov29.md` | The art chats (Person A) |
| `docs/briefs/handoff-sound-nov29.md` | The sound chats (Person B) |
| `.kiro/steering/*.md` | Product rules |

**If two docs disagree:** the contracts win on names, sizes and fields; the master change list wins on behaviour; this plan wins on ownership and dates. Older docs are background only.

---

## 1. The two people

| | **Person A: all code + art** | **Person B: sound + playtesting + video** |
|---|---|---|
| Builds | Every code chunk (F0–F4, R0–R7, S1) and every image and clip (W1–W6) | Every sound (SND1, SND2); a daily playtest with a bug list (P1); the usability testers; the demo video and Devpost media (V1) |
| Runs | One main code chat, one samples chat (in parallel, S1 only), art chats (Blender MCP) | Sound chats; plays the live site |
| Also | README, `docs/kiro.md`, Devpost text, CI, the Power bundle, the release tag | Recruiting and running 5–8 testers; collecting their notes |

---

## 2. Ownership map

- **Person A:** everything in the repo except the items listed for B. All code, tests, CI, configs, `.kiro/`, `apps/web/public/art/**`, `asset-contract.md`, the **Art** section of `ASSETS.md`, `docs/build-log.md` (code) and `docs/log-a.md` (art).
  - **Inside A's work:** the samples chat alone touches `samples/**`, `packages/core/src/sample-crypt/**`, `apps/web/src/state/sample-crypt-source.ts`, `apps/web/e2e/sample-nav.ts` and `apps/web/e2e/crypt-helpers.ts` until S1 is merged. The main code chat stays out of them until then.
- **Person B:** `apps/web/public/audio/**`, `docs/briefs/sound-contract.md`, the **Sound** section of `ASSETS.md`, `docs/log-b.md`.
- **Shared, changed only when both agree:** `plan-nov29.md`, `master-change-list.md`. `eval/**` belongs to the author.

## 3. The code seams (internal structure)

All code is now one chat's work, but keep these seams. They keep the front-of-house screens and the crypt screens independent, so each patch stays small and the site stays playable. Build them in the first patch (R0 + F0).

1. **The Autopsy hand-off** (R0).
   - `CryptFlow` gets an optional prop `renderAutopsy?: (ctx: AutopsyContext) => ReactNode`, where `AutopsyContext = { state, assets, dispatch, announce, sampleTitle, onRollUp: () => void, onReplay: () => void }`.
   - `onRollUp` saves the run and returns to the desk. `onReplay` saves, then restarts the crypt.
   - When the prop isn't passed, the old `AutopsyView` shows, so nothing breaks before A's scroll exists. F3 passes it from `front-of-house.tsx`.
   - Autopsy **data** (counts, outcomes, the challenge-count fix) is engine work (R6); the scroll (F3) renders whatever the selectors return.
2. **The sound API** (R0).
   - `apps/web/src/features/sound/` exports `SoundProvider` and `useSound()`, which returns `{ play(cue), setAmbience(cue | null), enabled, setEnabled }`, plus the `SoundCue` union type matching `sound-contract.md`.
   - Before any sound file exists, every call is silent.
   - `SoundProvider` is mounted once in `app.tsx`; the title, desk, scroll and crypt all call `play` and `setAmbience`.
3. **The art-set check** (F0).
   - `apps/web/src/features/art-sets/` exports `useArtSet(name)` and `assetExists(url)`, cached per session. A set counts as present only when its `scene.json` and every file it names exist.
   - The crypt uses it for `final-door/`, ghosts, sealed layers and the other room additions.
4. **Return to desk.** The Menu uses the existing return-to-start path (`renderStart`), so the desk appears; that routing doesn't change.
5. **Copy.** New front-of-house strings go in `copy-landing.ts` and `copy-autopsy-scroll.ts`; crypt strings go in the existing room-play copy files. The banned-words test stays green.

---

## 4. The chunks

### Person A: code (one main chat, in this order; each patch keeps the site playable)

| Order | ID | Chunk | Target |
|---|---|---|---|
| 1 | **R0 + F0** | Foundations in one patch: the `renderAutopsy` seam; `sound/` (provider, cue type, unlock on first click, toggle remembered, silent without files) mounted in `app.tsx`; the `art-sets` helper; create `copy-landing.ts` and `copy-autopsy-scroll.ts`; remove the last lantern references and the overlay's use of `panelSide`; **desktop only (D10)**: the touch-device notice, drop the `pixel` e2e project and phone-only branches, remove every phone layout path (desk, clips, crypt scenes, stacked panel) | Nov 30 |
| 2 | **R1** | Shell: one full-screen stage (rooms, final door, escape); HUD; Menu (Return to desk, save status, Sound); Return vs Replay; fix the 48rem final door, the blank close-up and the save warning after replay | Nov 30–Dec 1 |
| 3 | **R2** | Question panel: 50/50, actions under the answers, one Close, full-row options; skip = broken seal (no candle); challenged state; evidence | Dec 1 |
| 4 | **F1** | Landing: 3 s lightning event, the figure on about 1 in 3 events, stained-parchment lore, Skip intro, Sound toggle, safe-flash rules, thunder cues | Dec 1 |
| 5 | **F2** | Top-down desk: four props as the only buttons, bob and lift with the shadow staying, code labels on the tags, in-scene opens (book form on its pages, chest scrolls, stack fan, letter import), the Enter-the-crypt arrow and `desk-top-tilt`, desk cues | Dec 2 |
| 6 | **R3** | Rooms: chapter cards, 3 live locks, sealed stations, chains fall, the next chamber shows, "Go to the next room" | Dec 2 |
| 7 | **R4** | Ghosts: rise and sweep, haunt-lane drift, follow you, escalation, tags, HUD count and Menu list, possession of the return lock, spirit candle, reduced motion and screen reader | Dec 3 |
| 8 | **R5** | Final door: sealed stage, THE FINAL RECALL, seals in the same panel, ghosts as seals, scratches as text, escape clip, YOU ESCAPED card, then hand over to `renderAutopsy` | Dec 3 |
| 9 | **R6 + F3** | Autopsy data (outcome order, room and door counts kept separate, the challenge count fixed, source passages) and the scroll on the desk (unroll, Roll it up into the stack, Replay, reopen read-only from the stack, scroll cues) | Dec 3–4 |
| 10 | **R7 + F4** | Sound wiring everywhere (ambience per scene, event cues, throttling); QA: all e2e, axe, keyboard, screen reader, small-window and 200% zoom, ghost performance | Dec 4 |
| — | **S1** | *(samples chat, in parallel from Dec 1)* The human heart as 2 rooms × 3 locks covering all six types; HTTPS 3 rooms; the printing press 4 rooms; all questions pass the checks; manifest IDs bumped to v3; sample e2e helpers updated | Dec 1–2 |

**If code falls behind,** cut in this order, last-listed first, and keep the fallback in each case:
1. Lock reactions (already "if time").
2. Mist above 5 ghosts and the frost vignette (keep the candle flicker).
3. Possessing the sealed station (ghosts settle at a `ghostAnchor` instead).
4. The chest and letter open-state art (use the parchment sheet on the desk).
5. The dawn desk (use a warm overlay).
6. The chapter cards after room 1 (keep the first one, "SOMETHING FOLLOWED YOU", THE FINAL RECALL and YOU ESCAPED).

### Person A: art (in parallel with the code)

| ID | Chunk | Target |
|---|---|---|
| **W1** | Top-down desk (done in v2.1: four props, `enterCrypt`, `desk-top-tilt`) | done |
| **W2** | Ghosts ×3, spirit candle, parchment set (sheet, scroll ends, rolled scroll, stains) | Dec 1 |
| **W3** | Open book, open chest with scrolls, open letter, dawn desk | Dec 1–2 |
| **W4** | Sealed lock layers, door chains plus chainless doors, door-open showing the next chamber, `hauntLane` in each room's `scene.json` | Dec 2 |
| **W5** | Final-door stage (sealed door with scratches, intact and broken seals, `final-door/scene.json`) | Dec 3 |
| **W6** | Fixes from playtests; after R0 + F0 are merged, delete every mobile art file and every `mobile` block in `scene.json` | Dec 4 |

### Person B: sound, playtesting, video

| ID | Chunk | Target |
|---|---|---|
| **SND1** | Ambience loops (title, desk, stairs, crypt, final door, dawn) | Dec 2 |
| **SND2** | All one-shots | Dec 3 |
| **P1** | Every evening from Dec 1: play the live site start to finish on a desktop (one sample, plus one crypt from your own notes); post a bug list at the 21:00 check-in (what you did, what happened, what you expected, a screenshot). From Dec 3: run 5–8 testers and collect their notes. | Dec 1–4 |
| **V1** | Demo video recorded on the live build after the Dec 4 cut-off (script with A); Devpost images and GIFs | Dec 4–5 |

## 5. How the two people stay in sync

1. **Two check-ins a day,** 13:00 and 21:00 IST, in your shared chat. Four lines each:
   - **Pushed:** what's live now;
   - **Next:** chunk IDs;
   - **Blocked:** waiting on the other person;
   - **Asks:** what you need from the other person.

   B's 21:00 check-in also carries the playtest bug list.
2. **Contracts:** A owns the art contract and B owns the sound contract. A change is asked for in the check-in, then the owner edits the contract, bumps its version and pushes. Additions stay optional; nothing gets renamed without agreeing.
3. **Git:**
   - Both on `main`. Before every push: `git pull --rebase`.
   - Exact paths only (never `git add -A` or `.`).
   - B commits only `apps/web/public/audio/**`, `sound-contract.md`, `ASSETS.md` (Sound section) and `docs/log-b.md`.
   - Push one thing at a time and wait for CI to go green.
4. **A decision made in chat isn't a decision** until it's in the master change list.

---

## 6. Calendar

| Day | Person A (code + art) | Person B (sound + playtests + video) |
|---|---|---|
| **Mon Nov 30** | Code: R0 + F0, start R1. Art: W2 | Sound sourcing list; start SND1 (`amb-crypt` first) |
| **Tue Dec 1** | Code: R1, R2, F1; samples chat starts S1. Art: W2, W3 | SND1; first playtest (P1) |
| **Wed Dec 2** | Code: F2, R3; S1 merged. Art: W3, W4 | SND1 done; start SND2; P1 |
| **Thu Dec 3** | Code: R4, R5. Art: W5 | SND2; P1; testers |
| **Fri Dec 4** | Code: R6 + F3 by 12:00, R7 + F4 by 20:00; **merge cut-off 20:00 IST**. Art: W6 | Level fixes by 20:00; testers; record V1 after 20:00 |
| **Sat Dec 5** | Bug fixes only; README, Devpost text, Power bundle, release tag | Video edit and upload; Devpost media; submit together, well before the deadline (confirm the exact time on Devpost) |

After the cut-off: bug fixes only, and nothing that changes how a screen looks in the video.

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
  - Order: R0 + F0 remove the phone code first, then W6 deletes the mobile art, so nothing ever points at a deleted file.
- **D11. One code owner** (decided Nov 30, 15:45). All code is Person A's; Person B does sound, playtesting and the video.
- **D12 and later (Dec 2):** Kiro builds all remaining code, a reviewer outside Kiro checks it, and the work runs screen by screen. The remaining work and decisions D12–D21 are in `docs/briefs/final-steps-dec2.md`, which supersedes the remaining chunk order and calendar here.
