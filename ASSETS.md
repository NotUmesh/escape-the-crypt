# Assets and licences

The code, specs, tests, hooks and steering in this repository were built primarily with Kiro (spec-driven sessions, task execution and agent chats). Some small fixes, configuration and documentation were written by hand or with other AI assistants, and planning briefs, evaluation drafts and art prompts were prepared with other AI tools; the git history shows each change. The table below lists every asset that was not made in this repository.

## AI-generated artwork (disclosed)

| Asset | Type | Source | Licence / terms | Notes |
|---|---|---|---|---|
| Concept references (A–E sets, early crypt images) | images | ChatGPT image generation (OpenAI), prompted by the author | Output owned by the author under OpenAI's terms of use | Reference only, not shipped. Prompt log: `docs/art/generation-prompts.md` |
| Background and object layers (crypt rooms, desk, lock objects, exit door) | images | ChatGPT image generation (OpenAI), prompted by the author | As above | Shipped in `apps/web/public/art/`. Each file is listed in the prompt log with the prompt that made it |
| Blender decals, trim strips, and material swatches | 13 PNG textures | ChatGPT image generation (OpenAI) | As above | Generated for Blender in the adjacent design-refs workspace, under `3d/refs/`. `decal-seance-board.png`, `decal-rune-tablet-front.png`, `decal-safe-dial.png`, `decal-sigil.png`, `decal-sigil-mask.png`, `decal-door-planks.png`, `decal-tracery-panel.png`, `strip-brass-filigree.png`, `strip-stone-moulding.png`, `strip-velvet-trim.png`, `swatch-velvet-plum.png`, `swatch-leather-dark.png`, `swatch-wax.png` |
| Room sets, desktop and mobile: burial chamber, library of bones, sunken chapel (`rooms/<room>/desktop/*.webp`, `rooms/<room>/mobile/*.webp`, `rooms/<room>/scene.json`) | 36 desktop + 35 mobile WebP layers + JSON per room | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Re-rendered Nov 28 (R1): crisp lock layers without fog, each lock's contact shadow inside its own layer, background rendered with locks hidden. Uses the textures above |
| Lock close-ups (`locks/<lock>/closed|open.webp` and `@2x`) | 24 WebP images | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Re-rendered Nov 28 (R2): lock framed in the left 60%, right 40% dark for the question panel |
| Desk menu, desktop and mobile (`desk/desktop/*.webp`, `desk/mobile/*.webp`, `desk/scene.json`) | 31 WebP layers + JSON | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 28 (R3): background without props, five prop layers with hover variants, window lightning pass and window ghost silhouette |
| Title loop and push-in clips (`motion/title*`, `motion/to-desk*`) | WebM, MP4 and poster WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 29 (R4): 6 s seamless title loop over the desk, 2 s push-in ending on the desk-menu frame |
| Stairway wait loop (`motion/stairs-loop*`) | WebM, MP4 and poster WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 29 (R5): 8 s seamless descent down the desk-scene spiral stair; right third (desktop) / bottom third (mobile) kept dark for the progress card |
| Top-down desk, desktop (`desk-top/desktop/*.webp`, `desk-top/scene.json` v3) | 10 WebP layers + JSON | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 30 (W1, contract v2.1): straight-down camera, the desk filling the screen; empty desk background (+ @2x), four props each with a blank tag on a cord, each prop's contact shadow as its own layer; `enterCrypt` point for the code-drawn arrow |
| Desk tilt and desk descent clips (`motion/desk-top-tilt*`, `motion/descent-desk*`) | WebM, MP4 and poster WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 30: 2 s tilt from the top-down desk up to the stone arch, ending on the first frame of `descent-desk`; `descent-desk` re-rendered with the new desk at 30 fps (replaces the Nov 25 version) |
| Ghosts and spirit candle (`ghosts/ghost-1..3`, `ghosts/spirit-candle`, each + `@2x`) | WebP sprites with alpha | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 30 (W2): three hooded translucent ghosts (drifting, reaching, turned away), procedural smoke material, transparency baked in; a pale unlit wax candle |
| Parchment set (`parchment/sheet-tile`, `scroll-top`, `scroll-bottom`, `scroll-rolled`, `stain-1..3`) | WebP | Tile and stains generated procedurally in Python (periodic noise) for the author, outside Kiro; scroll ends and rolled scroll rendered in Blender and repainted with the same tile | Author's own work | Nov 30 (W2): seamless evenly lit tile; scroll ends fade into the body so the tile never shows a seam; old dried brown stains and a smudged fingerprint |
| Desk-top open states (`desk-top/desktop/background-dawn`, `book-open`, `chest-open`, `letter-open`, `scroll-sample`) | WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 30 (W3): dawn-lit empty desk; book open flat, chest open and empty (velvet bed), letter unfolded, all blank; one sealed scroll sprite (code places three) |
| Title loop and title → desk clip (`motion/title*`, `motion/to-desk-top*`) | WebM, MP4 and poster WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 30 (W3): title loop re-rendered with the desk props in the top-down layout (replaces the Nov 29 version); 2 s tip-over from the title's first frame down to exactly the desk-top frame |
| Title window layers (`title/desktop/window-lightning`, `window-ghost`) | WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 30: lightning pass (lit minus unlit) and the hooded figure clipped to the window glass, from the title's first-frame camera |
| Room additions, all three rooms (`rooms/<room>/desktop/lock-<lock>-sealed`, `door-chains`, re-rendered `door-closed` and `door-open`; `hauntLane` in `scene.json`) | WebP + JSON | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Nov 30 (W4): each lock wrapped in two iron chain bands with a padlock, darkened and desaturated; door chains as their own layer, door re-rendered without them; open door shows a dim stone passage with steps and a candle niche |
| Final-door stage (`final-door/desktop/background` + @2x, `seal-intact`, `seal-broken`, `final-door/scene.json`) | WebP + JSON | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP; the broken seal split from the intact render in Python | Author's own work | Dec 1 (W5): a great iron-banded arched door in a stone frame with tally scratches either side (decoration); dark-red wax seal pressed with the candle-in-a-keyhole sigil; 8 seal positions and a `hauntLane` |
| Room dressing, all three rooms (`rooms/<room>/desktop/dressing-back` + @2x) | WebP with alpha | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP; layer cut from a dressed vs undressed render in Python | Author's own work | Dec 2 (contract v2.4 §15): remains of earlier scholars, old dried brown bones, no gore. Two slumped skeletons per room over dark stains, bone piles, scattered notes; tally scratches (burial), cobwebs (library), handprints (chapel). Same lighting and camera as the room; solid alpha, nothing inside any hotspot |
| Archway figure (`ghosts/figure` + @2x) and `figureSpots` / `labels` in each room's `scene.json` | WebP with alpha + JSON | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Dec 2 (contract v2.4 §15): a tall, thin hooded silhouette, nearly black with a faint cold rim, no face; feet at the bottom edge of the sprite. Figure spots in dark arches and windows, clear of every hotspot; a label anchor for each of the six stations |
| Crypt descent clip (`motion/descent.webm`, `.mp4`, `-poster.webp`) | WebM, MP4 and poster WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Dec 2 (contract v2.4 §15): re-rendered from the burial chamber's own scene with its dressing visible; same path, 6 s at 24 fps (144 frames); the camera path now lands exactly on the room camera and the last 10 frames settle onto background + `dressing-back`, so the last frame matches the room exactly (replaces the Nov 25 version) |
| Room-to-room clips (`motion/room-to-room-library.*`, `motion/room-to-room-chapel.*`, each WebM, MP4 and poster) | WebM, MP4 and poster WebP | Rendered in Blender (Cycles) by the author, set up outside Kiro through the Blender MCP | Author's own work | Dec 2 (contract v2.4 §15): one clip per door; out through the open door to black, then in from black onto the next room's view; last frame matches that room's background + dressing exactly |
| Close-up moving parts (`locks/seance-board/closed-board`, `planchette`, `scene.json`; `locks/combination-dial/closed-body`, `dial-face`, `scene.json`; each image + @2x) | WebP + JSON | Split in Python for the author, outside Kiro, from the existing Blender close-ups (`closed.webp`) | Author's own work | Dec 2 (contract v2.4 §15): planchette cut out, board patched from the neighbouring board edge and cloth; dial face cut as a disc, body behind it a dark recess; option positions mapped onto the board by perspective; dial pivot from a circle fit |

