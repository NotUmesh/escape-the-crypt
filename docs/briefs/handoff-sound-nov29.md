# Handoff: sound chats (Person B), from Nov 29

You're making the sound for **Escape the Crypt** with Person B: chunks **SND1** (ambience loops) and **SND2** (one-shots) in `docs/briefs/plan-nov29.md`. The code (Person A's code chat) plays each cue by its ID through `useSound()` and stays silent for any cue that doesn't exist yet. So every file you add improves the game on its own, and you never wait for code.

**Person B also owns playtesting (P1) and the demo video (V1)**: see `plan-nov29.md` section 4.

**Read first:** `plan-nov29.md` (ownership, calendar, decision D6), `sound-contract.md` (formats, loudness, budgets and the complete cue list: your spec), and `master-change-list.md` for what each moment is.

---

## 1. The sound of the game

**Dread, not shock.** A quiet, cold, close space where small sounds carry. Rain and wind above; drips, low air and stone below. Gold, warm sounds (a match, a flame catching, a soft chime) mean progress, like the gold candle light. Mistakes sound cold and airy, never harsh. No screams, no stingers, no loud hits, no music with a beat. Everything should be comfortable to hear for 20 minutes on headphones.

- Everything sits low. The ambience is felt more than heard; one-shots stay gentle.
- Short, clean tails; no long reverb washes that blur into the next action.
- Seamless loops with no audible seam, so crossfade the loop point.
- Sound never carries meaning on its own: everything it signals is also shown on screen.

---

## 2. Your paths (and only these)

This sound chat writes only to `apps/web/public/audio/**` (files plus `manifest.json`), the **Sound** section of `ASSETS.md`, `docs/log-b.md` and `docs/briefs/sound-contract.md`. Never edit code: all code is Person A's (plan D11). If a cue plays at the wrong moment or volume, post an Ask for Person A at the check-in, with the cue ID, what happens and what should happen.

---

## 3. Sources and licences

- **CC0 only, or self-recorded.** Good places: Freesound with the "Creative Commons 0" filter, Pixabay sound effects (check that each file's licence allows redistribution), or recording your own (rain on a window, a match strike, paper, a wooden box, a coin on stone, breath).
- Layering and processing CC0 sounds is encouraged. It's how they all end up sounding like one place.
- **Every file gets a line in `ASSETS.md`:** cue ID, source URL(s), author, licence, and what you did to it.
- The cloud workspace can't download from most sites, so Person B downloads the sources; the chat can then process them (see below) once Person B stages them in.

---

## 4. Processing recipe (ffmpeg)

The chat can run these in its workspace on files Person B stages in, then save the results back to the repo folder on Person B's computer.

- **Trim and fade:** `ffmpeg -i in.wav -af "atrim=0:3.2,afade=t=in:d=0.01,afade=t=out:st=2.9:d=0.3" out.wav`
- **Loudness, one-shot** (target about −18 LUFS integrated, true peak −3): `ffmpeg -i in.wav -af loudnorm=I=-18:TP=-3:LRA=7 out.wav`
- **Loudness, ambience** (about −30 LUFS): `ffmpeg -i in.wav -af loudnorm=I=-30:TP=-6:LRA=7 out.wav`
- **Seamless loop:** crossfade the last 1–2 s into the first 1–2 s, so the loop point is on the crossfade.
- **Tame harshness:** `highshelf=f=8000:g=-6`, and `lowpass=f=12000` where it stabs.
- **Export both formats:**
  - one-shots: `ffmpeg -i out.wav -c:a libopus -b:a 64k -ac 1 <cue>.webm` and `ffmpeg -i out.wav -c:a libmp3lame -b:a 128k <cue>.mp3`;
  - ambience: use `-b:a 96k` stereo for the webm.
- **Check:** `ffmpeg -i <cue>.webm -af ebur128 -f null -` prints the loudness. Keep every cue within the contract's budgets (one-shot ≤ 80 KB webm; ambience ≤ 700 KB).

---

## 5. Order of work

**SND1. Ambience** (Dec 2): `amb-crypt` first (the most heard), then `amb-desk`, `amb-title`, `amb-stairs`, `amb-final-door`, `amb-dawn`.

**SND2. One-shots** (Dec 3), most important first:
1. `candle-catch`, `wrong`, `ghost-sweep`, `spirit-candle`, `ghost-return`;
2. `thunder-far`, `thunder-near`, `figure-swell`;
3. `seal-press`, `ui-press`, `ui-hover`, `lock-open`, `chapter`;
4. `chains-fall`, `door-open`, `seal-break`, `escape-door`, `stairs-steps`;
5. `book-open`, `page-turn`, `chest-open`, `letter-open`, `scroll-unroll`, `scroll-roll`;
6. `skip`, `challenge`, `hint`.

After each batch, update `audio/manifest.json` (add each cue, plus `gain` if it needs to sit lower) and commit the files together with the manifest.

---

## 6. Delivery checklist and commit

- Each cue has both `<cue>.webm` and `<cue>.mp3`, named exactly as in the contract table.
- Loudness and budgets are checked; loops are seamless (listen to three repeats).
- `manifest.json` parses and lists only cues whose files exist.
- The Sound section of `ASSETS.md` and `docs/log-b.md` are updated.

```
git pull --rebase
git add -- apps/web/public/audio ASSETS.md docs/log-b.md
git diff --cached --stat
git commit -m "Sound: <batch>"
git push
```
After CI goes green, play the live site with headphones and laptop speakers, check that nothing jumps out or gets lost, and adjust `gain` in the manifest.

At the 13:00 and 21:00 IST check-ins, give Person B four lines: **Pushed / Next / Blocked / Asks.** After the 20:00 IST Dec 4 cut-off: level fixes only.

