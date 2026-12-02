# Escape the Crypt

*Every lock is a question from your notes, and every answer shows the passage that proves it.*

Escape the Crypt turns your own notes (pasted text or a text PDF) into a short, candle-lit escape room where every lock is a question from them. Each question shows the passage it came from and can be challenged without penalty.

Built for Kiroween 2026 (Costume Contest) with Kiro. Every spooky element carries a study meaning: a correct answer lights a candle, a missed concept returns as a ghost, and the Autopsy at the end counts what happened. See [how we used Kiro](docs/kiro.md).

## Try it

- **Live app:** https://escape-the-crypt.pages.dev
- **Demo video:** TODO (capture): add the link when the video is uploaded.

## Try it in 60 seconds

1. Open the live app in a desktop browser. The title plays on every load; enter the crypt or skip the intro to reach the desk.
2. Open the sample chest and choose **The human heart** (2 rooms), **How HTTPS keeps a connection private** (3 rooms) or **The printing press** (4 rooms). Samples are labelled "Sample crypt". No upload or generation service is needed.
3. Pick a lock object and answer its question. Every lock is keyboard-operable; nothing needs dragging. Every answer shows the source passage it came from.
4. A correct answer lights a candle. A wrong answer raises a ghost for that concept, and the concept comes back later as a different question. You can use a hint, skip, or **challenge** a question; a challenged question is excluded from your score.
5. Break the final door's seals. Escape is always possible. The Autopsy scroll separates room results from the final recall and gives you a source passage for each concept due for review. Roll it up to save it; reopen it from **Your crypts** to review, replay or export.

Sound is optional and begins after interaction. The title and in-game Menu share one remembered Sound setting. Clues, results and state changes are also shown as text; reduced motion removes the flashes and keeps ghosts still.

To try your own notes, choose **Bring your notes** on the desk, paste text (or choose a text PDF), check the preview, confirm, pick a length (Short, Standard or Long: 2, 3 or 4 rooms) and a difficulty (Apprentice, Gravedigger or Lich: 3, 2 or 0 hints), then **Generate from my notes**. This needs the generation worker (see "Limits" for what is sent). Your crypt is saved in this browser: leave and **Continue your crypt** from the desk later, or export it and import it in another browser.

## How it works

```
your notes → concepts → questions checked against your notes → rooms
```

1. **Notes.** Your text stays in your browser. PDF text is read on your device by pdf.js in a web worker. The text is split into chunks of up to 1,200 characters, and **code** assigns each chunk an ID.
2. **Concepts.** A model finds the concepts and cites chunk IDs and exact quotes. Code keeps only quotes that resolve to exactly one cited chunk. The model never supplies character offsets.
3. **Questions.** A model writes questions for each concept, each with chunk IDs and an exact quote, in six lock types: rune cipher (fill in the blank), séance board (choose the option your notes support), bone ordering (put steps in order), bound threads (match pairs), cursed object (find the odd one out) and combination dial (a number or range from your notes; computed answers come only from fixed templates, never from a model-written formula). Choice questions are framed "According to your notes…" and every option must be supported or contradicted by the quote.
4. **Checks.** Code rejects a question when, for example, the quote cannot be found or is too short or too long, the answer is not in the quote, the answer is leaked in the prompt, the question is negative, or the options are not exactly one supported answer. A second model call then answers the question from the notes without being told the intended answer (the blind review). If it disagrees, the question is set aside. Concepts whose cited notes are too thin (under 12 words) are dropped before any question is written. A conflict check then looks across each room: if two passages in your notes seem to say different things about a concept, that concept is left out and the crypt tells you which passages disagree. When unsure, the pipeline sets a question aside; it never lowers a check to get more questions.
5. **Rooms.** Accepted questions are placed into 2–4 rooms, at most one lock per lock type in a room, with no two locks in the crypt sharing an answer. If your notes cannot fill the length you chose, you get the rooms they do fill and a line saying so; the crypt is never padded. The published room manifest is immutable. The game itself is a pure reducer over an event log, so a reload replays to the same state.

On screen you will see these labels, and only when they are true: "Source excerpt matched", "Blind model review passed", "Challenged: excluded from score", "Review due". "Human-reviewed" is reserved for sample questions a person has reviewed, and none of the samples carry it yet.

## Run it locally

You need Node 22 (the repo requires `>=22 <23`) and pnpm 12.23.0 (pinned in `package.json`).

```sh
corepack enable
git clone https://github.com/NotUmesh/escape-the-crypt.git
cd escape-the-crypt
pnpm install --frozen-lockfile
pnpm dev                    # the web app, with the bundled sample crypt
```

The sample crypt needs nothing else. To generate crypts from notes, run the worker and point the web app at it.

