# Sound contract (v1.0, Nov 29)

The interface between the sound files (Person B's sound chats) and the code that plays them (B's crypt code and A's front-of-house code, both through `useSound()` from `apps/web/src/features/sound/`). **Person B owns this file**; Person A asks for changes. Every change bumps the version and adds a changelog line. Cues are only ever added, never renamed. Every cue is optional: a missing cue is silent.

**v1.0 (Nov 29):** moved here from the asset contract (formerly section 14), unchanged.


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
