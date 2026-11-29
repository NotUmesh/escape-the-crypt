# Master change list (Nov 29)

What we're building from now to submission. Agreed vision: **"The crypt remembers what you forget."** Each item is tagged with the chunk that builds it (`C*` and `S1` = Person A, code; `W*`, `SND*`, `V1` = Person B, world). Who and when are in `plan-nov29.md`; file names and fields are in `asset-contract.md` v2.0.

Every art and sound item has a code fallback, so the code side ships without waiting for it.

## Removing
- [ ] Remaining lantern-mode references (C0)
- [ ] The overlay's use of `panelSide` (C0)
- [ ] The narrow final-door page (the 48rem collapse) (C1)
- [ ] "The final door is open" while seals remain (C1)
- [ ] The flat ghost icon with a "1" (C6)
- [ ] Skipping lighting a candle (C2)
- [ ] Nested notes-book panels (C4)
- [ ] The front-view desk overlay buttons and parchment overlays (C4, once `desk-top` lands)
- [ ] The separate Autopsy page (C8)

## Landing: C3 (art: W2 decals, optional)
- [ ] One lightning event of about 3 s (flicker → main flash → afterglow → small second flash), every 10–20 s at random
- [ ] The window figure on about 1 in 3 events, gone after the second flash; the candle shudders
- [ ] Stained-parchment lore: "The crypt keeps everything scholars forget." / "Others came before you. They stopped remembering, and never found their way out." / "Their notes are still on the desk."
- [ ] Wax seal "Enter the crypt", plus "Skip intro" and the Sound toggle; returning visitors go straight to the desk
- [ ] Safe flashing: at most 3 flashes in any second, soft rather than white; reduced motion shows a slow brighten

## Desk (top-down): C4 (art: W1, W3)
- [ ] Title → top-down desk camera move (`to-desk-top` clip)
- [ ] Props are the only buttons: idle bob; on hover or focus the prop lifts while its shadow stays and softens; a candle-glow rim acts as the focus ring
- [ ] Blank tags on strings in the art; code writes the labels on them
- [ ] Book → Bring your notes; chest → Notes left behind; stack → Your crypts; letter → Import; stairs → Descend / continue
- [ ] Opens in the scene: the book's pages are the form; the chest opens to show 3 scrolls; the stack fans out into spines; the letter unfolds into the import page
- [ ] Every prop is a real button with an accessible name

## Notes and loading (exists; restyle in C4)
- [ ] Page 1: paste or drop a PDF, with the privacy line; page 2: preview, length, difficulty, and "Your notes become the locks"
- [ ] Stair loop with real progress and Cancel; the descent clip

## Shell: C1
- [ ] One full-screen stage for rooms, final door and escape
- [ ] HUD: "Room N/M · x/y locks · k concepts returning · hints"
- [ ] Persistent Menu: Return to desk, save status, Sound
- [ ] Return to desk and Replay kept distinct; no blank close-up while loading; no save warning after replay

## Rooms: C5 (art: W4)
- [ ] Chapter cards: sample intro, each room, first wrong answer, final door, escape
- [ ] 3 live locks per room; the other stations sealed (darkened, chains, padlock, "Sealed", not interactive)
- [ ] Solved = gold candle; skipped = broken seal; challenged = withdrawn and replaced; each looks different
- [ ] Room cleared → chains fall → the next chamber shows through the door → "Go to the next room"

## Question panel: C2
- [ ] Close-up on the left, parchment on the right, about 50/50; actions under the answers; one Close; full-row options
- [ ] Evidence view: the quote, where it is in the notes, "Source excerpt matched"

## Ghosts: C6 (art: W2, W4)
- [ ] Wrong answer → the ghost rises from that lock (edge shimmer, a sweep of about 0.5 s, the candles gutter); "SOMETHING FOLLOWED YOU" the first time
- [ ] Drifts in the room's `hauntLane`, never over the locks or the panel; follows you between rooms
- [ ] Escalation: 1 ghost faint; 2 more flicker; 3+ frost; at most 4–5 drawn, then mist
- [ ] Name tag on hover or focus; count in the HUD; list in the Menu; screen-reader announcements
- [ ] Return: it possesses the sealed station of its question's lock type, or settles at a `ghostAnchor`; it's clickable with a cold glow
- [ ] Right → spirit candle "Recalled on retry"; wrong again → stays to the final door, marked "review due"
- [ ] Reduced motion: still and faint

## Final door: C7 (art: W5)
- [ ] Its own sealed stage: "THE FINAL RECALL · N seals remain"; seals break; ghosts still waiting are seals; same question panel
- [ ] Scratches "Do not stop remembering"; the escape clip plays only at the end; daylight

## Autopsy scroll: C8 (art: W2, W3)
- [ ] Back to the top-down desk (dawn); a scroll unrolls across it
- [ ] Learning outcomes first (first time / with hint / on retry / review due / challenged); rooms and final door counted separately; challenge count fixed; a source passage for each review-due concept; the share card near the bottom
- [ ] "Roll it up" (wax seal): the scroll rolls, ties itself and slides onto Your crypts, saved with that crypt; you're left at the desk
- [ ] "Replay this crypt" (plaque): saves first, then restarts
- [ ] Escape and Menu → Return to desk do the same as Roll it up
- [ ] Your crypts → a finished crypt shows a tied scroll and reopens its Autopsy read-only (Replay, Export)

## Samples ("Notes left behind"): S1
- [ ] The human heart: 2 rooms × 3 locks, all six types
- [ ] HTTPS: 3 rooms
- [ ] The printing press: 4 rooms
- [ ] Each framed as a lost scholar's notes (copy by A in C4)

## Sound: SND1, SND2 (wiring C9)
- [ ] Ambience: title, desk, stairs, crypt, final door; crossfaded between scenes
- [ ] One-shots for every key moment (cue list in the contract)
- [ ] Starts after the first click; Sound toggle on the title and in the Menu; remembered; never carries meaning alone

## Steering: done in the Nov 29 docs patch
- [x] `design-system.md`: "Dread, not shock"
- [x] `tone.md`: "Horror through consequence and story"

## If time (W6, after everything above)
- [ ] Lock reactions (planchette, rune letters, dial)
- [ ] A fourth room, `crypt-hall`

## The author
- [ ] Holdout notes (8–10 files in `eval/holdout/notes/`); 2 raters; 5–8 testers
- [ ] Render: Starter plan, `JUDGE_ACCESS_TOKEN`, `WEB_ORIGIN`
- [ ] Devpost text, blog and social posts; video (V1, with Person B)