```sh
pnpm --filter @escape-the-crypt/worker build
# set the worker variables below in the worker's environment, then:
pnpm --filter @escape-the-crypt/worker start
# in another terminal:
VITE_WORKER_URL=http://localhost:8787 pnpm dev
```

**Worker environment variables** (names only; the worker reads `process.env` and loads no `.env` file):

| Name | Required | Meaning |
| --- | --- | --- |
| `PROVIDER` | no | `openai` (default) or `gemini`. Anything else stops the worker at startup. |
| `OPENAI_API_KEY` | when `PROVIDER=openai` | Key for OpenAI. Never commit it. |
| `OPENAI_MODEL` | when `PROVIDER=openai` | OpenAI model ID to use. |
| `PRICE_INPUT_USD_PER_MTOK` | to accept jobs on OpenAI | OpenAI input price per million tokens, for the budget. |
| `PRICE_OUTPUT_USD_PER_MTOK` | to accept jobs on OpenAI | OpenAI output price per million tokens, for the budget. |
| `GEMINI_API_KEY` | when `PROVIDER=gemini` | Key for the Gemini API, from a billing-enabled project. Never commit it. |
| `GEMINI_MODEL` | when `PROVIDER=gemini` | Bare Gemini model ID, for example `gemini-3.8-flash`. No default in code. |
| `GEMINI_PRICE_INPUT_USD_PER_MTOK` | when `PROVIDER=gemini` | Gemini input price per million tokens, for the budget. |
| `GEMINI_PRICE_OUTPUT_USD_PER_MTOK` | when `PROVIDER=gemini` | Gemini output price per million tokens (thinking tokens are billed at this rate). |
| `WEB_ORIGIN` | yes | The origin the web app is served from (for CORS). |
| `DAILY_BUDGET_USD` | to accept jobs | Daily spending cap. Without it the worker refuses jobs. |
| `PORT` | no | Defaults to 8787. |
| `JOB_TTL_MINUTES` | no | How long a finished job is kept. Defaults to 30. |
| `JUDGE_ACCESS_TOKEN` | no | Judge access code for `POST /judge/jobs`, at least 24 characters. Unset: that route answers 404. |
| `DISABLED_LOCK_TYPES` | no | Comma-separated lock types the learner path will not ask for. Unset disables nothing. See `docs/build-log.md`. |

With `PROVIDER=gemini`, a missing or invalid Gemini setting stops the worker at startup with a message naming the variable. The OpenAI variables are not read.

If the OpenAI credit runs out: set `PROVIDER=gemini` and the four `GEMINI_*` variables in the worker's Render environment, then redeploy.
To switch back, set `PROVIDER=openai` (or remove it) and redeploy. The startup log line shows which provider is live.
Switching is manual only. The worker never fails over between providers by itself.

`.env.example` lists the same names. **Web build variable:** `VITE_WORKER_URL` is the worker's `https://` origin (plain `http://` only for `localhost` or `127.0.0.1`). Without it the "Generate from my notes" button is hidden.


## Tests

```sh
pnpm test         # unit, property-based and recorded-cassette tests: core, web, worker, scripts
pnpm lint         # eslint and the structure checks (scripts/check-structure.ts)
pnpm typecheck
pnpm --filter @escape-the-crypt/web exec playwright install --with-deps chromium firefox   # once
pnpm e2e          # Playwright: Chromium, Firefox and Pixel 7 emulation, including axe scans
```

- Tests never call a real AI provider. They replay recorded cassettes, and the end-to-end tests answer the worker origin with a fake.
- Counts from a run on 2026-11-27 (HEAD `6be0ebc` plus uncommitted edits): core 143 files, 1,145 tests; worker 19 files, 228 tests; web 136 files, 1,126 tests; scripts 1 file, 24 tests; all passed. The last full end-to-end run in `docs/build-log.md` (Checkpoint 30) was 172 passed, 0 failed, 1 skipped.
- TODO: re-run `pnpm test` and `pnpm e2e` on the final commit and update these numbers.
- Paid evaluation runs go only through the evaluation skill (`.kiro/skills/evaluation/SKILL.md`). Replaying recorded cassettes is free:
  `pnpm --filter @escape-the-crypt/worker eval replay --model <model-id> --policy both`

## Release checklist
- [ ] Rebuild the Power bundle at Tuesday's freeze, and again before submission: `node powers/grounded-quiz/scripts/build.mjs`. The bundle in `powers/grounded-quiz/server/index.mjs` contains a copy of core, so it is stale after any change to core. Commit the rebuilt file.
- [ ] Publish the Power from this repo's `powers/` folder, so judges see it next to the code. Check that `powers/grounded-quiz` installs from that folder after the second rebuild.
- [ ] Re-run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm e2e` on the final commit, and update the counts under Tests.
## Repo layout

```
apps/web/        React + Vite game: desk, notes, dig, descent, rooms, locks, Autopsy
apps/worker/     Node service: generation jobs, interim budget ledger, job API, evaluation CLI
packages/core/   engine, no React or database: chunking, quote resolver, contracts,
                 lock-type judges and checks, generation pipeline, room runtime reducer
