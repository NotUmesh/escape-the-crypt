# Handoff: art chats (Person A, Blender), from Nov 29

You're making the rendered art and motion for **Escape the Crypt** (Kiroween 2026, Costume Contest) with Person A, through the Blender MCP. You build chunks **W1–W6** in `docs/briefs/plan-nov29.md`. Person A also runs a front-of-house code chat (`handoff-code-nov29.md`, chunks F0–F4) that consumes most of this art; Person B does sound and the crypt code.

**Read first:** `plan-nov29.md` (ownership, calendar, decisions D1–D9), `master-change-list.md` (what the game does with each asset), `asset-contract.md` (**the spec you deliver to**: sections 1–6 for the existing rules, 7–13 for the new sets), then this doc.

---

## 1. What the author wants

**Consistent, clean, playable and readable. No realism needed.** Slightly low-texture or a bit makeshift is fine. Inconsistency, blur on anything the player must find or read, or anything that can't drop straight into the app is not.

1. **One look everywhere.** Reuse the existing Blender scenes, materials, lighting rig and camera conventions (`design-refs/3d/*.blend`). Simpler and matching beats detailed and different.
2. **Dark, with one warm light.** Cold blue-black and teal ambient; warm gold only from candles; ghosts pale cyan. Interactive objects get a dim, even cool key light so their silhouette is always clear.
3. **Sharp where it matters.** No depth of field or fog on interactive objects; clean alpha edges; contact shadows inside lock layers (v1.6). On the top-down desk, shadows go in their **own** layer (contract section 8).
4. **Strong silhouettes**, readable at a glance on a laptop screen.

**Desktop only (plan D10, Nov 30): make no mobile art.** Every mention of mobile below is cancelled. In W6, after the code stops reading mobile files, delete all existing mobile art.
5. **No words in the art.** Tags, labels and pages are blank; code writes on them. The only exception is the final door's decorative scratches.
6. **Dread, not shock:** old dried stains are fine (brown, not red); no fresh gore.
7. **Drop-in ready:** exact names, sizes, formats and budgets from the contract.

---

## 2. Your paths (and only these)

This art chat writes only to `apps/web/public/art/**`, the **Art** section of `ASSETS.md`, `docs/log-a.md` and `docs/briefs/asset-contract.md`. **Never edit code**, even code Person A owns: Person A's separate code chat does that (chunks F0–F4 in `handoff-code-nov29.md`). If art shows up wrong in the code, note it for that code chat (Person A's area) or as an Ask for Person B (the crypt screens), with a screenshot and the file name.

**You never wait for code.** Every new asset is optional, and the code already has a fallback. Your file just makes it better when it lands. Whole-screen sets (`desk-top/`, `final-door/`) switch on in the code only when their `scene.json` and every file it names exist, so **commit a set's `scene.json` last, together with its files**, never on its own.

---

## 3. What already exists (don't redo it)

- **Rooms** `burial-chamber` (desktop and mobile), `library-of-bones` (desktop) and `sunken-chapel` (desktop), all with lock, light, hover, solved and door layers and `scene.json` (with `ghostAnchors`).
- **Lock close-ups** for all six types (`locks/<type>/closed|open` + `@2x`), object in the left 60%.
- **The front-view desk** (`art/desk/`, v2, with props, hover, window lightning and window ghost, desktop and mobile).
- **Clips:** `title`, `to-desk`, `stairs-loop`, `descent-desk`, `descent`, `final-door`, `escape`, with posters and mobile versions where made.

Check `git log -- apps/web/public/art` before starting, so you don't redo something just pushed.

---

## 4. Your chunks, in order

