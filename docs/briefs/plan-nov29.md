# Finishing plan, Nov 29 → Dec 5 (two people)

This is the single plan for finishing Escape the Crypt. It splits the remaining work between two people so they never edit the same files and never contradict each other. Every new chat reads this first, then its own handoff.

| Doc | What it decides |
|---|---|
| `docs/briefs/master-change-list.md` | **What** we're building (the feature list, with chunk IDs) |
| `docs/briefs/plan-nov29.md` (this) | **Who** builds what, **when**, and the rules that keep two people from colliding |
| `docs/briefs/asset-contract.md` (v2.0) | **The interface** between code and art/sound: every file name, size, format and `scene.json` field |
| `docs/briefs/handoff-code-nov29.md` | How the code chats work (Person A) |
| `docs/briefs/handoff-art-nov29.md` | How the art chats work (Person B) |
| `docs/briefs/handoff-sound-nov29.md` | How the sound chats work (Person B) |
| `.kiro/steering/*.md` | Product rules (design system, tone, accessibility); rewritten Nov 29 to match this plan |

**If two docs disagree:** the asset contract wins on names, sizes and fields; the master change list wins on behaviour; this plan wins on ownership and dates. Older docs (`handoff-art-chat.md`, the project's `handoff-*-nov28.md`, the mockup and front-of-house briefs) are background only. Where they disagree with these, these win.

---

## 1. The two people

| | **Person A: Code** | **Person B: World (art, motion, sound)** |
|---|---|---|
| Runs | A main code chat (C chunks) plus a parallel samples chat (S1); Claude writes patches, A applies, commits and pushes | Art chats (Blender MCP) and sound chats |
| Owns | All app behaviour, UI and the sample crypts | Every image, clip and sound file, every `scene.json` |
| Finishes with | QA, e2e, a11y, README and docs, release tag | The demo video and Devpost media |

---

## 2. Ownership map (who may edit which paths)

Nobody edits a path the other person owns. If you need a change there, message the owner (section 5).

| Path | Owner |
|---|---|
| `apps/web/src/**`, `apps/worker/**`, `packages/**`, `scripts/**`, `powers/**` | A |
| `apps/web/e2e/**`, `.github/**`, `package.json`, `pnpm-lock.yaml`, configs | A |
| `.kiro/**` (steering, specs, hooks), `README.md`, `docs/kiro.md`, `docs/deploy.md` | A |
| `docs/build-log.md` | A (code entries only) |
| `apps/web/public/art/**` (all images, clips, every `scene.json`) | B |
| `apps/web/public/audio/**` (all sounds, `audio/manifest.json`) | B |
| `samples/**`, `packages/core/src/sample-crypt/**`, `apps/web/e2e/sample-nav.ts`, `apps/web/e2e/crypt-helpers.ts` | A's **samples chat** only (the main code chat stays out of these until S1 is merged) |
| `ASSETS.md` | B |
| `docs/art-log.md` | B (art and sound entries; replaces art entries in build-log, so the two logs never conflict) |
| `docs/briefs/asset-contract.md` | B edits; A requests changes (section 5) |
| `docs/briefs/plan-nov29.md`, `master-change-list.md` | Changed only when both agree; the person making the edit commits it |
| `eval/**` | The author (holdout notes) |

---

## 3. The rule that removes waiting: code never waits for art

Every new asset in contract v2.0 is **optional to the code**:
- Code checks whether the file, or the `scene.json` field, exists. If it doesn't, code shows a finished-looking fallback (a costume piece, a darkened existing layer, a code-drawn ghost, silence for sound). Each fallback is listed beside its asset in the contract.
- So A can build every chunk on day one, and B's files make it better the moment they land, with **no code change and no coordination**.
- New sets that replace whole screens (the top-down desk, the final-door stage) live in **new folders** (`art/desk-top/`, `art/final-door/`). Code switches to them only when that folder's `scene.json` exists. The old screens keep working until then: no half-swapped states.
- B never needs code to see their work: the art handoff includes a check script for names and sizes, plus the live preview once pushed.

---

## 4. The chunks

### Person A: code (in this order; each chunk is one or more patches and leaves the site fully playable)

| ID | Chunk | Needs from B | Target |
|---|---|---|---|
| **C0** | Foundations: steering already rewritten (this patch); remove the last lantern references and `panelSide` use; contract v2.0 types, loaders and fallbacks; desk-top and final-door loaders; the `SoundProvider` with the cue API (silent until files exist) | – | Nov 30 |
| **C1** | Shell: one full-screen stage for rooms, final door and escape; HUD; persistent Menu (Return to desk, save status, Sound); Return vs Replay; fix the 48rem final door, the blank close-up and the save warning after replay | – | Nov 30 |
| **C2** | Question panel: one panel at 50/50, actions under the answers, one Close, full-row options; skip shows a broken seal (no candle); challenged state; evidence view | – | Dec 1 |
| **C3** | Landing: the 3 s lightning event, the window figure on about 1 in 3 events, stained-parchment lore, Skip intro, safe-flash rules | (optional) sharper figure, stain decals | Dec 1 |
| **C4** | Top-down desk: props as the only buttons, idle bob, lift with the shadow left on the desk, tags with code-written labels, in-scene opens (book form on the pages, chest scrolls, stack fan, letter import), the title → desk-top clip | `art/desk-top/**` (fallback: the current desk, unchanged) | Dec 2 |
| **C5** | Rooms: chapter cards, 3 live locks, sealed stations, chains fall and the next chamber shows, "Go to the next room" | (optional) sealed layers, door chains, door-open next-chamber views | Dec 2 |
| **C6** | Ghosts: rise and sweep, haunt-lane drift, follow between rooms, escalation, name tags, HUD count and Menu list, possession of the return lock, spirit candle, reduced motion and screen reader | (optional) ghost sprites, spirit candle, `hauntLane` | Dec 3 |
| **C7** | Final door: its own sealed stage, the THE FINAL RECALL card, seals using the same panel, ghosts as seals, scratches, escape clip, daylight | (optional) `art/final-door/**` | Dec 3 |
| **C8** | Autopsy scroll on the desk: unroll, learning outcomes first, honest counts, Roll it up into Your crypts, Replay, reopen read-only from the stack | (optional) parchment set, dawn desk | Dec 3 |
| **C9** | Sound wiring: map game events to cue IDs, ambience crossfades per scene, the Sound toggle (on after the first click, remembered), never carrying meaning alone | `public/audio/**` (fallback: silence) | Dec 4 |
| **S1** | *(samples chat, in parallel)* The human heart rebuilt as 2 rooms × 3 locks covering all six types; HTTPS with 3 rooms; the printing press with 4 rooms; every question passes the checks; bump the `SAMPLE_MANIFEST_IDS` (v3) so old saves still load the old layout; update the sample e2e helpers | – | Dec 2 |
| **C10** | QA and release: e2e updates, axe, keyboard and screen-reader pass, phone pass, performance budget, README and `docs/kiro.md`, build log, Power bundle, release tag | everything merged | Dec 4–5 |

### Person B: world (art in Blender, motion, sound, sample content)

| ID | Chunk | Unblocks | Target |
|---|---|---|---|
| **W1** | Top-down desk, desktop: empty plate, five props each with a separate shadow layer, blank tags on strings, `desk-top/scene.json` v3 | C4 | Nov 30 |
| **W2** | Ghosts and spirit candle (sprites); parchment set (sheet tile, scroll ends, rolled scroll, stain decals) | C6, C8, C3 | Nov 30 |
| **W3** | Desk-top open states (open book, open chest with 3 scrolls, open letter), the mobile desk-top set, dawn desk, the title → desk-top clip | C4, C8 | Dec 1 |
| **W4** | Rooms: sealed layers for every lock in every room, door chains plus chainless door-closed, door-open showing the next chamber, `hauntLane` in each `scene.json`; finish crisp v1.6 for library-of-bones and sunken-chapel | C5, C6 | Dec 2 |
| **W5** | Final-door stage: sealed door wall with scratches, seal intact and broken sprites, seal positions in `final-door/scene.json`, desktop and mobile | C7 | Dec 2 |
| **SND1** | Ambience loops: title, desk, stairs, crypt, final door | C9 | Dec 2 |
| **SND2** | One-shots: thunder, figure swell, prop lift, book, chest, scroll, seal press, lock open, candle catch, wrong, ghost sweep, ghost return, spirit candle, skip, challenge, chains, door, seal break, chapter, clip sounds, daylight | C9 | Dec 3 |
| **W6** | Mobile gaps (rooms that still lack a mobile set), fix-list from A's review, optional lock reactions | – | Dec 3–4 |
| **V1** | Demo video recorded on the live build after the Dec 4 merge cut-off; Devpost images | submission | Dec 4–5 |

Nothing moves between people without agreeing in a message first.

---

## 5. How the two people stay in sync

1. **Two check-ins a day**, at 13:00 and 21:00 IST, in your shared chat (not in the repo, so there are no git conflicts). Four lines each:
   **Pushed:** commits and what's now on the live site. **Next:** chunk IDs. **Blocked:** anything waiting on the other person. **Asks:** contract changes or fixes needed from the other person.
2. **Contract changes:**
   - A asks B for the change, with the exact name or field.
   - B edits `asset-contract.md`, bumps the version (2.1, 2.2…), adds a one-line changelog entry, and pushes.
   - Every addition stays optional, so code that doesn't know about it yet still works. Nothing is ever renamed without both agreeing.
3. **Git:**
   - Both work on `main`.
   - Before every push: `git pull --rebase`.
   - Commit with **exact paths** inside your own folders only (never `git add -A` or `git add .`). Check `git diff --cached --stat` before committing.
   - Each person writes only to their own log (`docs/build-log.md` for A, `docs/art-log.md` for B), so the old build-log conflicts can't happen.
   - Push one thing at a time and wait for CI to go green. If CI is red, the person whose push turned it red fixes it before anyone pushes again.
4. **Review on the live site.** After each green push, the pusher opens https://escape-the-crypt.pages.dev and checks their change on desktop (1280×800) and a phone size. A posts any art that looks wrong in the code (misaligned hotspot, edge halo) as an Ask to B, and B posts any code that renders art wrong as an Ask to A.
5. **Decisions in chat aren't decisions** until they're added to the master change list. Whoever proposes a change edits that list in the same commit as the change, so the docs never drift.

---

## 6. Calendar

| Day | Person A (code) | Person B (world) |
|---|---|---|
| **Sun Nov 29 (evening)** | Read the docs; start C0 | Read the docs; set up the desk-top Blender scene; make the sound sourcing list |
| **Mon Nov 30** | C0, C1 | W1, W2 |
| **Tue Dec 1** | C2, C3; samples chat: S1 | W3, start W4 |
| **Wed Dec 2** | C4, C5; S1 merged | W4, W5, SND1 |
| **Thu Dec 3** | C6, C7, C8 | SND2, W6 |
| **Fri Dec 4** | C9 by 14:00; **merge cut-off 20:00 IST**; C10 QA | Last fixes by 20:00; record the video after 20:00 |
| **Sat Dec 5** | Final fixes (bugs only); docs; release tag | Video edit and upload; Devpost media; submit together, well before the deadline (confirm the exact time on Devpost) |

**After the Dec 4 cut-off, only bug fixes go in.** No new features, and nothing that changes how a screen looks in the video.

---

## 7. Decisions (final; don't reopen them without both agreeing)

- **D1.** High contrast always; there is no lantern mode.
- **D2.** Layered pre-rendered art, not real-time 3D.
- **D3.** Samples: the human heart is Short (2 rooms × 3 locks, all six types); HTTPS is Standard (3 rooms); the printing press is Long (4 rooms; room 4 reuses room 1's art unless `crypt-hall` exists).
- **D4.** The question overlay always puts the parchment on the right. `panelSide` is ignored by the overlay.
- **D5.** No words baked into art. Tags and labels are blank in the art; code writes the text. The final door's scratches are decoration and are also shown as real text on the chapter card.
- **D6.** Sound plays after the first click (the "Enter the crypt" press satisfies browser autoplay rules). It's on by default, has a visible Sound toggle on the title and in the Menu, and the choice is remembered. Sound never carries meaning on its own. Sources are CC0 or self-made, each logged in `ASSETS.md`.
- **D7.** Ghosts: a wrong answer spawns a ghost that drifts in the room's `hauntLane` and follows you between rooms. When its return question becomes due, it possesses that room's sealed station of the same lock type if there is one, otherwise it settles at a `ghostAnchor`; either way it becomes the clickable thing. Answering right turns it into a spirit candle; a second miss leaves it "review due".
- **D8.** The Autopsy is a scroll on the top-down desk. "Roll it up" saves it into Your crypts and leaves you at the desk. Escape and Menu → Return to desk do the same.
- **D9.** The steering rules are "Dread, not shock" and "Horror through consequence and story" (rewritten Nov 29).
