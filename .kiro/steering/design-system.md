---
inclusion: fileMatch
fileMatchPattern: ["apps/web/src/**/*.tsx", "apps/web/src/**/*.css", "apps/web/public/art/**"]
---

# Design system: the desk and the crypt (final)

## The core metaphor
Light is progress. The crypt starts cold teal and dark; every correct answer lights a candle, and gold appears only where a candle is lit. Mistakes summon ghosts that follow you until you recall what you missed; they never make anything harder to see or use.

## Dread, not shock
The mood is dread: a cold place that remembers you, a figure in the window, ghosts that follow. Never shock.
- Lightning on the title: one soft event at a time. The first comes within 2 s of the title appearing (always with the window figure), then one every 5–8 s. The figure shows on about every other event and never stays away for more than 2 events in a row. Full events (flicker, flash, afterglow, small second flash) alternate with short ones (one soft flash). Never more than 3 flashes in any second; the brightest frame is soft, never pure white; no flashes under reduced motion (a slow brighten and the figure fade keep the same rhythm).
- Ghost sweeps are quick (about 0.5 s), translucent and never block input or cover text.
- No screen shake, no sudden loud sounds, no screams or stingers, no time pressure, no jump scares.

## Two places
- **Desk (above):** warm, candle-lit study. Home screen, the book stack of saved crypts (device-local), bringing notes, the Autopsy.
- **Crypt (below):** cold stone rooms with lock objects. Warms room by room as candles light.

## Always-lit rule (non-negotiable)
Question panels, answer options, the evidence panel, navigation and every focused element are always fully lit and readable. Use solid backing for readable content over painted art rather than dimming the scene with an atmosphere overlay.

## Palette (CSS variables in `apps/web/src/styles/tokens.css`)
- `--stone-950` #0e0d0c background · `--stone-800` #2a2623 surfaces · `--stone-300` #b8afa6 secondary text
- `--bone-50` #f4efe6 primary text
- `--spectre-300` #9fd4d0 cold light, ghosts and interactive accent
- `--candle-400` #f2a33a lit candles and success only · `--ember-600` #b4471f emphasis
- `--parchment-100` #e9dfc8 evidence and Autopsy paper · `--ink-900` #2b2118 text on parchment
- Text contrast at least 4.5:1 (body) and 3:1 (large text) against its actual background, including over art.
- `--ember-600` text only on `--stone-950` or `--parchment-100`, and only as large text; never on `--stone-800` panels (2.8:1).

## Typography
- Questions and body: Crimson Pro (fallback EB Garamond), minimum 18px, line-height 1.5. Desktop only: no phone or tablet layouts; touch-only devices get the desktop-only notice.
- Titles only: Cinzel / Cinzel Decorative. Never for questions or options.

## Art: what is code, what is art
- **Built in code:** every piece of UI (panels, buttons, inputs, text), candle flames and glow, ghosts, the sigil, focus rings.
- **AI-generated layers** (disclosed in `ASSETS.md`, prompts logged in `docs/art/`): room backgrounds, the desk, lock objects, the exit door. Each is a separate transparent layer so code can light, parallax and animate it.
- No lettering, numbers or UI baked into art. Art is decoration; nothing needed to answer lives only in an image.
- 2.5D parallax from layers, at most a few pixels of movement.

## Lock objects (one per lock type)
- Rune tablet → Rune cipher
- Séance board → Séance board
- Ossuary shelf (I–IV) → Bone ordering
- Pin frame → Bound threads
- Altar → Cursed object
- Safe with a 0–9 dial → Combination dial
- Exit: a chained carved wooden door bearing the sigil.
Coffin, mirror and urn are decor or ghost sources only, never locks. Lock objects glow faintly to show they are interactive; no hidden-object hunting. Each lock type has a distinct interaction (typing, choosing, ordering, tying threads, picking an object, turning a dial), not restyled buttons.

## Sigil
A candle inside a keyhole. Used for the logo, the exit door and the favicon.

## Motion (the named moments)
Title animation · camera move onto the desk · candle snuff → descent into the crypt · candle lighting · ghost rising · lock opening (≤600ms) · final door opening · ghost laid to rest · quill writing the Autopsy.
- Flashing only as described in "Dread, not shock"; no jump scares, no screen shake.
- `prefers-reduced-motion`: replace motion with fades or instant state changes, remove flicker and parallax.
- Every transition can be skipped and never blocks input for more than 1s.

## Sound
Starts after the first click, on by default, with a visible Sound toggle on the title and in the Menu (remembered). Quiet and low ("Dread, not shock"). CC0 or self-made only, logged in `ASSETS.md`. Never required to understand anything: everything a sound signals is also shown.

## Components
Use native `button`, `input`, `textarea` and `form` elements styled to theme. Don't rebuild them from `div`s.