**W1. Top-down desk, desktop** (most important; it unblocks Person A's F2). Contract section 8.
- Set up a new camera looking straight down over the existing desk scene. Keep the same props, materials and lighting mood.
- Lay out the five props with breathing room, and keep the central ~60% × 75% clear enough for the Autopsy scroll (props may sit under its edges).
- Put the stairwell opening at the right edge of the frame.
- Render:
  - `background` (no props, candle unlit) + `@2x`;
  - each `prop-<id>` (prop only, with its blank tag on a string, no shadow);
  - each `prop-<id>-shadow` (shadow only: use a shadow catcher with the prop hidden from camera but casting).
- Measure hotspots and tag centres and write `desk-top/scene.json` v3. Commit everything together.

**W2. Ghosts, spirit candle and the parchment set.** Contract sections 9 and 10.
- 3 ghost variants: hooded, wispy, translucent pale cyan, two dark hollows, distinct poses; transparency baked in; + `@2x`.
- A spirit candle (short pale wax body, unlit).
- Parchment: `sheet-tile` (seamless, evenly lit), `scroll-top` and `scroll-bottom` ends, `scroll-rolled` (tied with cord and a wax blob), `stain-1..3` (old brown stains, a smudged fingerprint).
- Simple procedural Blender materials are fine here, rendered flat and orthographic.

**W3. Desk-top open states, dawn and the clip.**
- `book-open`, `chest-open` (empty interior), `scroll-sample` (a sprite), `letter-open`, all blank, from the same top-down camera. Then fill in `bookPages`, `sampleScrolls` and `letterPage` in `scene.json`.
- `background-dawn` (the same frame lit by cool grey-gold dawn from one side).
- `motion/to-desk-top.*` (1.5–2.5 s: the title frame tipping over and pushing down to exactly the desk-top background frame) + poster.

**W4. Room additions.** Contract section 11, for all three rooms, desktop first.
- `lock-<lock>-sealed` for all six locks: darkened, desaturated, wrapped in chains with a padlock, same frame position as `lock-<lock>`.
- `door-chains` (chains and padlock only) **plus** `door-closed` re-rendered without chains. Ship the two together.
- `door-open` re-rendered to show the next chamber faintly lit beyond the door.
- `hauntLane` polygon in each `scene.json`: empty air, clear of every hotspot and of the panel area (right 45% below y = 0.15).
- Finish crisp v1.6 for `library-of-bones` and `sunken-chapel` if they aren't done.

**W5. Final-door stage.** Contract section 12.
- A great sealed door filling the frame, with old scratch marks near the frame (decoration).
- `seal-intact` and `seal-broken` sprites (dark-red wax with the sigil: a candle inside a keyhole).
- 8 seal positions in reading order, plus a `hauntLane`, in `final-door/scene.json`.
- Desktop only.

**W6. Gaps and fixes.**
- Once Person A's F0 and Person B's R0 are merged (check `git log`), delete every mobile file: `art/**/mobile/`, `art/motion/*-mobile*`, and the `mobile` blocks in each `scene.json`. Commit the deletion on its own, then check CI and the live site.
- Anything flagged by Person B's review of the crypt screens or by Person A's code chat.
- Optional lock reactions (only if everything above is done): extra close-up states, such as the planchette at each option position.

---

## 5. Delivery checklist (run it before every commit)

- Names and sizes exactly as in the contract (run `python3` or `node` to print each file's dimensions).
- Alpha checked over pure black **and** pure white: no halo, no fringe.
- Budgets met (section 2 of the contract).
- No text in any image (other than the final-door scratches).
- `scene.json` parses (`node -e "JSON.parse(require('fs').readFileSync('<path>','utf8'))"`), and every file it names exists.
- Hotspots checked by eye: draw the polygons over the render and look at them.
- `ASSETS.md` updated: one line per new file, saying how it was made.
- `docs/log-a.md`: one short entry per chunk.

**Commit** (PowerShell, in the repo folder):
```
git pull --rebase
git add -- apps/web/public/art/<exact folders or files> ASSETS.md docs/log-a.md
git diff --cached --stat
git commit -m "Art: <chunk> <what>"
git push
```
Never `git add -A`, never `.blend` files. Wait for CI to go green, then check the live site: the new art should appear with no code change. If it doesn't, post an Ask for Person A.

---

## 6. Working with Person A

- At the 13:00 and 21:00 IST check-ins, give Person A four lines to post: **Pushed / Next / Blocked / Asks.**
- Need a new asset or field in the contract? Propose it. If Person A agrees, edit `asset-contract.md` (bump to 2.1, 2.2…, with one changelog line), keep it optional, and tell Person A in the next check-in. Never rename an existing file or field.
- After the 20:00 IST Dec 4 cut-off: fixes only.
