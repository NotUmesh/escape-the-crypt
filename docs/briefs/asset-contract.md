# Art and sound asset contract (v2.0, Nov 29)

**v2.0 (Nov 29):** adds sections 7–14: the top-down desk (`art/desk-top/`), the parchment set, ghosts and the spirit candle, room additions (sealed layers, door chains, `hauntLane`), the final-door stage (`art/final-door/`), new clips, and sound (`public/audio/`). **Every v2.0 asset is optional to the code:** each one lists the fallback code shows until it exists. Sections 1–6 still apply unchanged except where section 7 says otherwise. Person B owns this file; Person A asks for changes (see `plan-nov29.md` section 5). Every later change bumps the version and adds a line here.

> Copied into the repo on Nov 28 from the project's design docs, so the code chat and the art chat read the same contract. Additions for the desk-as-menu props, `desk/scene.json`, `title`, `to-desk` and `stairs-loop` are in the code handoff (section 6) and `docs/briefs/handoff-art-chat.md` (section 4).

**v1.6:** lock and door layers are rendered crisp again (no fog, no soft edges; alpha from the object's own coverage), with a small per-lock teal haze matched to the full render so they still sit in the room. **Each lock's contact shadow is now inside its own lock layer** (Cycles shadow catcher), and `background.webp` is rendered with every lock fully hidden, so no shadow appears where a lock isn't drawn. File names and code behaviour are unchanged. Done for `burial-chamber` desktop; the other rooms follow.

**v1.5:** lock and door layers were cut out of full renders of the room (fog, room light and soft edges included). Superseded by v1.6: this made the layers soft.

**v1.4:** light passes light only the room around the locks; each solved lock layer includes its own candle's light.

**v1.3:** light passes no longer contain a flame; the phone fallback rule (section 3); positions come from `scene.json` as always.

**v1.2 additions:** `-solved` and `-solved-hover` lock layers; `light-door`; the full mobile set and the `mobile` block in `scene.json`; the desk scene and books; motion poster stills.

Clip names: the desk part of the descent is `descent-desk` and the crypt part is `descent`.

This is the agreement between the art track (Blender scenes and renders by the author) and the app code. Code builds against placeholder files with exactly these names and sizes; the real renders replace them with **no code changes**.

Source scenes live outside the repo in `design-refs/3d/*.blend`. Only exported files go in the repo, under `apps/web/public/art/`. Every shipped file is listed in `ASSETS.md`.

---

## 1. What is art and what is code

| Art (rendered, in `public/art/`) | Code |
|---|---|
| Room backgrounds, without lock objects | All UI: panels, buttons, text, evidence panel, focus rings |
| Each lock object as its own transparent layer, with its contact shadow | Candle **flames** and their flicker, glow and halo |
| A warm "lit" light pass per lock (additive layer) | Crossfading a lock's light pass in when it is solved |
| Foreground depth layer | Parallax movement (a few pixels, off with reduced motion) |
| Lock close-ups, closed and open | Ghosts (rise, hover, fade, laid to rest) |
| Exit door, closed and open | Darkness and any code effects |
| Desk scene, props, desk candle body | Smoke, the quill writing, labels on props |
| Camera-move video clips with poster stills | Playing, skipping and replacing clips; reduced-motion fallbacks |

Rules: no text, numbers that carry meaning, or UI baked into art. Nothing needed to answer a question exists only in an image.

---

## 2. Formats and budgets

| Kind | Format | Sizes | Budget |
|---|---|---|---|
| Stills and layers | WebP (quality 80, alpha where needed) | Desktop `@1x` 1920×1080 and `@2x` 2560×1440 · Mobile 1080×1920 | ≤ 350 KB per desktop `@1x` background; ≤ 150 KB per lock layer |
| Light passes | WebP, black background (composited with `mix-blend-mode: plus-lighter`, fallback `screen`) | Same as the background they belong to | ≤ 80 KB each |
| Video clips | WebM (VP9) + MP4 (H.264) fallback, 30 fps, no audio track | 1920×1080 desktop, 1080×1920 mobile | ≤ 3 MB per clip, ≤ 6 s (loops up to 10 s if still ≤ 3 MB) |
| Poster stills | WebP | Same as the clip | ≤ 250 KB |

**First screen on a phone loads ≤ 2.5 MB of art.** Rooms load when they are next; clips load metadata only until needed.

---

## 3. Folder layout and file names

All names are kebab-case. `<room>` is a room ID, `<lock>` a lock type ID.

```
apps/web/public/art/
  rooms/<room>/
    scene.json
    desktop/
      background.webp           # the room with NO lock objects, every progress candle unlit (no flame)
      background@2x.webp
      foreground.webp           # nearest depth layer, alpha
      lock-<lock>.webp          # one per lock type, alpha, includes its contact shadow
      light-<lock>.webp         # warm light pass for that lock's candle, black background
      lock-<lock>-hover.webp    # same lock under a brighter cool-white light; crossfaded in on hover/focus
      lock-<lock>-solved.webp   # the lock after solving
      lock-<lock>-solved-hover.webp
      door-closed.webp
      door-open.webp
      light-door.webp
    mobile/
      (same names, 1080×1920 portrait framing)
      # Use the mobile set ONLY when scene.json has a "mobile" block. Until then, phones show the
      # desktop layers with object-fit: cover, centred on the union of the lock hotspots.
  locks/<lock>/
    closed.webp                 # close-up shown in the lock overlay; candle unlit
    open.webp                   # same shot after solving; candle lit
  desk/
    desktop/ background.webp, background@2x.webp, foreground.webp, candle.webp
    mobile/  (same names)
    books/book-1.webp … book-4.webp
  motion/
    title.*, to-desk.*, descent-desk.*, descent.*, room-to-room.*, final-door.*, escape.*, stairs-loop.*
    (each may also have a -mobile variant)
```

**Room IDs:** `burial-chamber`, `library-of-bones`, `sunken-chapel`, `crypt-hall` (optional fourth room).

**Lock IDs:** `rune-cipher`, `seance-board`, `bone-ordering`, `bound-threads`, `cursed-object`, `combination-dial`.

---

## 4. `scene.json`

Positions are fractions of the frame (0 to 1, from the top-left). Desktop and mobile each have their own block.

```json
{
  "room": "burial-chamber",
  "version": 1,
  "desktop": {
    "layers": ["background", "lock-*", "light-*", "door", "foreground"],
    "parallax": { "background": 0.2, "locks": 0.5, "foreground": 1.0 },
    "locks": {
      "rune-cipher": {
        "hotspot": [[0.09,0.38],[0.23,0.38],[0.24,0.78],[0.08,0.78]],
        "candle": { "x": 0.20, "y": 0.59, "scale": 1.0 },
        "panelSide": "right"
      }
    },
    "ambientCandles": [ { "x": 0.25, "y": 0.27, "scale": 1.2 } ],
    "ghostAnchors": [ { "x": 0.08, "y": 0.35 } ],
    "door": { "hotspot": [[0.43,0.18],[0.55,0.18],[0.55,0.55],[0.43,0.55]] }
  },
  "mobile": { "...": "same shape" }
}
```

- `hotspot`: the clickable outline of each lock; the real control is an HTML button over it, at least 44×44 px.
- `candle`: where code draws that lock's flame (the wax candle body is in the lock layer; the flame is code).
- `ambientCandles`: always-lit decorative candles; code draws their flames.
- `panelSide`: which side a question panel opens on, so it never covers its lock.
- `depth`: each lock's distance from the camera; when hotspots overlap, the smaller depth is on top.
- `size`: the frame the coordinates were measured on. All layers are full-frame and stack at 0,0.
- **(v1.6) Contact shadows live in the lock layers.** Hiding a lock's layer hides its shadow too.

---

## 5. How candles work

1. An unsolved lock's candle is **unlit**: no flame and no light. Wall sconces in `ambientCandles` are the only always-lit flames.
2. `light-<lock>.webp` holds only the extra warm light that lock's candle adds when lit, lighting only the room around the locks; it contains no flame.
3. When a lock is solved, code draws a gold flame at its `candle` point and fades its light pass in over about 600 ms (instant with reduced motion).
4. Several solved locks add their light passes together, so the room warms up lock by lock.
5. On solve, code also crossfades `lock-<lock>` to `lock-<lock>-solved`; hover then uses `-solved-hover`. When the room is cleared, `door-closed` crossfades to `door-open` and `light-door` fades in.
6. *Available:* dim cool light. *Hovered or focused:* crossfade to the `-hover` layer (brighter cool-white, about 200 ms) plus an optional thin outline glow. *Solved:* warm light. Warm means solved only.
7. A lock answered wrong or skipped stays unlit. A ghost answered correctly later gets a small spirit candle at a `ghostAnchor`. A challenged lock never lights.

---

## 6. Rules from the runtime

Each room shows each lock type **at most once**. Unused types are not drawn. The final door holds 2–4 reserved questions plus outstanding ghosts and skips as **seals on the door**, not lock stations; code draws one seal per slot.

---

# v2.0 additions (Nov 29)

## 7. General rules for v2.0

- **Everything here is optional to the code.** The code checks for each file or field. Until it exists, the code shows the fallback listed beside it and still looks finished.
- **Whole-screen sets live in new folders** (`desk-top/`, `final-door/`). The code switches to a set only when its `scene.json` exists **and** every file that `scene.json` names exists. Ship a set's `scene.json` last, in the same commit as its files.
- **Formats and budgets** are as in section 2. Sprites (ghosts, seals, the candle, the rolled scroll) are WebP q80 with alpha at the sizes given, plus `@2x` where listed.
- **No words in art (decision D5).** Tags, labels and cards are blank; code writes on them. The only exception is the final door's decorative scratches; code shows that line as real text too.
- **Sound** files follow section 14.
- **Self-check before pushing:**
  - every file named in a `scene.json` exists;
  - sizes are exact;
  - alpha edges are clean with no halo (check over pure black and pure white);
  - budgets are met;
  - no text in the art;
  - `ASSETS.md` is updated.

## 8. Top-down desk: `art/desk-top/`

Camera looks straight down at the desk. Same palette as the room art: dark wood, cold teal ambient, one warm candle. The frame should leave a clear central area (about 60% × 75%) where the Autopsy scroll unrolls. The stairs are a dark stone stairwell opening into the floor at the right edge of the frame, beside the desk.

```
art/desk-top/
  scene.json
  desktop/                           1920×1080 (+ @2x 2560×1440 for background only)
    background.webp, background@2x.webp   # desk and floor, NO props, desk candle body unlit (flame is code)
    background-dawn.webp             # optional: same frame lit by grey-gold dawn from one side (Autopsy)
    prop-<id>.webp                   # full-frame, alpha, the prop ONLY (no shadow), with its blank tag on a string
    prop-<id>-shadow.webp            # full-frame, alpha, ONLY that prop's contact shadow on the desk (soft, dark, neutral)
    book-open.webp                   # full-frame: the notes book open flat, filling ~80% of the frame, pages blank
    chest-open.webp                  # full-frame: chest lid open, interior dark, NO scrolls
    scroll-sample.webp               # 600×200 sprite, alpha: one rolled, ribbon-tied sealed scroll (code places 3)
    letter-open.webp                 # full-frame: the letter unfolded flat, blank
  mobile/                            1080×1920 portrait, same names (portrait framing, props re-arranged to fit)
```

**Prop IDs** (same as v1 desk): `notes-book`, `sample-chest`, `crypt-stack`, `import-letter`, `crypt-stairs`. No `-hover` layers: the code does the lift by moving `prop-<id>` up and slightly larger while `prop-<id>-shadow` stays put, spreading and softening.

```json
{
  "version": 3,
  "view": "top-down",
  "desktop": {
    "size": [1920, 1080],
    "props": {
      "notes-book": {
        "hotspot": [[0.30,0.40],[0.52,0.40],[0.52,0.70],[0.30,0.70]],
        "tag": { "x": 0.33, "y": 0.72, "rotate": -6 },
        "depth": 2
      }
    },
    "candle": { "x": 0.70, "y": 0.30, "scale": 1.0 },
    "scrollArea": { "x": 0.20, "y": 0.08, "w": 0.60, "h": 0.84 },
    "stackDrop": { "x": 0.18, "y": 0.30 },
    "sampleScrolls": [ { "x": 0.42, "y": 0.45, "rotate": -8 }, { "x": 0.50, "y": 0.50, "rotate": 4 }, { "x": 0.58, "y": 0.46, "rotate": -2 } ],
    "bookPages": { "left": { "x": 0.14, "y": 0.12, "w": 0.34, "h": 0.76 }, "right": { "x": 0.52, "y": 0.12, "w": 0.34, "h": 0.76 } },
    "letterPage": { "x": 0.30, "y": 0.10, "w": 0.40, "h": 0.80 }
  },
  "mobile": { "...": "same shape" }
}
```
- `tag`: the centre of the blank tag in the art, where code writes the label (rotate in degrees to match the tag).
- `scrollArea`: where the Autopsy scroll unrolls.
- `stackDrop`: where the rolled scroll lands (on top of `crypt-stack`).
- `sampleScrolls`: where code places the 3 scrolls inside `chest-open`.
- `bookPages` and `letterPage`: the blank page areas code writes into.

**Fallback until `desk-top/scene.json` exists:** the current front-view desk (`art/desk/`, v2), unchanged.

## 9. Parchment set: `art/parchment/`

```
art/parchment/
  sheet-tile.webp        512×512, seamless tile, aged parchment with faint fibres, evenly lit (text sits on it)
  scroll-top.webp        1600×180, alpha: the top roller end of an open scroll (wooden rod, curled paper edge)
  scroll-bottom.webp     1600×180, alpha: the bottom roller end
  scroll-rolled.webp     700×220, alpha: a closed scroll tied with dark cord and a small wax blob (lands on the stack)
  stain-1.webp … stain-3.webp   512×512, alpha: old dried dark-brown stains and a smudged fingerprint, for corners and edges
```
- Stains are old and dried (brown, not red). They sit at the edges and never under text.
- **Fallback:** the costume parchment (CSS) with no stains; the scroll is a plain parchment sheet with CSS rod ends.

## 10. Ghosts and spirit candle: `art/ghosts/`

```
art/ghosts/
  ghost-1.webp, ghost-2.webp, ghost-3.webp   512×768 (+ @2x 1024×1536), alpha
  spirit-candle.webp                         256×512 (+ @2x), alpha: a short pale wax candle, unlit (code draws its cold flame)
```
- **Ghosts:** a hooded, trailing, wispy shape, translucent pale cyan-white (`#9fd4d0` family), soft inner glow, texture like smoke or torn cloth. No face detail beyond two dark hollows. Each variant has a different pose: drifting, reaching, turned away. **Pre-multiply the transparency into the art:** the code shows them at 100% and fades them itself.
- **Fallback:** the current code-drawn ghosts.

## 11. Room additions (per room, in `rooms/<room>/`)

New optional files in `desktop/` (and `mobile/` when that room has a mobile block):
```
lock-<lock>-sealed.webp    # that lock dark, desaturated, wrapped in chains with a padlock (same frame and position as lock-<lock>)
door-chains.webp           # ONLY the chains and padlock across the door, alpha (code drops and fades them when the room is cleared)
door-open.webp             # (re-render) door open showing the NEXT chamber lit faintly beyond, not just darkness
```
**Rule:** if `door-chains.webp` exists, `door-closed.webp` must be rendered **without** chains. Ship both together.

New optional `scene.json` fields (inside `desktop` and `mobile`):
```json
"hauntLane": [[0.05,0.08],[0.95,0.08],[0.95,0.30],[0.05,0.30]]
```
- `hauntLane`: a polygon of empty air (ceiling, high walls, behind stations) where ghosts drift. It must not overlap any lock hotspot, the door hotspot or the right 45% of the frame below y = 0.15 (where the HUD and panel sit).

**Fallbacks:**
- No `-sealed` layer: code shows `lock-<lock>` at low brightness with a code-drawn padlock at its `candle` point.
- No `door-chains`: the current crossfade from `door-closed` to `door-open`.
- No `hauntLane`: ghosts drift between the existing `ghostAnchors`.

## 12. Final-door stage: `art/final-door/`

```
art/final-door/
  scene.json
  desktop/  background.webp (+@2x)     # the great sealed door filling the frame, old scratch marks near the frame (decoration)
            seal-intact.webp           # 320×320, alpha: a large dark-red wax seal pressed with the sigil (candle in a keyhole)
            seal-broken.webp           # 320×320, alpha: the same seal cracked in two, slightly apart
  mobile/   (same names, portrait)
```
```json
{
  "version": 1,
  "desktop": {
    "size": [1920, 1080],
    "seals": [ { "x": 0.40, "y": 0.30, "scale": 1.0 } ],
    "hauntLane": [[0.05,0.05],[0.30,0.05],[0.30,0.40],[0.05,0.40]]
  },
  "mobile": { "...": "same shape" }
}
```
- `seals`: 8 positions, in reading order. Code uses as many as there are seals (2–8).
- **Fallback:** the last room's `door-closed` with code-drawn wax seals (the costume wax-seal piece).

## 13. Motion additions (in `art/motion/`)

- `to-desk-top.webm|mp4` + `-poster.webp` (+ `-mobile`): 1.5–2.5 s, from the title frame tipping over to exactly the `desk-top` background frame. **Fallback:** a crossfade.
- (Optional) `room-to-room.*`: the clip for passing through the door. **Fallback:** a short fade.

## 14. Sound: `apps/web/public/audio/`

**Files:**
- `<cue>.webm` (Opus, 96 kbps stereo for ambience, 64 kbps mono for one-shots) **plus** `<cue>.mp3` (128 kbps) for Safari.
- Plus `audio/manifest.json` listing the cues present, with an optional per-cue `gain` (0–1, default 1):
  `{ "version": 1, "cues": { "amb-crypt": { "gain": 0.8 }, "candle-catch": {} } }`.
- A cue missing from the manifest is silent. That's the fallback for every cue.

**Loudness:** ambience about −30 LUFS integrated; one-shots normalised so that none is louder than about −16 LUFS short-term, with true peak ≤ −3 dBFS. No sharp shrieks, no sudden loud hits, nothing above 8 kHz that stabs. **Dread, not shock.**

**Budgets:** ambience loops of 30–60 s, seamless, ≤ 700 KB each (webm); one-shots ≤ 4 s, ≤ 80 KB each. Total audio ≤ 6 MB. Only `amb-title` and `ui-*` load on the first screen.

**Licensing:** CC0 or self-made only. Each file gets a line in `ASSETS.md` with its source URL, author and licence.

**Cue IDs (the complete list the code will call):**

| Cue | Type | When the code plays it |
|---|---|---|
| `amb-title` | loop | Title (rain on glass, distant wind) |
| `amb-desk` | loop | The desk (quiet room, muffled rain, faint candle crackle) |
| `amb-stairs` | loop | The generation wait (deep air, distant drips) |
| `amb-crypt` | loop | Every room (cold low drone, drips, faint moving air) |
| `amb-final-door` | loop | The final door (lower, slower, a faint pulse) |
| `amb-dawn` | loop | Escape and the Autopsy (soft wind, a few distant birds) |
| `thunder-far`, `thunder-near` | one-shot | 0.4–2 s after each lightning event (near on figure events) |
| `figure-swell` | one-shot | When the window figure appears: a low, soft swell, not a sting |
| `ui-hover` | one-shot | A desk prop lifting (a soft wood creak), throttled |
| `ui-press` | one-shot | Secondary plaques (a muted brass tick) |
| `seal-press` | one-shot | Wax-seal primary buttons (a soft stamp) |
| `book-open`, `page-turn` | one-shot | The notes book |
| `chest-open` | one-shot | The sample chest |
| `letter-open` | one-shot | The import letter (paper unfolding) |
| `scroll-unroll`, `scroll-roll` | one-shot | The Autopsy scroll |
| `stairs-steps` | one-shot | The descent clip (footsteps on stone, about 4 s) |
| `chapter` | one-shot | A chapter card appears (a low, muffled bell) |
| `lock-open` | one-shot | A lock opens to its close-up (stone and iron) |
| `candle-catch` | one-shot | A correct answer (match strike, then the flame taking) |
| `wrong` | one-shot | A wrong answer (a cold exhale) |
| `ghost-sweep` | one-shot | The ghost rising and sweeping (a soft airy whoosh, about 0.6 s) |
| `ghost-return` | one-shot | A ghost possessing its lock (a cold glassy shimmer) |
| `spirit-candle` | one-shot | Recalled on retry (a small clear chime) |
| `skip` | one-shot | A skip (a dull seal crack) |
| `challenge` | one-shot | A challenge (a paper tear) |
| `hint` | one-shot | A candle hint is used (a wick catching softly) |
| `chains-fall` | one-shot | Room cleared (chains sliding and dropping on stone, muffled) |
| `door-open` | one-shot | The room door opening (a heavy wood groan) |
| `seal-break` | one-shot | A final-door seal breaking (a wax crack and crumble) |
| `escape-door` | one-shot | The escape clip (a great door, then daylight air) |

The code owns timing, mixing (ambience crossfades of about 1.5 s; one-shots never overlap the same cue more than once), the Sound toggle and throttling.