powers/          a Kiro Power: Grounded Quiz, the quote resolver and evidence checks as tools (powers/grounded-quiz)
samples/         original sample notes and their question files
eval/dev/        practice notes and labels (tuning happens here only)
eval/adversarial/ questions that must be rejected
eval/results/    run files written by the evaluation skill
eval/holdout/    final test set: not in the repository until the final run
docs/            build log, briefs, art contract and prompt logs
.kiro/           specs, steering, hooks, skills
scripts/         structure checks (file size, naming, imports, build contents)
```

## Measured quality

Not measured yet. These cells are filled only from the held-out set, run once after the configuration is frozen and rated by two people (see the evaluation skill), and each links to its `eval/results/` file. Numbers from the dev set are tuning aids and are not reported as quality. For reference, the latest dev runs (`eval/results/2026-11-27-3.json` with all six lock types, and `2026-11-28.json` with the conflict check on) published a crypt for 12 of 12 dev notes at about $0.03 per note; the code has since moved to Check_Version `2026-11-28.1`.

| Measure | Set | Configuration (model, Check_Version, prompt versions) | Result | Source file |
| --- | --- | --- | --- | --- |
| Questions accepted per lock type | holdout | TODO | TODO | TODO |
| Rejected by code check (per Check_ID) | holdout | TODO | TODO | TODO |
| Rejected by blind review | holdout | TODO | TODO | TODO |
| Adversarial questions wrongly accepted | adversarial | TODO | TODO | TODO |
| Wrong-accepted questions found by a human reader | holdout | TODO | TODO | TODO |
| Cost per generated crypt (USD) | holdout | TODO | TODO | TODO |
| Time per generated crypt | holdout | TODO | TODO | TODO |

## Limits

- **Text-based PDFs only.** No OCR. A page with no readable text is flagged so you can remove it or paste the text instead. Limits: 5 MiB per file, 10 pages chosen, 6,000 words of notes, 20 seconds of reading.
- **English prose notes.** Not built for maths-heavy, diagram-heavy or scanned material, and no non-English generation.
- **Short notes make short crypts.** Each room needs two concepts of different lock types, so a note of a few hundred words usually fills a Short crypt (2 rooms) and may not fill Long (4 rooms); you get what your notes support. Any lock type can be switched off on the worker without a deploy (`DISABLED_LOCK_TYPES`, see `docs/deploy.md`).
- **When contradictions empty a crypt, you are not told why.** If the conflict check removes so many concepts that no room can be built, the job ends with the general "not enough material" message rather than naming the passages that disagree.
- **Questions can be wrong.** Code checks and the blind review reduce errors; they do not remove them. That is why every question shows its source and can be challenged.
- **No claims about learning.** The app does not claim to improve results, mastery or exam performance.
- **AI provider and what is sent.** Generation uses OpenAI through the worker, with the model named by `OPENAI_MODEL`. Only the text of the notes you confirm is sent (up to 6,000 words), plus the worker's own prompts. Your PDF file and its name never leave your device. The worker keeps job text and results only while the job runs and for 30 minutes after it ends by default, then keeps a content-free record for 24 hours. Its logs hold counts, timings and error types, never notes or model output. Under OpenAI's default API terms, data sent to the API is not used to train OpenAI's models, and OpenAI may keep it for up to 30 days for abuse monitoring. See [OpenAI's API data controls page](https://developers.openai.com/api/docs/guides/your-data) for the details, which can change. If the worker is switched to the Gemini fallback (`PROVIDER=gemini`), the same text goes to Google's Gemini API instead, through `generateContent`, which keeps no conversation state. On paid quota, Google's terms say prompts and responses are not used to improve its products and are logged for a limited time to detect policy violations; on unpaid quota, human reviewers may read them, so the fallback must use a billing-enabled project. See the [Gemini API terms](https://ai.google.dev/gemini-api/terms), which can change.
- **The worker's budget cap is in memory.** It resets if the worker restarts. The backstop is a monthly limit on the provider project. A database-backed ledger is planned.
- **Samples are drafts.** The sample question files are marked draft until the author has read every question, so none shows the "Human-reviewed" label yet. TODO: update after review.
- **Not in this version:** accounts, leaderboards, teacher mode, multiplayer, OCR, diagram labelling, server-side storage of private uploads.
- **Art is AI-generated and disclosed** in `ASSETS.md`, with prompt logs in `docs/art/`. Interface elements are drawn in code.

## Licence

MIT, copyright 2026 NotUmesh. Sample notes are original. Third-party and generated assets are listed in `ASSETS.md`; fonts are under the SIL Open Font License 1.1.
