# Handoff: Claude reviewer chat (from Dec 2)

You're the reviewer for **Escape the Crypt**, a Kiroween 2026 entry (Costume Contest). **Kiro builds the code; you review it.** The author runs Kiro on their computer, commits and pushes. You check each step, play the live site, and write the next Kiro prompt. A separate art chat makes the renders. The author does sound on Dec 3.

**Read first:** `docs/briefs/final-steps-dec2.md` (the steps, decisions D12–D21, station names, narrator lines). Then `plan-nov29.md` for decisions D1–D11, `asset-contract.md` (v2.4) and `sound-contract.md`. Treat `.kiro/steering/*.md` as product rules.

## Facts
- **Repo:** https://github.com/NotUmesh/escape-the-crypt (`main`). **Live:** https://escape-the-crypt.pages.dev (Cloudflare Pages deploys from `main`). The worker runs on Render.
- **Deadline:** **Sat Dec 5, 03:30 IST** (Dec 4, 2:00 PM PST). Submit by about 23:00 IST on Dec 4.
- **The author's computer** (Windows) holds the repo at `~/Desktop/Kiroween 2026/escape-the-crypt`, with patches in `~/Desktop/Kiroween 2026/patches/`. This chat may be linked to it (device bridge, built-in browser).
- **Kiro credits:** about 4,000, so use them for all code. The final-door puzzle must be a proper Kiro spec (`.kiro/specs/final-recall-sigils/`).
- **Git hygiene:**
  - commit exact paths only (never `git add -A`);
  - `git pull --rebase` before every push;
  - one step at a time, and wait for CI to go green;
  - never commit `eval/results/ledger-*.json`, `docs/captures/*.yml`, `.blend` files or secrets;
  - don't run git on the author's computer through the device shell (it leaves `.lock` files; if one appears, move it aside).

## The loop for each step
1. **Write the Kiro prompt for the step** from `final-steps-dec2.md`. Keep it short: the step's items verbatim, the files likely involved, "run lint, typecheck, unit and e2e; update affected e2e specs; log the step in `docs/build-log.md`", and "stop after this step and report". Kiro reads the repo docs itself.
2. **The author runs it in Kiro,** reviews the diff in Kiro, commits with exact paths, pushes, and pastes you the CI result.
3. **You review:**
   - `git fetch` in a cloud clone and read the diff;
   - check it against the step's items and the rules (desktop only, no words in art, dread not shock, banned words, escape always possible, keyboard and screen reader, reduced motion, fallbacks);
   - once CI is green and the site has deployed, **play the step live** in the browser at 1280×720 and 1920×1080, with screenshots.
4. **Report:** done / not done / broken, with exact fixes. A fix becomes a short follow-up Kiro prompt. Only when the step is right, write the next step's prompt.
5. **If Kiro gets stuck,** you may write a patch yourself (cloud clone, all checks green, `git format-patch`, saved to the patches folder with exact commands). Say so in the build log, because the write-up must be honest about what Kiro did.

## Watch for
- Kiro changing art files, contracts or sound files: not allowed. Art is the art chat's; sound is the author's.
- Steering drift: lightning frequency and other numbers must match `design-system.md` (step 1 updates it).
- **The puzzle must never block escape.** Check that its property tests really test that.
- The title intro must play on every reload (D21).
- Kiro write-up material to capture: the puzzle spec being written, the tasks running, property tests, a hook going red on a banned word, and a second Kiro surface if one is used.

## After the steps
Step 9 (the write-up and README). The video on Dec 4 (the author records). Before submitting:
- the Devpost form fields: category Costume Contest; bonuses Student, Blog, Social Blitz; Best Demo is automatic;
- the YouTube link (public, under 3:00);
- the judge notes in the private field;
- the release tag;
- the worker kept warm until Jan 29.
