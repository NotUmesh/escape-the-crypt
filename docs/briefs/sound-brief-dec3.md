# Sound brief for Dec 3 (the author)

Nothing is in `apps/web/public/audio/` yet, so the game is silent. The engine already plays every cue by ID and stays silent for missing ones, so each file you add works the moment it's pushed, with no code change. The full spec (formats, loudness, budgets, every cue ID) is in `docs/briefs/sound-contract.md`; the ffmpeg recipe is in `docs/briefs/handoff-sound-nov29.md`, section 4.

## Order (stop wherever the day ends; each batch is useful on its own)
1. **The ten that carry the video:** `amb-crypt`, `lock-open`, `candle-catch`, `wrong`, `ghost-sweep`, `ghost-return`, `chains-fall`, `seal-break`, `escape-door`, `scroll-unroll`.
2. **The title:** `amb-title`, `thunder-far`, `thunder-near`, `figure-swell`.
3. **The desk and descent:** `amb-desk`, `seal-press`, `ui-press`, `ui-hover`, `book-open`, `letter-open`, `chest-open`, `stairs-steps`, `chapter`.
4. **The rest:** `amb-stairs`, `amb-final-door`, `amb-dawn`, `spirit-candle`, `skip`, `challenge`, `hint`, `door-open`, `page-turn`, `scroll-roll`.

## Rules
- **CC0 or self-recorded only** (decision D6). Freesound with the "Creative Commons 0" filter is the easiest. Skip Sonniss and other royalty-free packs: they aren't CC0, and putting their raw files in a public repo risks breaking their licence.
- **Dread, not shock:** low, close, cold; warm sounds (a match, a flame, a chime) mean progress. No screams, stingers or loud hits.
- For each cue, ship `<cue>.webm` (Opus) **and** `<cue>.mp3`, and add it to `apps/web/public/audio/manifest.json` (with `gain` if it needs to sit lower).
- Add one line per file to the **Sound** section of `ASSETS.md` (cue, source URL, author, licence, what you changed).

## Commit
```
git pull --rebase
git add -- apps/web/public/audio ASSETS.md
git diff --cached --stat
git commit -m "Sound: <batch>"
git push
```
After CI goes green, play the live site with headphones and on laptop speakers, then adjust the `gain` values in the manifest.