All interface elements (panels, buttons, text, candles' glow, grain, vignette, ghost wisps, the sigil outline) are drawn in code, not generated.

## Fonts

| Asset | Type | Source | Licence | Notes |
|---|---|---|---|---|
| Cinzel / Cinzel Decorative | font | Google Fonts | SIL Open Font License 1.1 | Titles only |
| Crimson Pro (fallback EB Garamond) | font | Google Fonts | SIL Open Font License 1.1 | Questions and body text |

Self-hosted woff2 files (latin subset, from the `@fontsource` packages 5.3.0, downloaded once and committed) are in `apps/web/public/fonts/`. The app never loads fonts from another origin.

| Files | Licence file |
|---|---|
| `cinzel-latin-400-normal.woff2`, `cinzel-latin-700-normal.woff2` | `OFL-cinzel.txt` |
| `cinzel-decorative-latin-400-normal.woff2`, `cinzel-decorative-latin-700-normal.woff2` | `OFL-cinzel-decorative.txt` |
| `crimson-pro-latin-400-normal.woff2`, `crimson-pro-latin-400-italic.woff2`, `crimson-pro-latin-600-normal.woff2` | `OFL-crimson-pro.txt` |

EB Garamond is named only as a CSS fallback and is not shipped.

## Sound

| Asset | Type | Source | Licence | Notes |
|---|---|---|---|---|
| (none yet) | sound | | CC0 only | Sound is optional and off by default |

## Sample content

All sample study notes and artwork in `/samples` are original work by the author.
