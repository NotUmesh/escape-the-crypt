# Build log

## Costume Step 6
- The generation wait uses the stairs loop and still when shipped, with the cavern as the fallback. Reduced motion uses a still; the progress card, announcements, Cancel and first-room descent are unchanged. Moving between rooms fades the artwork without covering the HUD or blocking controls.

## Costume Step 5
- First visits open a poster-backed title with a stone heading, three parchment cards, and Enter or Skip. Leaving the intro remembers the choice and focuses the desk heading; direct links still open the notes book. The build uses title and push-in clips only when they ship. Reduced motion uses the poster and enters the desk immediately.

## Costume Step 4
- Implemented outside Kiro with GitHub Copilot. The desk uses five named HTML controls over the layered props, with hover and focus lighting and a tagged fallback where full prop art is unavailable. The shelf, sample scrolls and import have parchment panels. The open notes book keeps its existing URL and workflow; the stairs continue the latest active crypt or open sample choices.

## Costume Step 3
- Implemented outside Kiro with GitHub Copilot. The six room locks use a keyboard-modal overlay with the close-up on the left and parchment on the right, stacked on narrow screens. A stone action ledge holds the question actions; evidence replaces the question without moving to another surface. Lock controls remain HTML and use the existing judgments, hints, and evidence.

## Costume Step 2
- Implemented outside Kiro with GitHub Copilot. The playable room now fills the page below a stone HUD. The stock art, hotspots and lights share one crop; hover and keyboard focus trace the lock shapes, and a wax seal by the door advances the run. The existing lock close-up and final-door scenes remain separate.

## Costume Step 1
- Implemented outside Kiro with GitHub Copilot. Added shared code-drawn parchment, stone, brass, wax, tags and candle ornaments to the existing screens, with keyboard focus and forced-colors treatments. Kept the gameplay, art placement and screen flow unchanged.

## Costume Step 0
- Implemented outside Kiro with GitHub Copilot. Removed the Lantern toggle and atmosphere overlays; retained painted art, candles, ghosts, contrast backing, and automatic reduced motion.
- Connected the shipped final-door and escape clips to the existing skippable transition, with escape after the last answer's evidence. No game rules or worker behavior changed.

## 2026-11-23
- Repo created, structure set up.
- Kiro: 
- Broke / caught:

## pdf.js worker spike (spec ingestion-and-evidence, task 1.2)
- Question: can pdf.js run inside our Extraction Worker, and in which configuration?
- Method: Playwright spike (`pdfjs-spike.e2e.ts`) against the production build, each configuration run on a fixture PDF. Checks: text comes back, `terminate()` stops all work (tick counter flat after terminate), no cross-origin request. Projects: Chromium, Firefox, Pixel 7 emulation (Android Chrome, emulated).
- Result (12 of 12 passed):

  | Configuration | Chromium | Firefox | Pixel 7 (emulated) |
  | --- | --- | --- | --- |
  | Nested pdf.js worker inside Extraction Worker | pass | pass | pass |
  | In-thread (fake worker) inside Extraction Worker | pass | pass | pass |

