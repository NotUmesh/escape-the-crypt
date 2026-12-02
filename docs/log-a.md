# Person A log (art and front-of-house code)

Person A's log (see `docs/briefs/plan-nov29.md`). Person B logs crypt code and sound in `docs/build-log.md`, so the two logs never conflict. One short entry per chunk: the date, the chunk ID, what shipped, and anything made outside Blender or Kiro.

## 2026-11-29
- Log started. Earlier art work is recorded in `docs/build-log.md` and `ASSETS.md`.

## 2026-11-30
- **W1** Top-down desk, desktop (reworked the same day to the author's new flow, contract v2.1): the desk fills the screen with four props (book, chest, stack, letter), each with `prop-<id>` and `prop-<id>-shadow`, blank tags on cords, background + @2x, `desk-top/scene.json` v3 with hotspots, tags, candle, `scrollArea`, `stackDrop` and the new `enterCrypt` arrow point. New clip `desk-top-tilt` (desk → stone arch) flows into a re-rendered `descent-desk` (new desk, 30 fps). The main `.blend` had lost Nov 28–29 additions, so the desk-menu chest, letter and lighting were rebuilt from the same code first.
- **W2** Ghosts ×3 (`ghosts/ghost-1..3` + @2x: drifting, reaching, turned away), `ghosts/spirit-candle` + @2x, and the parchment set (`parchment/sheet-tile`, `scroll-top`, `scroll-bottom`, `scroll-rolled`, `stain-1..3`). Ghosts, candle and scroll pieces rendered in Blender (Sprites scene); tile and stains generated in Python; the scroll papers repainted with the tile so the ends match the body.
- **W3** `desk-top/desktop/background-dawn`, `book-open`, `chest-open` (empty, velvet bed), `letter-open`, `scroll-sample`; `desk-top/scene.json` gains `bookPages`, `letterPage`, `sampleScrolls`. `motion/to-desk-top` (+ poster): 2 s tip-over from the title's first frame to the desk-top frame. `motion/title` re-rendered so its props match the top-down layout (the arched window was rebuilt in the `.blend` first). Desktop only (D10).
- Title window layers: `art/title/desktop/window-lightning` and `window-ghost`, matching `motion/title` frame 1 (contract v2.3).
- **W4** All three rooms, desktop: `lock-<lock>-sealed` ×6 (chain bands + padlock, darkened), `door-chains` + chainless `door-closed`, `door-open` showing the next chamber (a lit passage built behind the door), `hauntLane` in each `scene.json` (top strip + upper-left block, clear of every hotspot and of the panel area). Web unit tests pass with the new scene files.

## 2026-12-01
- **W5** Final-door stage, desktop: `art/final-door/desktop/background` (+ @2x), `seal-intact`, `seal-broken`, and `final-door/scene.json` (8 seals in reading order on the door, scale 0.42, `hauntLane`). Built as its own `FinalDoor` scene in the `.blend`. Web unit tests pass with the set in place.

## 2026-12-02
- Sealed lock layers (all 18, three rooms): the Blender renders had see-through bodies (up to 70% of the object). Fixed by placing a darkened, desaturated copy of each normal lock layer under its sealed render (script, outside Blender). Bodies are now solid; chains unchanged.
- **Dressing (v2.4 §15, item 1):** `rooms/<room>/desktop/dressing-back.webp` (+ @2x) for all three rooms. Two seated skeletons per room, bone piles, notes, plus tallies / cobwebs / handprints. Rendered at 2560×1440 with and without the dressing under the room's own lights and camera; the layer is the difference, solid alpha (no partial see-through), contact shadows included, zeroed inside every lock and door hotspot. Checked over pure black and pure white. No `dressing-front` needed. Script: `design-refs/3d/w7_dress_post.py`.