- Decision: **nested worker**. Both work everywhere, so the nested worker is chosen because pdf.js parsing stays off the Extraction Worker's own thread, and `terminate()` on the Extraction Worker also stopped the nested worker in every browser. Constant: `EXTRACTION_MODE = "nested-worker"` in `apps/web/src/features/ingest/extraction-mode.ts`.
- Main-thread fallback was not needed. If a real device ever breaks the nested worker, switch the constant to `"in-thread"` first. If both fail, use `"main-thread"`: run pdf.js on the main thread, and on cancel or timeout call `loadingTask.destroy()` (which also ends pdf.js's own worker) and drop the document.
- Still manual: a check on a real Android Chrome device. Pixel 7 here is emulation only (Chromium engine with mobile viewport and user agent).
- Cleanup: spike page and harness deleted. The spike Playwright test was removed with them, since it only drove that page. Cancel, timeout and network guarantees are covered by later tasks (9 and 12.1) against the real Extraction Worker.

## Property 12 caught a design flaw in the chunker merge step (spec ingestion-and-evidence, task 4.7)
- Caught: the chunk size property test (seed 1973783039) fed one ~2,400-character sentence and got chunks of 1,199, 1,200 and 21 characters. A short last piece was merged backward, the merged text was over 1,200 characters, and re-splitting cut at the same word boundary, so the short tail came back. The design said a merged piece is never merged again, so nothing fixed it.
- Fix: when the re-split leaves a tail under 40 characters, the last two pieces are rebalanced. The cut goes inside `[total - 1200, total - 40]`, preferring a sentence boundary, then the word boundary closest to the window end, then a hard cut that keeps surrogate pairs whole. Requirement 6.14 and Property 12 stay as written. Code: `packages/core/src/chunker-rebalance.ts`. Design step 4 updated.
## First Kiro hook: run core tests on save (spec ingestion-and-evidence, task 8)
- Hook "Run core tests on save", created with Kiro's `createHook` tool. Produced file: `.kiro/hooks/run-core-tests-on-save.json` (v2 hook format).
- Trigger: `PostFileSave`, matcher `packages[/\\]core[/\\]src[/\\]` (accepts `/` and `\`). Command: `node .kiro/hooks/run-core-tests.mjs`, which runs `pnpm --filter @escape-the-crypt/core test --run` and exits with its status.
- The script reads the hook's stdin defensively. Missing, empty or unparseable input, or JSON with no file path, runs the tests. It skips (exit 0) only when a file path is present and outside `packages/core/src`. It writes no logs or user content under `.kiro/`.
- CI remains the release gate. The hook is fast feedback only.
## Integration and structure checks (spec ingestion-and-evidence, task 12)
- Stop button: the layout e2e loads the test parent with `?hold=1`, which wraps the real client so `count` and `start` wait until the test releases them. Stop is checked during both steps for visibility, a 44x44 box, no cover, and Enter and Space. A count stopped while held stays stopped after release.
- The e2e-only test page cannot ship: `vite build --mode e2e` writes to `apps/web/dist-e2e`, and `pnpm lint` runs `scripts/check-structure.ts`, which fails if `apps/web/dist` holds a `test-parent` or e2e file or mentions the `ingestTest` hook. A test builds the app both ways and checks that a normal build passes and an e2e build fails.
- The same script checks that `packages/core` imports nothing but `@noble/hashes` and relative files (tests may also use vitest, fast-check and `node:`), uses no DOM global, has `@noble/hashes` at an exact version as its only runtime dependency, that no source file passes 300 lines, that file names are kebab-case, and that the shared types are declared only in `types.ts`.
- Firefox and axe: Playwright's Firefox crashes the page when axe runs on a page that has also run the pdf.js worker (axe 4.14, Playwright 1.65, legacy mode too). The real-PDF page-list scan is tagged `@real-pdf-axe` and runs on Chromium and Pixel; the Firefox project excludes it with `grepInvert`. Every project, Firefox included, also scans the page list rendered through the test parent with `?client=canned`: a fake Extraction Client (`src/test-support/canned-extraction-client.ts`) returns one ok, one low-text and one suspicious page with printed labels iv, v and vi, flagged by the real Page Checker, and runs no pdf.js worker. A unit test checks the canned pages get those three flags.
- parseNotesRecord is hand-checked and tested; migrate to Zod in spec 3.

## Room runtime: reducer, judges, ghosts, final door, outcomes (spec room-runtime, task 7.8)
- What exists: a pure reducer in `packages/core/src/runtime/` (`apply(state, event)` returns the next state and notices, or a typed rejection). Game state is a fold over a JSON-safe event log, so a reload replays to the same state. The reducer has no timers, randomness or I/O. Invalid events return a typed error and leave the state as it was.
- Six answer judges, one file per lock type in `packages/core/src/locks/`: rune cipher, séance board, bone ordering, bound threads, cursed object, combination dial. Each judge returns correct, wrong or invalid, and `judge-registry.ts` holds exactly those six IDs. The combination dial compares on integer tenths, so `22.1` against 21.5 ± 0.5 is wrong and `22.15` is invalid.
- Ghost queue: a wrong first answer raises a ghost. It comes back as a Return slot after `GHOST_DELAY = 3` judged answers. Return 1 uses the unused Alternate (otherwise the primary), return 2 uses the primary and is labelled "Review". A second miss leaves a lingering spirit and sets the review-due flag. Skips and challenges never count toward the delay. A Return never shows a challenged question.
- Final door: it mixes the manifest's reserved questions with every outstanding ghost and deferred skip, with the delay waived. Escape is always reachable, including after all wrong answers or all challenges (zero candles).
- Outcomes: each concept ends as first-try correct, assisted, retried, challenged or review due. Challenged questions are excluded from the score and from candle counts.
- Hook change: `.kiro/hooks/run-core-tests.mjs` now picks its command by saved path. A save under `packages/core/src/runtime/` or `packages/core/src/locks/` runs `vitest run src/runtime src/locks`. Any other save under `packages/core/src/` still runs the full core suite, and saves outside it are skipped. CI remains the release gate.
- Full core suite, run for this entry (`pnpm --filter @escape-the-crypt/core test --run`): 66 test files passed, 439 tests passed, 0 failed, 0 skipped. Duration about 21 s. No known failures in core.
- Not covered by that run: lint, typecheck, and the web and worker packages.
- Bugs caught in review (spec 2):
  - Requirements: a wrong return 1 at the final door would have left the concept with no outcome.
  - Requirements: the Challenged outcome was unreachable under D4.
  - Requirements: job events were rejected before RunStarted.
  - Design: bound-threads used Set, which JSON drops, so answers would vanish on reload.
  - Design: reserved final-door questions had no question content.
  - Design: judges couldn't see which hint was applied.
  - Design: a challenged primary followed by a correct Alternate matched none of the five outcomes (fixed with `answeredCorrectFirst`).
  - Code review: four judges threw on a null or wrong-typed submission.
  - Code review: answer, hint, skip and challenge were accepted for locks outside the current room.
  - Code review: a challenged question could come back as a "Review" Return.
  - Code review: door slots were gated on availability instead of entry.
  - Tests: Property 2 was flaky because random runs rarely got far enough.
  - Tests: model runs ran below 100 iterations, with no proof they reached ghosts (coverage counters added).
  - Process: a test helper left out of a commit broke CI typecheck.

## Phase 5 baseline (task 28.2, before any Phase 5 change)

Vitest ran with `--maxWorkers=50%`. No Playwright suite was run.

| Check | Package | Result |
| --- | --- | --- |
| typecheck (`tsc --noEmit`) | packages/core | pass, no errors |
| typecheck (`tsc --noEmit`) | apps/worker | pass, no errors |
| vitest | packages/core | 136 files passed; 1084 tests passed, 0 failed, 0 skipped |
| vitest | apps/worker | 18 files passed; 226 tests passed, 0 failed, 0 skipped |
| cassette e2e (`e2e-pipeline.test.ts`, `e2e-cassette-digest.test.ts`) | packages/core | 2 files passed; 4 tests passed, 0 failed, 0 skipped |
| `pnpm lint` (eslint + structure check) | root | pass, "Structure checks passed." |

No failures at baseline.

## Checkpoint 30 (after Phase 5 task 29)

Vitest ran with `--maxWorkers=50%`; Playwright with `--workers=2` (port 4173 was free).
Two failures from task 29 files were fixed first: `bone-ordering-e2e-fixtures.ts` moved from `test-support/` to `pipeline/` (it imports the provider and mentioned the results folder, which `boundary.test.ts` and `no-eval-results-writes.test.ts` forbid there), and the Check_ID and CHECK_VERSION tests moved from `registry.test.ts` (318 lines) into `registry-ids.test.ts`.

| Check | Package | Result |
| --- | --- | --- |
| typecheck (`tsc --noEmit`) | packages/core | pass, no errors |
| typecheck (`tsc --noEmit`) | apps/worker | pass, no errors |
| typecheck (`tsc --noEmit`) | apps/web | pass, no errors |
| `pnpm lint` (eslint + structure check) | root | pass, "Structure checks passed." |
| vitest | packages/core | 143 files passed; 1145 tests passed, 0 failed, 0 skipped |
| vitest | apps/worker | 19 files passed; 228 tests passed, 0 failed, 0 skipped |
| vitest | apps/web | 111 files passed; 925 tests passed, 0 failed, 0 skipped |
| worker build (`pnpm --filter ./apps/worker build`) | apps/worker | pass, `dist/index.js` 1.8mb |
| Playwright e2e (`--workers=2`) | apps/web | 172 passed, 0 failed, 1 skipped |

### Checkpoint 32 (Phase 5, task 31 complete)

| Check | Package | Result |
| --- | --- | --- |
| typecheck (`tsc --noEmit`) | packages/core | pass, no errors |
| typecheck (`tsc --noEmit`) | apps/worker | pass, no errors |
| typecheck (`tsc --noEmit`) | apps/web | pass, no errors |
| `pnpm lint` (eslint + structure check) | root | pass, "Structure checks passed." |
| vitest `--maxWorkers=50%` | packages/core | 153 files passed; 1245 tests passed, 0 failed, 0 skipped |
| vitest `--maxWorkers=50%` | apps/worker | 20 files passed; 240 tests passed, 0 failed, 0 skipped |
| vitest `--maxWorkers=50%` | apps/web | 111 files passed; 925 tests passed, 0 failed, 0 skipped |
| worker build (`pnpm --filter ./apps/worker build`) | apps/worker | pass, `dist/index.js` 1.8mb |
| Playwright e2e (`--workers=2`) | apps/web | 172 passed, 0 failed, 1 skipped |

Fixes made at this checkpoint (both stale expectations from task 31):
- `packages/core/src/runtime/manifest-schema-hints.test.ts`: the "no payload schema" test used `bound-threads`, which now has a schema; it uses `cursed-object`.
- `packages/core/src/test-support/contract/job-completed.json`: golden job fixture regenerated. Only `manifestId` (now suffixed) and two `slotId` values (now prefixed with the room) changed.

Cassettes: only the `checkVersion` field changed (`2026-11-27.2` to `2026-11-27.3`) in `bone-ordering-e2e.json` and `human-heart-e2e.json`. No digest edits. `bound-threads-e2e.json` is new.
Lock types: `DEFAULT_ALLOWED_LOCK_TYPES` (core) and `ALLOWED_LOCK_TYPES` (worker) are both still `['rune-cipher', 'seance-board']`.

## Task 33.2: cursed-object Code_Checks
Task 33.2: adv-20 stays a review fixture; needs-category-and-outside-quotes is tested with hand-written questions; reason: adv-20's `expectedCatch` is `review:odd-item-not-explicitly-outside` (repo convention: `review:` fixtures must pass every code check and are rejected by the blind review, tested in task 33.5). Its quotes never mention the odd item "Moths", so a code check that required the odd item's text would contradict that label. A test reads adv-20 at test time and expects no code failures.
Heuristic implemented (`locks/cursed-object-checks.ts`): over uniquely resolved quotes, one quote must be a category quote (names a non-odd item, or has at least half its content words in `categoryRule`) and a different quote must be an outside quote (an exclusion marker such as "not", or the odd item's text). Checked on all 13 real cursed-object questions in eval/dev/questions and samples/questions: zero failures. adv-27 fails only `item-count`. The registry, run-checks.ts and CHECK_VERSION are unchanged (task 33.3).

## Checkpoint 34

| Check | Pass | Fail | Skipped | Notes |
| --- | --- | --- | --- | --- |
| tsc packages/core | clean | 0 | 0 | exit 0 |
| tsc apps/worker | clean | 0 | 0 | exit 0 |
| tsc apps/web | clean | 0 | 0 | exit 0 |
| pnpm lint (ESLint + structure) | pass | 0 | 0 | First run failed structure: generation-schema.test.ts was 311 lines. Moved the bound-threads and cursed-object tests to generation-schema-arms.test.ts; now passes |
| vitest packages/core | 1327 (161 files) | 0 | 0 | |
| vitest apps/worker | 241 (20 files) | 0 | 0 | |
| vitest apps/web | 1160 (140 files) | 2 | 0 | share-card-css.test.ts "is allowed in the copy file only"; style-guard.test.ts "reports no violations in any .css/.ts/.tsx file". Both come from the committed share-card files (HEAD 2a08b51), not Phase 5 |
| worker build | ok | 0 | 0 | dist/index.js 1.9mb |
| web e2e (--workers=2) | 175 | 0 | 1 | |

Cassette and constants: e2e-pipeline, e2e-cassette-digest, bone-ordering-e2e, bound-threads-e2e, cursed-object-e2e and human-heart tests all pass (6 files, 36 tests). CHECK_VERSION is 2026-11-27.4. DEFAULT_ALLOWED_LOCK_TYPES and ALLOWED_LOCK_TYPES are both ['rune-cipher', 'seance-board'].

Haunting polish: Open_Decision 4 findings (report-only audit, `outside-crypt-motion-audit.test.ts`):
- desk/desk-scene.css: `.desk-scene[data-push='true'] .desk-scene__stage` animation has no reduced-motion rule.
- dig/dig.css: `.cavern__mist` (90 s) and `.cavern__speck` (9 s) loop forever. They read as ambient loops, so they probably need to join the named allowlist, but each needs a `reduce` rule first. Not yet checked.
- descent/descent.css: `.descent--fade` animation has no reduced-motion rule.
- descent and start: no screen source reads `useLantern`.
Runtime note from the selector properties: a Skipped lock queues a return without a `ghostSpawned` notice, so no ghost rises on screen for it. This is by design: decision D3 in the room-runtime brief (skip settles the lock with no ghost visual and no penalty). Property 3 checks only that a ghost laid to rest belongs to a concept that had a ghost earlier.

## Checkpoint 36 (after task 35: combination-dial)

| Check | Pass | Fail | Skipped | Notes |
| --- | --- | --- | --- | --- |
| tsc packages/core | clean | 0 | 0 | exit 0 |
| tsc apps/worker | clean | 0 | 0 | exit 0 |
| tsc apps/web | clean | 0 | 0 | exit 0 |
| pnpm lint (ESLint + structure) | pass | 0 | 0 | First run: generation-prompt.test.ts (task 35.1) imported `zod` directly; changed to `import { z } from '../zod'`. Re-run passes |
| vitest packages/core | 1519 (175 files) | 0 | 0 | |
| vitest apps/worker | 255 (22 files) | 0 | 0 | |
| vitest apps/web | 1223 (153 files) | 0 | 0 | share-card-css and style-guard tests pass in this run |
| worker build | ok | 0 | 0 | dist/index.js 1.9mb |
| web e2e (--workers=2) | 175 | 0 | 1 | port 4173 had no listener |

Cassette and constants: e2e-pipeline, e2e-cassette-digest, bone-ordering-e2e, bound-threads-e2e, cursed-object-e2e, combination-dial-e2e and human-heart tests pass (7 files, 39 tests) with no digest edits. Only `checkVersion` changed in task 35.2 for human-heart-e2e, bone-ordering-e2e, bound-threads-e2e and cursed-object-e2e (2026-11-27.4 to 2026-11-27.5). combination-dial-e2e.json is new. The `--allowed-lock-types rune-cipher,seance-board` replay digest test in apps/worker cli.test.ts passes (12 tests in that file). CHECK_VERSION is 2026-11-27.5. DEFAULT_ALLOWED_LOCK_TYPES and ALLOWED_LOCK_TYPES are both ['rune-cipher', 'seance-board']; EVAL_ALLOWED_LOCK_TYPES and PHASE5_TEST_ALLOWED_LOCK_TYPES list all six. The registry has all 17 phase-5 Check_IDs implemented (bone-ordering 3, bound-threads 2, cursed-object 4, combination-dial 8).

Haunting polish, decisions after the integration push:
- Announcements: `usePersistedRoom` releases notices a render after the State, once the Event is written. `CryptFlow` had already handled that State and dropped them. `announce-step.ts` now announces late notices once, and has a unit test. The moment e2e asserts the sentences again.
- Due ghost: `drawn-ghosts.ts` keeps a due ghost drawn while its return is open (room or final door). `use-placed-ghosts.ts` holds a departed ghost for 400 ms so a late `ghostLaidToRest` still starts the fade. `crypt-run-view.tsx` now passes notices to the final door, where nothing animated before.
- Open_Decision 4 fixes, one commit each: desk push-in holds its end frame under reduced motion; the descent fade is clear at once under reduced motion; the dig mist and specks are named ambient loops (both already stop under reduced motion). The descent and start screens draw no atmosphere, and Lantern_Mode controls the overlay only, so they need no `useLantern`. The descent clips keep playing in Lantern_Mode by decision; reduced motion skips them. The audit now flags only screens that draw atmosphere without reading `useLantern`. It reports 0 findings.

Haunting polish checkpoint at f0e65bb (clean worktree, Node 22.23.5):
| run | passed | failed | skipped | notes |
| --- | --- | --- | --- | --- |
| vitest apps/web (--maxWorkers=50%) | 1340 (169 files) | 0 | 0 | |
| vitest packages/core (--maxWorkers=50%) | 1530 (177 files) | 0 | 0 | |
| web e2e chromium, firefox, pixel (--workers=2) | 235 | 0 | 1 | skip is crypt-hotspots "door too small for placed seals"; haunting-moments 24/24 (8 per project) |
Not yet written: haunting-axe.e2e.ts and haunting-input.e2e.ts (tasks 9.2, 9.3), and the per-moment screenshots of Checkpoint B. Still held: QuillMark and Lantern toggle in autopsy-view.tsx and final-door.tsx, and the title routed through DeskHub (Open_Decisions 1 and 2).

## Task 39.4 (open points, record only)
- Streaming a new room into a running game (Req 16.4, 22.10) remains deferred and unchanged by Phase 5.
- The combination dial's `reveal-digit` hint stays unreachable for now: the mapper always produces `hintEffect: null` and `narrowHint` rejects any non-`null` dial hint (tasks 35.5, 35.7).
- Test-support finding from 39.1: `buildManifest({ hintEffects: true })` in `packages/core/src/test-support/question-payloads.ts` still emits a `reveal-digit` hint for dial questions, which the schema rejects. Left as is; noted for a follow-up.
- Fixed: the fixture now gives combination-dial questions `hint: null` (hintEffect null), other types unchanged; `buildManifest({ hintEffects: true })` over all six types passes `CryptManifestSchema` (asserted in `manifest-schema-six-types.test.ts`, workaround removed).

## Task 39.5 (play panels in LOCK_PANELS, read-only check)
Read `apps/web/src/features/crypt/lock-panel-registry.ts` as it stands; last commit touching it: 96333fb "Lock types phase 2: register the four panels, payloadFor, panel announcer, unknown-type fallback, registry and art tests".
- Present: bone-ordering, bound-threads, cursed-object, combination-dial
- Missing: none
## Task 39.6 (allow-lists widened, per type)
Widened in this order, one type per edit, in both `DEFAULT_ALLOWED_LOCK_TYPES` (`packages/core/src/pipeline/generation-prompt.ts`) and `ALLOWED_LOCK_TYPES` (`apps/worker/src/config.ts`): bone-ordering, bound-threads, cursed-object, combination-dial. Widened: all four. Left out: none (every panel is present in `LOCK_PANELS`, see 39.5). Both lists now equal the six types in order: rune-cipher, seance-board, bone-ordering, bound-threads, cursed-object, combination-dial.
- Release_Status gating (Req 14.9, 23.5) stays in P6; no gating code was added.
- Tests that relied on the old two-type default now pass the explicit list `['rune-cipher', 'seance-board']`: the frozen two-type schema hash test (hash value unchanged), the bone-ordering, bound-threads, cursed-object and combination-dial "not offered by default" assertions, and the worker `HEART_SETTINGS` (pinned like `HUMAN_HEART_E2E_OPTIONS`). No cassette, digest or golden fixture was edited.
- The worker `cli.test.ts` replay test now replays dev-01 with all six types against the re-recorded cassette (run 2026-11-27-3, gpt-5.4-mini, temperature 0.2).

## Checkpoint 40 (Phase 5 final gates)
| Gate | Result |
| --- | --- |
| typecheck packages/core, apps/worker, apps/web | pass, pass, pass |
| `pnpm lint` | ESLint: 1 error left, in `apps/worker/src/provider/scratch-keywords.test.ts` (untracked scratch file, not touched). The one in `manifest-schema-six-types.test.ts` was fixed. Structure check run on its own: pass |
| vitest core | 181 files, 1579 tests passed, 0 failed, 0 skipped |
| vitest worker | 23 files, 255 tests passed, 0 failed, 0 skipped |
| vitest web | 167 files, 1329 tests passed, 0 failed, 0 skipped |
| worker build | pass |
| web e2e (`--workers=2`) | 229 passed, 0 failed, 7 skipped |

Acceptance, run 2026-11-27-3 (gpt-5.4-mini, temperature 0.2, check version 2026-11-27.5, six types, policy promoteAlternates+dedupeAnswers). 12 of 12 dev notes published a crypt. 203 live and 44 replayed calls. Spent $0.372210 of the $2.00 cap.
| Lock type | Candidates | Code-check rejected (Check_IDs) | Review rejected (reasons) | Accepted | Placed as lead |
| --- | --- | --- | --- | --- | --- |
| rune-cipher | 83 | 13 (negative-question 7, answer-leak-in-prompt 5, quote-too-long 2, rune-needs-one-blank 1) | 5 (answer-mismatch 5) | 65 | 12 |
| seance-board | 35 | 1 (quote-not-found 1) | 5 (label-mismatch 4, unknown-label 1) | 29 | 9 |
| bone-ordering | 13 | 1 (no-explicit-sequence-marker-in-quotes 1) | 0 | 12 | 9 |
| bound-threads | 4 | 1 (not-one-to-one 1) | 0 | 3 | 3 |
| cursed-object | 7 | 3 (needs-category-and-outside-quotes 2, negative-question 2) | 0 | 4 | 4 |
| combination-dial | 30 | 10 (number-not-in-quote 10; quote-not-found 1) | 1 (answer-mismatch 1) | 19 | 7 |

The result file records no wrong-accepted or correct-rejected counts against gold labels, no schema-rejection count and no time to first playable room. Per-note stage timings summed: p50 10.4 s, p90 14.3 s. Replay of the new cassettes (both policies, six types) reproduces these per-type counts and writes nothing under eval/results.

## Gemini fallback provider (record only)
- Added `PROVIDER=gemini` as a manual fallback (`apps/worker/src/provider/gemini-provider.ts`, `generateContent` v1 over REST). OpenAI stays the default; there is no automatic failover.
- Cassette provenance is the folder path: Gemini cassettes go to `cassettes/dev-gemini/<model-id>/`, OpenAI ones stay in `cassettes/dev/`, and replay reads only its own folder. Possible follow-up, not planned: an optional `producer: { provider, modelId }` field in the cassette file schema (`packages/core/src/cassette/types.ts`). Left out on purpose to avoid core churn now.

## Known gap: failed calls are billed but not charged to the budget
- `callWithBudget` (`packages/core/src/budget/call-with-budget.ts`) reserves the worst case before every call. On success it reconciles the reservation to the actual cost; on any failure it releases the reservation, so the ledger records $0 for that call.
- Some failures still cost money at the provider: a reply cut off at the output limit (OpenAI `finish_reason: length`, Gemini `MAX_TOKENS`), a filtered or blocked reply that produced tokens, a reply that is not valid JSON, and possibly an attempt that timed out after the provider started generating.
- Effect: actual spend can exceed what the ledger and the eval result files report, for both providers. Each such call costs at most its worst-case reservation, and the number of calls per job is bounded, so the overrun is bounded, but it is not zero.
- Not measured: no run so far counts how many calls failed after being billed, so there is no dollar figure for the gap yet.
- Not fixed this round. A fix needs a provider-agnostic core change: let a `ProviderFailure` carry the usage it reported, and reconcile instead of release when usage is present.

## Task 41.2: Phase 6 baseline

| Check | Result | Notes |
| --- | --- | --- |
| core typecheck | Pass | |
| worker typecheck | FAIL | 2 pre-existing errors (TS4104) in `apps/worker/src/provider/gemini-provider.test.ts` lines 184-185. Not Phase 6. |
| lint | Pass | |
| core vitest | Pass | 182 files / 1584 tests |
| worker vitest | Pass | 26 files / 316 tests |
| worker build | Pass | `pnpm --filter ./apps/worker build` matched no project, so `pnpm build` inside `apps/worker` was used. The correct filter is `--filter @escape-the-crypt/worker`. |

## Task 41.1 findings

1. `LOCK_TYPES` is not exported from the core `index.ts`; it lives in `types.ts:57`.
2. `ProviderStage` is `'concept-extraction' | 'generation' | 'review'`. `StageHandlers` in `orchestrator-fixtures.ts` is exhaustive. `PROVIDER_STAGES` and `TimedStage` in `run-metadata.ts` need the new stage.
3. `PipelineOptions` extends `GenerationOptions` (`orchestrator.ts:56`).
4. `CandidateResult` in `candidate-outcomes.ts` needs `'conflict-rejected'`.
5. `apps/worker/src/lock-type-flags.ts` does not exist yet; `start.ts` passes `ALLOWED_LOCK_TYPES` directly.

## Task 42.9: DISABLED_LOCK_TYPES
- `DISABLED_LOCK_TYPES` is an optional worker variable: a comma-separated list of Lock_Types the learner path will not ask for. Unset disables nothing.
- On Render, a change needs an environment edit and a restart. A restart loses the in-memory Jobs and resets the Interim_Ledger day counter (Requirement 28.8).
- If fewer than two lock types stay enabled, the worker refuses to start (decided D1).
- Samples and the evaluation CLI are unaffected.
- The flag only narrows. It is the operational samples-only switch for the learner path. It does not mark any type "released" or evaluated.
- Requirement 23 (evaluation-driven Release_Status) is deferred this round: no gold ratings exist, and the samples are too small for 10 rated questions per type.

## Task 43: checkpoint, release flags group

Vitest ran with `--maxWorkers=50%`. No e2e suite was run.

| Check | Result | Notes |
| --- | --- | --- |
| core typecheck | Pass | |
| worker typecheck | FAIL (8 errors) | All in `evaluation/export-ratings.ts` and `evaluation/ratings-csv.ts` (another chat's untracked work). The earlier TS4104 in `gemini-provider.test.ts` no longer appears. |
| web typecheck | Pass | |
| lint: ESLint | FAIL (4 errors) | All in `evaluation/export-ratings.ts` and `evaluation/import-ratings.ts` (another chat). Two Phase 6 errors (unused `lockTypeEntryArb`, unused `_entry`) were fixed here. |
| lint: structure check (run on its own, because `eslint && structure` stops at the first failure) | Pass | Two Phase 6 test files had dotted names; renamed to `lock-type-flags-property.test.ts` and `lock-type-flags-boundary.test.ts`. |
| core vitest | 1 fail | 183 files passed, 1 failed; 1588 tests passed, 1 failed, 0 skipped. The failure is `cassette/no-eval-results-writes.test.ts`, which flags `evaluation/export-ratings.ts` (another chat). |
| worker vitest | 1 fail | 28 files passed, 1 failed; 379 tests passed, 1 failed, 0 skipped. The failure is `config-provider.test.ts:39`: an exact `toEqual` on the Gemini config that now also holds `allowedLockTypes` and `disabledLockTypes` (a Phase 6 task 42.3 side effect). Not fixed: it is a Gemini provider test file. |
| web vitest | Pass | 171 files, 1360 tests, 0 skipped |
| worker build | Pass | `pnpm --filter @escape-the-crypt/worker build` |
| six cassette e2e tests | Pass | 6 files, 17 tests; no digest edits |
| cassette and contract diff | Empty | `git diff --stat -- packages/core/src/test-support/cassettes packages/core/src/test-support/contract` prints nothing; `job-completed.json` has no diff |
| files over 300 lines | None | Largest touched file: `orchestrator.ts`, 299 lines |

## Rater tooling and the holdout guard (record only)
- Added `eval export-ratings` and `eval import-ratings` to the evaluation CLI. Export writes one CSV row per accepted or rejected question of a result file (lock type, prompt, answer key, options, cited quotes, rejection reason) with blank rater, verdict and comment columns; `--blind` drops the outcome columns and shuffles. Import reads one or two filled CSVs and writes a new `<result>-rated.json`: Wrong_Accepted and Correct_Rejected per lock type for each rater and for the questions both rated alike, agreement, Cohen's kappa, and every disagreement listed. The original result file is never changed.
- No real ratings exist yet. The numbers in the tests come from fixture CSVs, so the result files still carry no Wrong_Accepted or Correct_Rejected figure.
- Limits. The result file does not link a candidate to its cassette entry, so export matches generation replies to concepts by order and refuses any note whose counts or lock types do not line up (a retried call, a re-recorded cassette). "Unsure" is never counted as wrong or as correct; a separate worst-case rate counts it against the pipeline. Rater CSVs hold question text, so `eval/results/*.csv` is git-ignored.
- `eval holdout` is the only way to run the final test set. It refuses when the results folder already holds a holdout result or `ledger-holdout.json`, or without `--confirm-final-run`. It has not been run.
- Deliberate guard change: `apps/worker/src/boundary.test.ts` used to forbid any mention of the holdout folder path. It now allows exactly one file, `evaluation/paths.ts`, and `holdout-isolation.test.ts` checks that no other mode reads that folder. The holdout notes are assumed to sit in a `notes` subfolder, like the dev set; this is unconfirmed.
- The result file's `set` field is now `dev` or `holdout`, and an optional `ratings` section was added; older result files still parse.

Lock types phase 3 checkpoint (samples), clean worktree at 23f7c0e, Node 22.23.5:
| run | passed | failed | skipped | notes |
| --- | --- | --- | --- | --- |
| lint, typecheck | ok | 0 | 0 | |
| vitest packages/core (--maxWorkers=50%) | 1628 (186 files) | 0 | 1 todo | todo: human-heart places all six types, waits for a decision |
| vitest apps/web (--maxWorkers=50%) | 1364 (172 files) | 0 | 0 | |
| web e2e chromium, firefox, pixel (--workers=2) | 262 | 0 | 1 | skip is crypt-hotspots "door too small for placed seals"; sample-escape 9/9 (3 samples x 3 projects, keyboard only) |
Samples: https and printing-press each place all six lock types across two rooms and a three-seal final door, built through the core mapper. human-heart is unchanged (rune cipher and séance board only): widening it changes the final-door seal count or the room count that tests under apps/web/src/state pin. https.json gained one rune cipher question (hs-q10), so the Phase 1 dataset counts are now 57 questions and 27 rune ciphers.
Resume: a saved https or printing-press run still returns `record-unreadable` until `restoreRun` in apps/web/src/state/storage picks the sample from the manifest ID (needs the other machine; see the phase 3 report).

## Task 44.20: golden contract fixture, owner step pending
- State: `apps/worker/src/http/job-contract.test.ts` run without `UPDATE_CONTRACT` passes (6 of 6). `packages/core/src/test-support/contract/job-completed.json` is unmodified (`git status` shows no entry for it). No agent regenerated it (D14).
- `git pull --rebase` was refused because the working tree holds uncommitted work. `git fetch` then showed no commits on `origin/main` beyond `HEAD` (`git log HEAD..origin/main` is empty), so there was nothing to rebase.
- The test does not cover `?notices=1` today. The fixture has `contractVersion`, `notesText`, `response` and `running`. Running the update command alone changes nothing, because the test never produces a notices case. **The owner must first add the case to the test (draft below, not applied), then run the update.**
- Expected diff the owner will see in `job-completed.json`: one new top-level key, `withNotices`, holding a completed body requested with `?notices=1`. `contractVersion`, `notesText`, `response` and `running` stay exactly as they are. Whether to bump `contractVersion` from 2 is the owner's call; the field is additive and optional, so the draft leaves it at 2.
- Shape, from `packages/core/src/job-api/job-response-schema.ts` (strict objects): `bundle.notices = { excluded: ExcludedConcept[], sufficiency: SufficiencyNotice | null }`. `ExcludedConcept` is `{ conceptId, conceptTitle, source: 'code' | 'model', passages: [Passage, Passage] }` and `Passage` is `{ chunkId, quote }`. `sufficiency` is nullable, not optional: when there is no sufficiency notice the server sends `"sufficiency": null`, and the key is present. The whole `notices` key is absent when the client did not ask or the job has none (`routes-jobs.ts`, `jobBody`).
- Example of the new case (the `manifest`, `content` and `unplacedAccepted` values are the same as in `response`, abbreviated here):

```json
"withNotices": {
  "request": "GET /jobs/:id?notices=1",
  "response": {
    "jobId": "job-contract-1",
    "status": "completed",
    "bundle": {
      "manifest": { "...": "same as response.bundle.manifest" },
      "content": { "...": "same as response.bundle.content" },
      "unplacedAccepted": [],
      "notices": {
        "excluded": [
          {
            "conceptId": "c1",
            "conceptTitle": "Valves",
            "source": "code",
            "passages": [
              { "chunkId": "k1", "quote": "one" },
              { "chunkId": "k2", "quote": "two" }
            ]
          }
        ],
        "sufficiency": null
      }
    }
  }
}
```

  The `unplacedAccepted` value is whatever the recorded heart run yields; copy it from `response`. The chunk ids and quotes above are placeholders from `server-notices.test.ts`; the owner may prefer real heart-notes chunk ids and quotes so the web's quote check can resolve them.
- Owner command (the package is `@escape-the-crypt/worker`; the test writes the fixture only when `UPDATE_CONTRACT=1` or the file is missing):

```
UPDATE_CONTRACT=1 pnpm --filter ./apps/worker exec vitest --run job-contract
```

  Equivalent: `pnpm --filter @escape-the-crypt/worker exec vitest --run job-contract` with the same variable set. On PowerShell: `$env:UPDATE_CONTRACT='1'; pnpm --filter ./apps/worker exec vitest --run job-contract; Remove-Item Env:UPDATE_CONTRACT`. Then review the diff, commit.
- Draft test addition (NOT applied). It goes in `job-contract.test.ts`, in the first test, after `gate.release()` and before `const golden`. It needs `import { runRoomPipeline, type PipelineResult } from '@escape-the-crypt/core';` (extend the existing core import) and `import type { RunPipeline } from './job-runner';`:

```ts
    // Notices (Phase 6): a completed body for a client that asks with ?notices=1.
    const NOTICES: NonNullable<PipelineResult['notices']> = {
      excluded: [
        {
          conceptId: 'c1',
          conceptTitle: 'Valves',
          source: 'code',
          passages: [
            { chunkId: 'k1', quote: 'one' },
            { chunkId: 'k2', quote: 'two' },
          ],
        },
      ],
      sufficiency: null,
    };
    const withNotices: RunPipeline = async (notes, options) => {
      const result = await runRoomPipeline(notes, options);
      return result.ok ? { ok: true, value: { ...result.value, notices: NOTICES } } : result;
    };
    const noticing = await startHarness({ runPipeline: withNotices });
    const noticingId = idOf(await noticing.post(heartBody));
    await noticing.waitDone(noticingId);
    const noticingRes = await noticing.request(`/jobs/${noticingId}?notices=1`, { headers: { 'X-Session-Token': TOKEN } });
    const noticed = parseStatus(noticingRes);
    expect(noticed?.status).toBe('completed');
    // ...and in `golden`, after `running`:
    //   withNotices: { request: 'GET /jobs/:id?notices=1', response: { ...noticed, jobId: FIXTURE_JOB_ID } },
```

  The test must compare the new case against the committed file the same way the existing two are compared (the final `toEqual` already covers the whole `golden` object). Also update the comment above `FIXTURE_PATH` only if the owner wants to mention the new case. The web's contract test should then read `withNotices` and parse it with the strict schema.
- This task stops here. The owner step is pending; nothing past it was done.

## Task 44.21: `CHECK_VERSION` unchanged in Phase 6
- `CHECK_VERSION` is `'2026-11-27.5'` in `packages/core/src/checks/registry.ts:4`, unchanged.
- `git status` and `git diff` over `packages/core/src/checks/` show no change. Over `packages/core/src/locks/` they show only: `lock-types.test.ts` (modified, 1 line), and the new `answer-statement.ts` and `answer-statement.test.ts`. None of the six per-type files (`rune-cipher`, `seance-board`, `bone-ordering`, `bound-threads`, `cursed-object`, `combination-dial`) changed. The last commits touching `checks/` or `locks/` are from before Phase 6.
- The only `checkVersion` lines in the uncommitted diff are two removed `checkVersion: CHECK_VERSION,` lines in pipeline files outside `checks/` and `locks/`; the constant's value did not change. No cassette file was touched by this task, so no bump and no cassette edit were needed.

## Task 44.20: contract change (deliberate), contractVersion stays 2
- New optional `notices` object in the completed bundle, sent only behind `?notices=1`. `contractVersion` stays 2 because the field is additive and optional behind a query: old clients never see it, and the web test (`apps/web/src/features/generate/job-contract.test.tsx` line 94) pins 2. The user decided this.
- Third fixture case in `packages/core/src/test-support/contract/job-completed.json`, top-level key `notices` (the 44.20 note above suggested `withNotices`; the key actually written is `notices`, with `request: "GET /jobs/:id?notices=1"`). Its response is the real worker body for the heart notes with one excluded concept, "Time for the Moon to orbit Earth" (source `model`, `conceptId` `concept-1`), and the two passages from adv-18 over `eval/adversarial/notes/adv-01-moon.txt`: `chk_21c60b15f118_3` "The Moon takes about 27 days to orbit Earth." (paragraph 4) and `chk_21c60b15f118_6` "One orbit of the Moon around Earth takes about 35 days." (paragraph 7).
- How the content is real: the ids and quotes were printed from a run of core's `captureConflictE2e()` (the real pipeline over the adv-18 cassette scenario) and pasted into `ADV18_NOTICES` in `apps/worker/src/http/job-contract.test.ts`. The case is built like the others: the real worker server answers `GET /jobs/:id?notices=1` for a job whose pipeline is the recorded heart pipeline with those notices attached (same wrapper as `server-notices.test.ts`). The bundle's rooms are therefore the heart crypt, not the moon crypt; only the notice is from adv-18.
- Commands: `$env:UPDATE_CONTRACT='1'; pnpm --filter @escape-the-crypt/worker exec vitest --run job-contract --maxWorkers=50%; Remove-Item Env:UPDATE_CONTRACT` (once), then the same without the variable (6 passed). Web check, read-only: `pnpm exec vitest run src/features/generate/job-contract.test.tsx --maxWorkers=50%` in `apps/web` (3 passed).
- Diff summary for `job-completed.json`: 253 insertions, 0 deletions, one hunk at line 245 (the new `notices` key at the end). `contractVersion` unchanged at 2; `response` and `running` untouched.
- Also in this task: `conflict-stage.test.ts` gained a call-order test (the first provisional `assemble` call already lacks the code-excluded concepts, so the code scan ran first). `Passage.quote` stays `string` in `conflict-stage.ts`: the schema's non-empty rule would need a branded type, which ripples through `conflict-code.ts` and `conflict-report.ts`.
- Resolved: done by the agent with the user's authorisation
## Checkpoint 45: conflict check group (full table, including e2e)
Run on 2026-11-28 over the working tree. HEAD was f0d39cb at the start; during the checkpoint, other chats pushed 7f0110d, c0786b5 and aa871c2, which were pulled with `--autostash`. Commands were run with `--maxWorkers=50%` (Vitest) and `--workers=2` (Playwright). Port 4173 was free before e2e.

| Check | Result |
|---|---|
| `tsc --noEmit` packages/core | pass |
| `tsc --noEmit` apps/worker | pass (re-run after aa871c2: pass) |
| `tsc --noEmit` apps/web | pass |
| `pnpm lint` (ESLint + structure) | first run: ESLint fail, 2 errors (`_c`, `_n` unused) in `apps/worker/src/evaluation/result-file.test.ts` (Phase 6, fixed); structure check run alone: passed. After the fix: pass |
| vitest packages/core | first run: 1 failed / 1690 passed. `no-eval-results-writes.test.ts` flagged the literal results-folder path in a test title in `result-file.test.ts` (Phase 6, title reworded). After: 198 files, 1691 passed, 0 failed, 0 skipped |
| vitest apps/worker | 37 files, 447 passed, 0 failed, 0 skipped; after aa871c2: 38 files, 465 passed |
| vitest apps/web | 172 files, 1364 passed, 0 failed, 0 skipped |
| worker build | pass (`dist/index.js` 1.9 MB) |
| e2e (`--workers=2`) | full run: 253 passed, 9 failed, 1 skipped. Eight failures were `net::ERR_CONNECTION_REFUSED` at localhost:4173 (the preview server dropped mid-run); one was a 30 s wait for `descent-gate` (most likely `judge-access.e2e.ts`; the log was not kept to confirm). `--last-failed` re-run: 9 passed, 0 failed. None of the failing specs are Phase 6 files. |

- Cassette e2e (`e2e-pipeline`, `bone-ordering-e2e`, `bound-threads-e2e`, `combination-dial-e2e`, `cursed-object-e2e`, `e2e-cassette-digest`, `conflict-check-e2e`): 7 files, 26 passed. No digest or test edits. `git diff --stat` over `test-support/cassettes` is empty; the only new file is the untracked `conflict-check-e2e.json`.
- `git diff --numstat` over `test-support/contract`: `job-completed.json` 253 insertions, 0 deletions (the additive 44.20 `notices` case only). Not regenerated in this checkpoint.
- `CHECK_VERSION` is `'2026-11-27.5'` (`packages/core/src/checks/registry.ts:4`).
- Structure check passed: every source file is within the limit. The longest Phase 6 source files are `orchestrator.ts` (296 lines), `copy-banned-words.test.ts` (280), `cli.test.ts` (268), `boundary.test.ts` (255) and `conflict-stage.test.ts` (253).
- Paid re-record with `--conflict-check on`: the command was given to the user and not run.
Decision (lock types phase 3): human-heart stays the two-type starter (rune cipher and séance board), not widened. Widening it changed the room count or the final-door seal count that tests under apps/web/src/state pin, and those tests belong to the other machine. https and printing-press each place all six lock types. The `restoreRun` and `import-run.ts` change that lets a saved https or printing-press run resume goes to the Default chat on this machine.

Lock types phase 4 checkpoint (per-type e2e, axe, skip and challenge), clean worktree at b4fe4d1, Node 22.23.5:
| run | passed | failed | skipped | notes |
| --- | --- | --- | --- | --- |
| lint, typecheck | ok | 0 | 0 | |
| vitest packages/core (--maxWorkers=50%) | 1735 (200 files) | 0 | 0 | |
| vitest apps/web (--maxWorkers=50%) | 1368 (172 files) | 0 | 0 | |
| web e2e chromium, firefox, pixel (--workers=2) | 309 | 0 | 2 | skips: crypt-hotspots "door too small for placed seals"; lock-types-axe "combination dial, a number typed" on Firefox only |
New e2e files, 57 tests: lock-types (5 tests x 3 projects, keyboard on desktop with Alt+Arrow for bones, taps and a 44 by 44 px check on every control on pixel), lock-types-axe (5 tests x 3 projects, each panel fresh, with a hint applied and part way through an answer), sample-escape (3 samples x 3), sample-settle (3 samples x skip and challenge x 3). 56 pass, 1 skip, 0 flaky.
Bug found by the axe run and fixed: the bone ordering, bound threads and cursed object panels read the applied hint once, when they mounted, so a hint used after the panel opened showed nothing and (for bone ordering) made the answer invalid at the judge. They now apply the hint at render time (applyBoneHint, applyThreadHint, applyRemoveHint), announce it once, and have mid-answer property tests and a panel test that fails if the hint is ignored.
Firefox: Playwright's Firefox build crashes the page when a text input and an axe scan are used on the same page, in either order. The existing rune cipher input does the same, so it is not specific to the dial. Playwright runs a fallback build on this OS. The typed-entry axe state is skipped on Firefox and scanned on chromium and pixel.
Finding while closing lock types task 5 (not fixed here: schema and judge belong to the other machine): `narrowHint` accepts a bound-threads `tie-thread` hint naming a key pair in either order, but the judge looks for the hint pair as [left, right]. A hint written [right, left] passes validation and then every answer, the correct one too, is judged invalid. The mapper always writes [left, right], so generated and sample crypts are safe; an imported crypt file is untrusted input. Fix `narrowHint` to require [left, right], or compare the pair unordered in the judge. `manifest-hints-answer-safety.test.ts` records it as an expected failure (`it.fails`); remove `.fails` once fixed.

Haunting polish, the decisions after the integration push:
- Open_Decision 1 (title through DeskHub) was already true: `/` is drawn by FrontOfHouse inside CryptFlow's one LanternProvider, and the desk, notes, dig, room, final door, escape view and Autopsy all carry the toggle. `haunting-lantern.e2e.ts` shows one stored value (`escape-the-crypt:lantern`) read and written from the title and from the crypt, nothing written for a default, and Lantern mode on by default under reduced motion on every screen.
- Open_Decision 2: the quill and a Lantern toggle sit beside the Autopsy heading; the escape view has a toggle. Two escape-view tests asserted exactly one button; they now count buttons other than the toggle and assert the toggle once, since a display setting is not a game control. On the parchment the pressed toggle is ink with a second ring (a shape as well as a colour), never gold.
- Found by looking at the pictures: the Autopsy outcome counts ran into their labels ("First-try correct0", "Review due2"); the counts section had never had a stylesheet. Fixed on the parchment: one row per outcome, label left, count right.
- Found by looking at the pictures and NOT fixed (the seal layout is existing code outside this spec): on the final door the seals sit in a tight column and the wrapped "Not yet answered" labels run into the next seal's ring, which cuts through the word "answered". The status text is the non-colour cue for each seal. Picture: `docs/screenshots/haunting/final-door-seals-overlap.jpg` (2x). Options: shorter label text beside the ring, wider seal spacing in `seal-layout.ts`, or the label shown only on hover and focus with the status kept in the accessible name.
- Pictures, one per moment with motion allowed and with reduced motion, in `docs/screenshots/haunting/` (chromium, opt in with `HAUNTING_SCREENSHOTS=1 pnpm exec playwright test e2e/haunting-shots.e2e.ts --project=chromium`): `candle-lit-motion.jpg` and `candle-lit-reduced.jpg` (cropped around the flame at 2x; motion is about 250 ms into the 500 ms flare, with the overlay drawn, reduced is the steady flame in Lantern mode), `ghost-rises-motion.jpg` and `-reduced.jpg`, `ghost-laid-to-rest-motion.jpg` (mid-fade, spirit candle lit) and `-reduced.jpg`, `autopsy-opens-motion.jpg` (mid-fade, quill part drawn) and `-reduced.jpg` (finished stroke, toggle pressed). The motion frames are approximate: they are taken about 250 ms after the moment starts.

Haunting polish checkpoint (decision 2, tasks 9.2, 9.3, 11.1 to 11.3), clean worktree at f270255, Node 22.23.5:
| run | passed | failed | skipped | notes |
| --- | --- | --- | --- | --- |
| lint, typecheck | ok | 0 | 0 | |
| vitest packages/core (--maxWorkers=50%) | 1743 (202 files) | 0 | 1 expected fail | the bound-threads reversed-pair gap, recorded earlier |
| vitest apps/web (--maxWorkers=50%) | 1436 (178 files) | 0 | 0 | |
| web e2e chromium, firefox, pixel (--workers=2) | 368 | 1 | 2 | skips: crypt-hotspots "door too small for placed seals"; lock-types-axe "combination dial, a number typed" on Firefox only |
The one e2e failure is `import-crypt.e2e.ts` "importing the same file twice says it is a duplicate and changes nothing", Firefox only, not part of this work. It is flaky at the commit before mine too: 1 failure in 20 runs at 9b475f0, 3 in 20 at f270255 (a difference that 20 runs cannot tell apart). The test reads the book card text right after the import, before the "Continue your crypt" and "Start again" buttons have rendered, so `before` and `after` differ. Fix in that test: wait for the buttons before reading `before`. Not edited here (the import work belongs to the Default chat).
New e2e files, 42 tests, all passing: haunting-lantern (3 tests x 3 projects), haunting-axe (6 x 3), haunting-input (5 x 3). `haunting-shots.e2e.ts` defines no tests unless HAUNTING_SCREENSHOTS=1.

Phase 6 checkpoint 47 (sufficiency group), HEAD 6b25e79 plus the uncommitted Phase 6 work, Node 22:
| run | passed | failed | skipped | notes |
| --- | --- | --- | --- | --- |
| typecheck packages/core, apps/worker, apps/web | ok | 0 | 0 | |
| pnpm lint (ESLint + structure check) | ok | 0 | 0 | structure check passed, no file over 300 lines |
| vitest packages/core (--maxWorkers=50%) | 1768 (206 files) | 0 | 0 | plus 1 expected fail (the recorded reversed-pair gap) |
| vitest apps/worker (--maxWorkers=50%) | 475 (39 files) | 0 | 0 | includes the dev-cassette replay digest tests in cli.test.ts |
| vitest apps/web (--maxWorkers=50%) | 1368 (172 files) | 0 | 0 | |
| worker build | ok | 0 | 0 | |
| web e2e chromium, firefox, pixel (--workers=2) | 309 | 0 | 2 | port 4173 was free; no 30 s timeout and no connection refused, so no `--last-failed` re-run |
Checks: the cassette e2e tests (e2e-pipeline, e2e-cassette-digest, bone-ordering, bound-threads, combination-dial, cursed-object, conflict-check-e2e) pass with no digest edit and no cassette file modified. job-completed.json has no diff. CHECK_VERSION is '2026-11-27.5'. DEFAULT_ALLOWED_LOCK_TYPES and ALLOWED_LOCK_TYPES are the six. Sufficiency is on in apps/worker/src/start.ts and false in the five cassette fixtures and HEART_SETTINGS. Task 46.8 stays open until the free replay distribution is run in the user's shell.
Open product gap (found in 46.7, not fixed): when a conflict exclusion leaves no buildable room, `runConflictStage` returns the `empty-room` assembly error as it is, and `runAssemblyPhase` returns it before the stage counts are merged. The learner gets the generic not-enough-material failure with no conflict notice, and the run metadata has no conflict counts.
## Checks from the crypt-keeper review (2026-11-28, written by hand outside Kiro)

The crypt-keeper agent's review of the six-type dev run (`eval/results/2026-11-27-3.json`) led to three Code_Check changes. `CHECK_VERSION` is now `2026-11-28.1`; only the `checkVersion` field changed in the six synthetic cassettes.
- `units-reveal-number` (combination dial): units are shown beside the dial, so they must not contain a digit. Caught dev-04 concept 5 alternate (answer 20, units "July 20").
- `steps-listed-in-prompt` (bone ordering): rejects a prompt that names two or more steps in key order. No dev question trips it today; it closes the gap the agent named (`answer-leak-in-prompt` covered rune cipher only).
- Cursed-object negative-question exemption widened from "which one/of these … not" to "which … not", so odd-one-out prompts such as "Which item is not…" are no longer rejected.
- Rejected suggestion: a code check that a contradicted séance option must not cite the supported option's quote. It would reject good questions: one sentence ("The heart has four chambers") legitimately supports "four" and contradicts "three". The agent's remaining séance cases are judgement calls left to blind review.
- Free replay over the recorded dev cassettes (conflict check on): `units-reveal-number` removes 1 accepted question. dev-04 then fails in replay with `conflict-check-failed`, because its room changed and the recorded conflict-check call no longer matches (a replay artefact; a live run makes a new call).

## Task 46.8: sufficiency floor checked on the dev replay (outside Kiro)

Free replay of the conflict-check dev cassettes with `--sufficiency off` (all six lock types, conflict check on) gives `sourceWords` for all 92 extracted concepts: min 13, p10 30, p50 50, p90 88, max 95. The smallest accepted concept has 13 source words and the smallest placed one 15. A floor of 12 drops none; 15 would drop 2 accepted concepts, 20 would drop 3 and 30 would drop 7. `MIN_CONCEPT_SOURCE_WORDS` stays 12. Caveat: the dev set has no thin note, so the floor has not yet been seen rejecting a real thin concept; the holdout run is the next evidence.

## Known gap: a conflict that leaves no buildable room (Requirement 18.4)

When conflict exclusions leave no room that can be assembled, the run ends with the generic not-enough-material failure and the exclusion notice is not carried on the failure. The learner sees an honest failure but not the reason. Fixing it needs an optional notice on the failure body across core, worker, web client and UI; it is left for after the submission because the case needs many contradictions in one short note.

## Costume overhaul Step 7: sample lengths

On the desk, The Human Heart is Short (2 rooms), HTTPS is Standard (3), and Printing Press is Long (4). Each room has two locks; Printing Press room 4 reuses Burial chamber art. The shelf shows each length and new runs store it without changing their difficulty choices. Expanded samples use new manifest IDs so original saved runs and exported copies continue to resolve their original layouts and citations. The unnamed notes-book practice run is unchanged.

## 2026-11-30: R0 + F0 foundations

Touch-only devices get a static notice before the playable app loads; narrow desktop windows scroll a 1024px stage. The desk and crypt use desktop art only, and the Pixel test project is retired. Cached art-set validation keeps the shipped front-view desk and other fallbacks in use. The optional Autopsy renderer saves before rolling up or replaying, while the existing Autopsy remains the default. One SoundProvider handles gesture unlock and the saved preference; missing cues are silent and gameplay cue wiring comes later.

## R1: Crypt shell

Rooms, the final door and escape share the full-width stage. The stone HUD shows room position, settled lock progress (including solved and challenged locks), returning concepts and hint candles. The Menu is reachable in rooms, close-ups, at the door, on escape and in the Autopsy; it reports save state and uses the existing sound preference. Returning flushes progress without leaving the saved run, while Autopsy replay preserves the escaped run and starts a fresh one. Close-ups display a drawn poster until closed art loads, then keep the closed art until solved art is ready.

R1 CI correction: the exact-copy regression test now expects the documented "Replay this crypt" label. The earlier local core run predated the label change; check the committed tree before delivering future patches.

## R2: Question panel

The close-up and scrolling parchment use equal-width desktop columns. Answers have full-row targets with compact radio indicators; Submit, Hint, Skip, Challenge and one Close follow the answers. Evidence replaces the question in the same parchment. A skipped lock shows a broken seal without gaining a candle or light pass, and a challenge labels the replacement "Question withdrawn".

Keyboard-ingest CI correction: the E2E test waits for the Back to the desk link before pressing Tab because navigation can finish before the app renders. The test still checks the real keyboard order and focus.

## F1: Landing

The title reveals three stained-parchment lore lines over the existing video or poster. A localized storm uses title window decals first, then aligned desk decals or drawn effects. It rolls a figure on roughly one in three strikes; reduced motion uses a slow glow and figure fade instead of flashes or candle shudder. The title sets its own ambience and timed storm cues through the persisted Sound control. Returning visitors and direct ingest still bypass the intro; the desk-top transition stays with F2.

F1 CI correction: title decals load with image GET requests instead of HEAD probes, preserving the sample journey's same-origin, GET-only guarantee. Missing or undecodable decals still fall back to desk art and then drawn effects.

## F2: Top-down desk

The title plays the top-down desk clip, with a crossfade when motion media is unavailable. The desk uses the four layered props, normalized tags and a separate Enter arrow. The book, chest and letter use the shipped open-state frames and their scene placements; missing open art leaves parchment controls, and an incomplete base set leaves the legacy desk. The arrow shows the sample chest when there is no resumable run; otherwise it resumes through the tilt and desk descent. Saved spines keep their actions, and finished runs can reopen the existing Autopsy without starting a run. Art validation stays same-origin and GET-only.

F2 CI correction: measure the run-settings rows with the DOM rectangle. Firefox reported a slightly smaller Playwright bounding box for a 44 px row; the test still requires at least 44 px without rounding.

## R3: Rooms

The sample, room, first wrong answer, final recall and escaped beats get dismissible parchment cards and polite announcements. Cards leave focus on gameplay and wait for open question or evidence panels. Unused stations are decorative sealed layers, with a dimmed layer and drawn padlock when art is missing. A freshly cleared room drops its loaded chains before revealing the door and exit. Reduced motion opens it immediately; missing chains keep the existing crossfade.

## R4: Ghosts

Ghosts wait for the evidence and first-wrong chapter to close before the edge shimmer, sweep and candle gutter. Up to five drift across safe spans of the room's haunt lane, falling back to anchors without scene placement and to drawn ghosts without sprites. The Menu lists returning concepts. A due return inhabits a matching sealed station or a ghost anchor and opens the existing return question. A correct return leaves a cold spirit candle. Reduced motion keeps the ghosts still; optional audio uses the existing sound provider.

R4 CI correction: the upload accessibility test waits for the paste and PDF controls, not the wrapper whose absolutely positioned book pages leave it without height. Both top-down and fallback layouts run the same full-page axe checks.

## R5: Final door

The final recall chapter describes the tally scratches in real text. The sealed stage uses the validated dedicated scene, with closed last-room art and drawn wax as fallback. The HUD counts open seals, and its Menu stays clear of the right-hand seal column. Seals keep the existing question overlay and show broken wax after an answer, skip or challenge. Returning ghosts drift beside their seals and stay still with reduced motion. The opening clip and escape cue wait until the last seal is settled and any final evidence is dismissed; the escaped chapter leads to the existing Autopsy.

## R6 + F3: Autopsy scroll

The dawn desk presents a scroll with fixed rods and a scrollable parchment body. Outcomes are grouped in learning order, with room and final-door tallies kept separate and review passages drawn from the run's source. Challenged questions are counted even when an alternate replaces them; the share card still uses only public summary data. Roll it up, Escape, and Menu Return save before closing and return focus to Your crypts. Replay preserves the finished run; saved scrolls reopen read-only with Replay and Export. Missing art uses drawn rods, paper and a tied scroll, and reduced motion uses a fade instead of rolling or sliding.

## R7 + F4: Sound wiring and release QA

Scene loops crossfade over 1.5 seconds and pause while the tab is hidden. Accepted lock events drive their cues; existing chapter, room exit, ghost, seal and escape effects keep their timing. Both desk layouts share the 250 ms hover throttle, and the Sound control uses the same remembered setting in the title and Menu. A missing manifest or unlisted cue is silent.

The keyboard release pass runs from the title through the import letter and all the way to saving the Autopsy. It covers a 1024 × 640 CSS viewport and a 512 × 320 CSS proxy for 200% zoom. The letter and scroll have independent axe checks. The proxy does not replace native zoom. Production sound assets, audible mixing, a screen-reader run and a device frame-rate profile need separate manual verification. The Devpost text is a draft; nothing is published or tagged by this patch.

R7 CI correction: Ubuntu Firefox received the manifest after a trusted click in a visible tab, but its suspended Web Audio context never completed `resume()`. Cue playback now uses the existing HTML audio fallback while the context is not running, rather than waiting indefinitely. The scene and GET-only assertions are unchanged.

Release CI correction: pinned Ubuntu Firefox reproduced the conflict-notice failure: the shared live region announced the omitted topic once, then advanced to the room chapter before the two axe scans finished. The browser test now records live-region updates from before descent is skipped and checks that the notice appears exactly once, without requiring the transient text to remain after axe. Both axe scans, the disclosure checks, and keyboard coverage remain in place. No production behavior changed.

## Dec 2: Final steps, Step 1 (Landing)
The title intro now plays on every page load (D21). The old localStorage flag is gone. A sessionStorage mark set when the desk is reached (or on a direct `/ingest` link) lets returning to the desk in the same tab skip the title. A reload or a new tab plays it again, and blocked storage plays it too. "Skip intro" is unchanged.
The window storm runs on a new schedule. The first event comes 1.5 s after the title appears and always shows the figure. Later events come every 5–8 s, the figure shows on about half of them, and it never stays away for more than 2 events in a row. Full events (3 s: flicker, main flash, afterglow, second flash) alternate with short ones (1.6 s, one soft flash, peak opacity 0.11). Flash safety is unchanged: the peak stays below 0.15, there are no more than 3 pulses in a second, and reduced motion keeps the slow brighten and figure fade. Thunder plays 0.4–2 s after each event, `thunder-near` plus `figure-swell` on figure events and `thunder-far` otherwise. The design system and the master change list were updated to match.
The tagline "Every lock is a question from your notes, and every answer shows the passage that proves it." sits under the title (`LANDING_COPY.tagline`) and at the top of the README.
Tests: unit tests for the storm cover the 1.5 s first event with the figure, the 5–8 s gaps, the full/short alternation, the limit of 2 events without the figure, the figure share with a seeded random source, and the cue choice. The title e2e specs now expect the title again after a reload and in a new tab, and expect the desk on a same-tab return. The read-only axe spec opens tab 2 through `gotoDesk`, since a new tab now shows the title. Lint, typecheck and unit tests pass. The full e2e suite with 3 workers: 317 passed, 1 skipped, 1 failed. The failure was the Firefox desktop-notice spec, with "Page crashed"; it passed when re-run alone. Earlier runs at the default worker count had load timeouts in unrelated specs, and those specs passed on re-run.

## Dec 2: Final steps, Step 2 (Desk)
Leftovers from Step 1: the UTF-8 BOM and CRLF line endings are gone from `intro-seen.ts`, `title-storm.ts` and `title-storm.test.ts`, and the landing tagline now has `text-wrap: balance` so no word is left alone on its second line.
1. **Props visible.** `.desk-top__target` joins every `:not(:where(.room-hotspot, ...))` exclusion in `costume.css`, so the desk buttons keep their transparent background instead of picking up the brass button costume. A Playwright check confirms the four prop images are visible and each target has no background colour or image.
2. **The letter is "Read this first" (D15).** The import-letter prop now opens the letter. Unread, a wax seal is drawn over the art's seal with a soft glint every 6 s; it is the only animated attention-getter, and reduced motion turns the glint off. The letter opens full screen as a two-page spread: the scholar's note, the three lore lines and three how-it-works lines on the left, the stations guide on the right. `letter-open.webp` is the backdrop when it exists, and plain stone with parchment pages when it does not. "Fold the letter" or Escape folds it, focus returns to the prop, and the seal shows broken from then on. The read flag is in localStorage inside try/catch.
3. **One StationsGuide component, three modes** (`letter`, `before-descent`, `menu`). It lists the six stations from `packages/core/src/copy-stations.ts` (name, what it asks, lore line) with `art/locks/<type>/closed.webp`, or a drawn stand-in if the picture fails. Before a descent the heading is "Before you descend", this crypt's stations are bright and the rest dim (and labelled "Not in this crypt", so the difference is also in words), with a "Begin" seal and the "Don't show this before every crypt" tick (localStorage, try/catch). Focus starts on the heading; Escape closes the letter and the Menu sheet, and does not skip the descent step (that one has "Back to the desk").
4. **The guide before every descent (D16).** A sample scroll, the Continue button on a saved crypt and the Enter arrow all go through the guide, with the card line ("The human heart · Short · 2 rooms, 6 locks", counted from the crypt's manifest) under the heading. Begin starts `desk-top-tilt` then `descent-desk` and `descent` from the desk. With the tick set, the guide is skipped and stays in the letter and the Menu. The notes-book sample link goes through the guide too, with the plain `clips` descent. The "Your notes" path is Step 3.
5. **Import moved (D15).** The desk has no Import prop. "Import a crypt" is in the Menu on the desk and in the crypt, and a plaque in the Your crypts panel. The desk now has a Menu (Stations guide, Import a crypt, Sound); the crypt Menu gained the same two entries.
6. **Sample chest.** Each scroll keeps its slot from `scene.json` and gets the one-line tag ("The human heart · Short"). The slot width is now also capped by window height, so the three scrolls never touch at 1024×640, 1280×720 or 1920×1080 (checked with bounding boxes).
7. **Notes book.** The left page is the privacy notice, which already carried the heading "Before you bring your notes", so no second heading was added. The paste box, PDF picker, page list and preview moved to the right page, with length, difficulty and Generate after Confirm. A "Use example notes" plaque (about 200 words on photosynthesis, in core copy) fills the box and puts focus in it. The "Enter the crypt" button beside Generate is now a text link, "Try a sample instead".
A chapter-card regression came with item 4: a sample started from the desk used the `desk-top` descent, which skipped the opening "A sample crypt" card meant for new runs. `useDescent` now records whether a run is new, and only restored runs skip it.
Tests: new unit tests for the station copy, the guide, the letter and the guide-before-descent flow; a new `desk-step2.e2e.ts` covers the items above; the other e2e specs that pressed "Enter the crypt" in the book, Continue, or the desk Import prop were updated (`passGuide` in `crypt-helpers.ts` presses Begin). `crypt-shell` now routes the missing-art case before the guide can cache the picture.

Step 2 fixes (from the live site): the sample chest dialog was held at the plain dialog's 36rem width (equal specificity, later file), which made the narrow column; it now uses the full chest, and each scroll sits in a fixed staggered slot (35% of the chest wide, left/right/left) showing one tag ("The human heart · Short"), with "Sample crypt" kept in the accessible name only and no window-height width cap. The notes book's left page now holds the privacy notice, the PDF picker and "Check your notes" (its paragraphs scroll in their own box) with Confirm; the right page holds the paste box, then length (one row of three), difficulty, Generate and "Try a sample instead"; Judge access moved to the left page under the confirmed notes so Generate stays in view. At 1280×720 neither page scrolls; smaller windows scroll inside the page as a fallback. The stations guide was tightened (smaller pictures and padding) and fits with no scrollbar at 1280×720 and 1024×640, including before a descent. New `desk-layout.e2e.ts` checks every visible text box and tag in the chest for overlap at all three sizes, the book at 1280×720, and the guide; `ingest.e2e.ts` follows the new tab order.

Step 3, part A (worker side, done in the Kiro IDE): the pipeline's progress reports now carry stage counts, each added when its stage finishes and repeated in every later report: `conceptsFound` (after extraction), `questionsDrafted` (after generation), `rejectedByChecks` and its subset `rejectedNotInNotes` (after Code_Checks; the subset counts only questions that failed a check meaning the notes do not back the answer, listed in `NOT_IN_NOTES_CHECK_IDS`), `setAsideByReview` (after blind review) and `locksPlaced` (room lock slots, after assembly). Numbers only, no notes or question text. The contract stays backward compatible: `counts` is an optional field of `progress`, every count inside it is optional, and the worker sends it only to clients that ask with `?counts=1`, so a client that asks only for `?progress=1` gets exactly the body it got before. The web labels come in part B.

Step 3, part B (web side, done in the Kiro IDE): traced hotspot outlines are gone on the desk and in the rooms; hover draws nothing, and keyboard focus shows the standard 2px --spectre-300 ring on the object's parchment tag (desk props) or on a small marker at the station's tag position (the bottom centre of the hotspot, until Step 4's tags). The job poll now asks for `counts=1`, and the dig screen shows a stone bar with "Concepts found", "Questions drafted", "Rejected: answer not in your notes" (rejectedNotInNotes only), "Set aside by blind review" and "Locks placed" (room lock slots of the finished crypt), each with its number once that stage reports it and as a bare label before that or with an older worker. Below the bar the stations guide fills the wait: Begin waits until the crypt is ready, then becomes "Descend" (with focus moved to it) and plays the descent clips; a finished crypt no longer starts on its own in the hosted flow, and Cancel works while digging and once it is ready. The "Don't show this before every crypt" tick never hides the guide on the dig. The cracked-tablet animation was skipped. New `dig-counts.e2e.ts` (a fake worker sending counts stage by stage; no page scroll at 1280×720 and 1920×1080; axe) and `focus-tags.e2e.ts`; the generate specs press Descend through `descendFromDig`.

Step 2 polish and a Step 3 follow-up (from the live site, done in the Kiro IDE): the stations guide is 3 across by 2 down in every mode (letter, before descent, dig, menu), top-aligned under its heading, with cards sized to their content and 16:9 pictures that scale with the card (capped by window height). The letter spread's left page now reads as two groups, the lore as a short italic passage and a "How it works" heading over the three lines (the one new string in copy-stations.ts), and its type and spacing scale with the window (16 px at 1024×640 up to about 28 px at 2560×1440) with no page scrolling at any of the four sizes. On the dig the tick and Begin/Descend sit beside the guide heading so both rows still fit at 1280×720. The notes book's "How long a crypt?" and "How many hints?" legends are floated inside their boxes instead of straddling the top border. A ready generated crypt now saves its crypt record before Descend (no run until Descend), so after a reload or a Cancel it is in Your crypts, and Continue goes through the guide to a first run; it then plays at the default difficulty, since the earlier choice is kept on a run. New `letter-layout.e2e.ts` and a unit test for the runless crypt.

Step 4 (descent and entering a room, done in the Kiro IDE): every station now has a parchment tag at its base (live: its name from copy-stations.ts; sealed: dim, "Sealed in this crypt"), placed at the scene's `labels` anchor or the bottom centre of the hotspot and nudged so it never sits on another station's button or the door; each live station's accessible name starts with its name ("The Rune Tablet: rune cipher, unsolved"), and keyboard focus rings the tag. The Crypt Keeper's lines live in `copy-crypt-keeper.ts`; the room-entry, first and later wrong answer, ghost banished, skip and challenge lines show as a typed line in a stone strip at the bottom centre for about 4 s (in full at once under reduced motion), read once through the polite region and held back while a chapter card, a descent or a question is up; the first chapter card adds "Every station is named on its tag." Live stations glint once on entry (staggered); the candle light passes flicker a little; a slow mist drifts between the dressing and the stations; the archway figure glimpses at a `figureSpots` spot every 40–90 s, never while a question is open; all of it is off or still under reduced motion. `dressing-back` is drawn between the background and the stations, `dressing-front` in front of them when it exists. The room fills the window under a one-line HUD (room · position · locks · returning · Sample crypt · hint candles · Menu). Next room plays `room-to-room-library` or `room-to-room-chapel` by destination (added to the build's motion list), with a short fade when there is no clip, it fails, or motion is reduced. Your crypts has Delete with an in-place confirmation, and a crypt record keeps the length and difficulty chosen before generating (optional fields; same schema version; a re-save of the same crypt is not a conflict), so a crypt saved before its first run starts with them.
Step 5 (rooms: the moments, done in the Kiro IDE): clicking a station zooms the room about 2.2x toward the hotspot centre over 450 ms and then fades in the close-up, reversed on close (a crossfade under reduced motion). A right answer holds the close-up about 900 ms while it crossfades closed to open under a warm bloom with lock-open and candle-catch, lights the station's room candle, and then slides in the evidence. A wrong answer bursts a full-size ghost (ghost-1..3.webp) out of the station centre with a brief cold darkening and ghost-sweep; the chapter card `SOMETHING FOLLOWED YOU` now follows the burst. The ghost then drifts at 88 px (twice the old size) and follows from room to room; when its question is due the top bar says `A ghost waits: answer it to open the way`, the ghost takes over a sealed station of the same question type (cold, pulsing, its tag `Haunted: <concept>`) or settles at 150 px at a ghost anchor, and focus moves to it after the last lock. Banished, it rises and fades with ghost-return, shows `Banished: <concept>` and leaves its spirit candle. Solved stations glow warm, wrong ones are tinted cold, skipped ones show the broken seal, and no station traces an outline. The evidence shows only the passage that proves the answer (proving line marked) and the explanation's first sentence, with the other options' evidence folded behind `Show all options' evidence` and Continue in view at 1280x720. The ghost list is screen-reader only (text, no hidden buttons). The Rune Tablet fills a box per typed letter; the Seance Board's planchette slides to the chosen option and the Vault Dial's face turns on + and - (from each lock's scene.json; nothing moves without both layers). New `room-moments.e2e.ts` plus unit tests for the proof passage, placement and moving parts; room-play requirements 3, 4, 5, 13, 14 and 16 updated for the short evidence; accessibility.md's example now reads `The Rune Tablet: rune cipher, unsolved`.
Step 6 (the final door, done in the Kiro IDE by running the final-recall-sigils spec tasks in their waves): task 1.1 pinned five pre-change logs and their states before any reducer change; the manifest gained an optional `recallWord` (strict `^[A-Z]{4,8}$`), the runtime four events (`RecallSigilPlaced`, `RecallSigilReturned`, `RecallHelpUsed`, `RecallSkipped`), seven rejection kinds, a plain-JSON `recall` created once on `FinalDoorEntered` and a `recallSolved` notice; door answers are never gated by it. Samples carry HEART, HTTPS and PRESS under new `-v3` IDs (task 5.1 found that a stored word-less record under the same ID would make the save fail with `manifest-conflict`, so each older ID keeps its own build); generated crypts take the most-cited concept title that is one 4-8 letter word found whole in the notes, without changing the manifest ID. At the door the card "THE FINAL RECALL" shows the slots and the run-seeded tray: pick then place, arrows, Enter or Space and Escape, "Return to tray", "Place one sigil" and "Skip the recall"; no drag and no timer. Solving flares the sigils and plays `seal-press`; the Autopsy reads "Final recall: HEART (arranged / placed with help / skipped)" outside the counts. The rest of Step 6: "Sample crypt" sits in the door header; the door fills the window with no page scroll at 1024x640 and up (smaller windows scroll); seal questions open in the stations' overlay; seals are spaced evenly; a ghost whose concept is on a seal takes it over (cold pulse, ghost in front, "Haunted: ...") and is banished with `ghost-return`, "Banished: ..." and a spirit candle; captions "The final recall..." and "Every seal is something you were taught.". Property tests 1 to 6 kept as written in design.md and all pass; none caught a code fault: the two first failures were in test support (the escape driver tried `RecallSkipped` after a door with no seals had already escaped; the door harness kept its state across generated runs). Manual check: keyboard-only play, 1024x640, the 512x320 zoom-equivalent and reduced motion on and off were covered by Playwright; the screen-reader pass (task 8.4) is still to do by hand.
Fixes from live play of Steps 4 and 5 (done in the Kiro IDE): every close-up layer, the moving planchette and dial face included, is now clipped to its frame (paint containment and a clip path), the moving layers are sized and placed exactly like the closed art their scene.json points refer to, and the question paper paints above the art; the dark paper the reviewer saw on the Seance Board did not reproduce in Chromium or Firefox here, so the new check (paper light on its centre line, the centre belonging to the paper, the prompt visible, at 1280x720 and 1920x1080 for the Seance Board and the Vault Dial) guards it rather than proving the cause. The zoomed room is clipped to the window, so an open close-up no longer widens the page to about 2350 px or shows scrollbars. "SOMETHING FOLLOWED YOU" is centred and large, with the caption after it. Station tags never overlap each other, stay at least 24 px inside the room, keep out of the Crypt Keeper caption strip, and their type grows with the room (15.2 px at 1280 wide up to 1.6x, so 22.8 px at 1920). New `room-closeups.e2e.ts` and `station-tags.e2e.ts` (three samples at 1024x640, 1280x720 and 1920x1080); no spec text covered these, so no spec changed.

## Dec 2: Final steps, Step 7 (Escape), done in the Kiro CLI

After the last seal the escape clip plays (with the `escape-door` cue) and then holds on the daylight doorway. The held frame is the dawn desk background (`/art/desk-top/desktop/background-dawn.webp`), falling back to the dark stone background if the image is missing or fails. Over it, two lines of text with solid backing: the chapter heading "YOU ESCAPED. WHAT STAYED WITH YOU?" and the Crypt Keeper escape caption "Daylight. Take what you remembered with you." The room art with its sealed-station silhouettes no longer appears here. Under reduced motion the clip is skipped and the held frame shows at once. Focus lands on "Open the Autopsy". The escaped chapter card is suppressed (the heading is now in the view itself). Tests updated: `final-door-art.test.tsx` ("shows the dawn background behind the escape card, without room art or silhouettes"), `room-chapters.e2e.ts` and `final-door-stage.e2e.ts` both changed to look for the escaped heading in the escape view rather than a chapter card. The escape view CSS was split into `escape-view.css` to keep `final-door.css` under 300 lines. All 1575 unit tests pass. Full e2e: 483 passed, 1 skipped, 1 flaky failure (lock-types-axe bone ordering, Chromium, pre-existing timing issue — passes on a targeted re-run).
Step 8 (the Autopsy, plus small items from live play, done in the Kiro IDE): the live Autopsy is now the desk itself, a fixed full-window layer drawn in the same 1920x1080 frame as the desk hub, on `background-dawn.webp` with the desk props dimmed, the scroll at the scene's `scrollArea` (scroll-unroll) and only its body scrolling; no letterbox and no page scroll at 1024x640, 1280x720 and 1920x1080. "Roll it up" (scroll-roll) drops it onto Your crypts and returns to the desk with focus on the stack and no title. The outcome rows reveal 250 ms apart with a count-up, then a wax-seal verdict stamps ("Escaped clean" or "Escaped haunted", haunted while any concept is due for review or a ghost is left), then the Autopsy caption; reduced motion and a saved Autopsy show it all at once; "Final recall: ..." stays outside the counts. "Show source excerpt" has its own line. The challenged counts come from one selector, `selectChallenges`, with a property test that the total equals the rooms plus the final door and the number of accepted challenges (one hand-built unit fixture changed its expected total from 4 to 3: it counted a return challenge with no slot, which no run can produce). The escape view's heading and caption are real text, read once through the polite region, focus waits on "Open the Autopsy", queued room captions are dropped at the escape, and the dawn image is built from `BASE_URL`. Recall polish: the tray reshuffles from the run ID until at least half (and three) of its sigils are out of place, so the human heart sample no longer shows H E R A; a haunted seal's ghost sits inside its seal and its label is one line, clear of the ghost below; a panel action's live message is said at once and replaces any older line. New `autopsy-desk.e2e.ts`.

Step 9 (write-up and README, written outside Kiro with Claude, 2026-12-04): `docs/kiro.md` rewritten as a finished write-up with no placeholders (the which-work-was-done-in-Kiro disclosure, the final-recall-sigils spec story, specs compared with prompt-driven steps, steering edited with the code, both surfaces, the Dec 2-4 step table, counts re-run at `4203fe2`). README: no TODOs, desktop-only note, current test counts, dev-set numbers labelled as tuning only (no held-out run), release checklist moved out.

CI job time limit raised from 20 to 45 minutes (2026-12-04, outside Kiro): the e2e suite reached 505 tests on Chromium and Firefox and the job was being cancelled at 20 minutes mid-run, not failing.

## Fixes from the reviewer's full live playthrough (Dec 4), written by Claude, not Kiro

Written by Claude (the reviewer) at the author's request, as a patch the author applied; Kiro did not write this change.
- The room stayed zoomed 2.2x after a returning (haunted) question, with the page scrolled and the HUD hidden: the stage measured itself with `getBoundingClientRect`, which includes the zoom transform, so a re-measure mid-zoom laid every art layer out 2.2x too large. It now measures its layout size (`offsetWidth`/`offsetHeight`, `use-stage-size.ts`, with a unit test). The returning-question buttons also sat below the full-window room and made the page 57 px taller; over a drawn room they now sit in its bottom-left corner.
- Station tags hide while the camera zooms into a station, so they no longer show through the close-up.
- The desk letter's seal: the glint and the crack now ride on a layer with the letter's own bob and hover lift, on the art's wax seal; no second disc is drawn (the old one slid off the seal on hover). Desk tag text scales with the desk to fill the paper tags (the label keeps its opaque parchment backing: a first version made it transparent, which broke the rule that text never sits on art, and CI caught it).
- The dig screen: a compact strip at the top left and the stations guide as a smaller box on the right; the stage counts take the panel's text colour (they were pale grey on parchment). No page scroll at 1024x640, 1280x720 or 1920x1080 (it was 792 px tall at 1280x720).
- The escape view holds on the daylight doorway (the escape clip's poster; the clip ends on white), with the dawn desk as the fallback; the repeated headline in the top bar is kept for screen readers only.
- Rune answers of more than one word count letters, not characters ("13 letters in 2 words" for "left ventricle"), with a gap between words in the carving.
- A seal's close-up is titled "Seal 1"; its status stays in the seal's accessible name. Your crypts names a saved sample by its title ("The human heart · Sample crypt").
- Checks: lint, typecheck, unit tests in every package; the affected Playwright specs in Chromium (the Vault Dial specs time out in this environment on unchanged main too; CI runs them with a longer limit).

Sound unlocks on any first press (Dec 4, written by Claude, not Kiro): browsers allow audio only after the visitor interacts, and the provider listened for `click` only, so a keyboard-only player never got sound. It now also unlocks on the first `keydown` or `pointerdown` (`apps/web/src/features/sound/index.tsx`).
Sound placement from the author's listening pass (Dec 4, written by Claude, not Kiro): the `chapter` bell no longer rings on every room's chapter card (entering room 1, each next room, the sample intro); it rings only for "SOMETHING FOLLOWED YOU" and the final door. The `stairs-steps` footsteps moved off the descent into the crypt: they now play once when the dig starts and on every walk from one room to the next.

CI after the sound commits (Dec 4, written by Claude, not Kiro): `lock-types-axe` › bone ordering failed on Firefox (both tries) and two specs were flaky. The e2e build now ships no audio (an empty manifest, no files), because every spec was fetching and decoding the real ambience loops; the sound spec answers its own audio requests, so it is unchanged. The axe lock-panel tests also get 90 seconds: each walks a sample to a lock and runs axe up to three times, which took about 30 seconds on Chromium even locally.

CI after patch 0005 (Dec 4, written by Claude, not Kiro): bone ordering passes now. `combination dial, a number typed` (Chromium only) reports `color-contrast` on the typed number box in CI, on both tries, but passes locally: there the box is bone text on dark stone (about 13:1) and nothing covers it. The axe lock-panel scan now prints axe's measured colours with each violation, so the next CI log shows what axe saw.

Sound and desk fixes from the author's play (Dec 4, written by Claude, not Kiro):
- Sound carries across the desk and notes pages. Those are separate page loads, and the engine used to wait for a fresh press on each one. It now starts at once when the browser already allows it (Chrome does after a press on the page you came from on the same site) and otherwise waits for the first press as before.
- Title to desk: the desk ambience fades in, and the title's fades out, while the camera moves down to the desk, not after it lands.
- The old three-quarter desk view (`art/desk`) is no longer drawn behind the desk and notes screens, so it cannot flash up while the desk-top art loads. Those screens draw the desk-top background instead; the autopsy scroll's fallback is the desk-top background too.
Desk and door fixes from the author's play (Dec 4, written by Claude, not Kiro):
- The old three-quarter desk menu no longer shows while the desk-top art loads. The desk-top check fetches every required file first, so on a slow load the old menu, tags placed over the old desk, came up for a moment. Now nothing is shown until that check settles; if the desk-top art really is unavailable, the plain fallback menu shows as a simple list, never placed over desk art.
- The open door between rooms is drawn without its `light-door` glow layer, which (blended additively) washed the doorway out to white and brightened the whole room. The open-door art alone shows the corridor beyond.

Fixes from the author's play, round 3 (Dec 4, written by Claude, not Kiro):
- The desk and the notes book swap in place instead of loading a new page (history.pushState; Back and Forward still work; each move rebuilds the screen as a load would). A page load made the browser wait for a fresh press before any sound, so going to the notes book was silent.
- Crypts from notes get a default title, "Notes crypt N" (numbered oldest first), and a Title field on their card in Your crypts to rename them. Titles are kept on this device.
- "Open saved Autopsy" in Your crypts opens the same full-window Autopsy the end of a crypt shows (Roll up or Escape returns to the shelf), instead of a small scroll inside the shelf.
- The dawn ambience (birds) stops once the Autopsy opens at the end of a crypt.
- Sealed stations carry no tag ("Sealed in this crypt" is gone); a live station shows its name, and a sealed station a ghost has taken over still reads "Haunted: …".
- The open door between rooms is clipped to the arch (masked by the closed door's shape), so the render's square top corners no longer stick out past the stone frame, and its `light-door` glow is back at a quarter strength inside the doorway only. In the library and chapel rooms the open-door render itself shows a flat grey slab in the doorway; that needs a new render.

Commit references (Dec 4, written by Claude, not Kiro): main's history was rewritten on Dec 4 (same file contents, new commit hashes and authors), so the hashes cited in `docs/kiro.md`, `docs/build-log.md` and the README were remapped to the new commits by matching each commit's date and subject. Every cited hash in `docs/kiro.md` now resolves on main.
