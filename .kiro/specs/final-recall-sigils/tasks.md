# Implementation Plan: final-recall-sigils

## Overview

This plan adds the final recall puzzle (decision D17, Step 6 item 3 of `docs/briefs/final-steps-dec2.md`) to the room runtime and the final door. It is written now and run at Step 6. Nothing here is implemented yet.

Paths are under `packages/core/src/` unless stated otherwise. Each top-level task can be committed on its own and ends with a verification sub-task: `pnpm --filter @escape-the-crypt/core exec vitest run <files>`, `pnpm lint` and `pnpm typecheck` (plus the web filter for tasks 6 to 8). No file may pass about 300 lines. No test calls a real AI provider. No task is optional.

Ordering notes:

- Task 1.1 records the "before" snapshots that Property 4 compares against, so it must run before any reducer change.
- Property 1 needs the handlers (task 3) and is written in 4.1. Property 2 is split: the derivation part in 2.4, the event part in 4.2.

## Tasks

- [ ] 1. Baseline, types, schema and guards
  - [ ] 1.1 Record the pre-change baseline
    - Before editing the reducer, write `runtime/recall-baseline.test.ts` with pinned expected states (final `State` JSON) for 5 fixed event logs on the existing fixture manifests, one of them escaped. These stay as they are after the change, except for the added `recall: null` field, which the test strips.
    - _Requirements: 7.1, 7.6_
  - [ ] 1.2 Add `recallWord` to the manifest
    - `runtime/manifest-types.ts`: `readonly recallWord?: string` on `CryptManifest`.
    - `runtime/manifest-schema.ts`: `recallWord: z.string().regex(/^[A-Z]{4,8}$/).optional()` on the strict manifest object. The field is never `null`.
    - `test-support/manifest-fixture.ts`: `buildManifest` takes an optional `recallWord`.
    - Tests: accepts a manifest with and without the field; rejects `"abc"`, `"ABCDEFGHI"`, `"HEART1"`, `"heart"` and `null`; round trip through `parseCryptBundle` keeps the field.
    - _Requirements: 3.1, 3.2, 7.3, 7.4_
  - [ ] 1.3 Add the events, rejection kinds and guard
    - `types.ts`: add the four events to `Event`, and to `EVENT_KINDS` after `FinalDoorEntered`. Add the seven rejection kinds to `RuntimeErrorKind`.
    - `runtime/event-guard.ts`: `sigilId` must be a string; `slotIndex` a non-negative integer.
    - `test-support/arbitraries.ts`: `eventArb` produces the four kinds. Update any test that enumerates `EVENT_KINDS` (`index-exports.test.ts`, `serialisation.test.ts`, `apply.test.ts`).
    - Tests: `isEvent` accepts well-formed events and refuses a missing `sigilId`, a negative or fractional `slotIndex`, and a string `slotIndex`.
    - _Requirements: 6.1, 6.13, 7.7_
  - [ ] 1.4 Add the state types, notice and copy
    - `runtime/recall-types.ts`: `RecallStatus`, `SigilState`, `RecallState`.
    - `runtime/state-types.ts`: `recall: RecallState | null` on `State`. `runtime/initial.ts` sets `recall: null`.
    - `runtime/notices.ts`: add `recallSolved` and place it in `orderNotices` after `ghostLaidToRest` and before `escaped`.
    - `copy-recall.ts`: card title, button labels, accessible-name builders, live-region messages, Autopsy labels (`arranged`, `placed with help`, `skipped`) and the two captions. Export from `index.ts`. A test checks that no string contains a word from "Language we never use".
    - Update the plain-JSON check in `serialisation.test.ts` so it covers `recall`.
    - _Requirements: 6.2, 11.1, 11.2, 11.3, 11.4_
  - [ ] 1.5 Verify: run the new and changed tests, `pnpm lint`, `pnpm typecheck`.

- [ ] 2. Sigil derivation and tray order (pure)
  - [ ] 2.1 `runtime/recall-sigils.ts`
    - `createRecall(state)` as in the design, and `spells(recall)`, `letterOf`, `recallTray(recall)`.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_
  - [ ] 2.2 `runtime/recall-tray.ts`
    - `trayOrder(sigilIds, runId)`: FNV-1a seed, mulberry32, Fisher-Yates, and the swap when the result is ascending.
    - _Requirements: 8.5_
  - [ ] 2.3 Example tests
    - HEART with two solved stations and one skipped; PRESS (duplicate S); HTTPS (duplicate T); fewer stations than letters; more stations than letters (only `word.length` sigils drop); zero stations gives `null`; challenged station gives a cracked sigil.
    - `trayOrder`: same output for the same seed, different for another seed (checked on a fixed example), never ascending for two or more IDs, a permutation.
  - [ ] 2.4 Property test: the sigils spell exactly the word (derivation part of Property 2)
    - `test-support/recall-arbitraries.ts`: `recallWordArb`, `settlePatternArb`.
    - `runtime/recall-sigils-properties.test.ts`: parts (a), (b) and (f) of Property 2 in the design.
    - **Property 2 (derivation): the sigils always spell exactly the word**
    - **Validates: Requirements 5.1 to 5.5, 8.5**
  - [ ] 2.5 Verify: run the tests, `pnpm lint`, `pnpm typecheck`.

- [ ] 3. Reducer handlers
  - [ ] 3.1 Create the recall on entering the door
    - `runtime/handlers-final-door.ts`: `handleFinalDoorEntered` sets `recall` through `createRecall` when it first sets `atFinalDoor`. A repeat stays a no-op. Keep the file under 300 lines (move helpers to `final-door-slots.ts` if needed).
    - _Requirements: 6.3_
  - [ ] 3.2 `runtime/handlers-recall.ts`
    - `handleRecallPlaced`, `handleRecallReturned`, `handleRecallHelp`, `handleRecallSkipped`, with the guards and rejection kinds from the design. Wire them in `apply.ts`. Order of guards: run status first (existing kinds), then `recall-not-at-door`, `recall-unavailable`, `recall-resolved`, then the argument checks.
    - The handlers never touch `candleCount`, `judgedAnswerCount`, `concepts`, `ghosts`, rooms or door slots.
    - _Requirements: 1.2, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.12_
  - [ ] 3.3 Selectors
    - `runtime/recall-selectors.ts`: `recallLabel`, `sealsActive`. Export them from `runtime/index.ts`.
    - _Requirements: 6.11, 9.2, 10.1_
  - [ ] 3.4 Unit tests
    - Placement into an occupied slot, move between slots, return, help (tray source, wrong-slot source), solved by placement, solved by help, `recallSolved` emitted once, every rejection kind with state unchanged, a preplaced slot refusing placement and return, door answers accepted while pending.
    - _Requirements: 1.1, 5.7, 5.8, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9_
  - [ ] 3.5 Verify: run the tests, `pnpm lint`, `pnpm typecheck`.

- [ ] 4. Property tests
  - [ ] 4.1 Escape is reachable from any final-door state
    - `test-support/escape-driver.ts`: add the `neverSolveRecall` policy. `runtime/recall-escape-properties.test.ts`: Property 1.
    - **Property 1: Escape is reachable from any final-door state without solving the puzzle**
    - **Validates: Requirements 1.1, 1.2, 1.4, 1.5**
  - [ ] 4.2 The sigils always spell exactly the word (event part)
    - `runtime/recall-sigils-events-properties.test.ts`: parts (c), (d) and (e) of Property 2, using `recallEventArb`.
    - **Property 2 (events): invariants I1 to I5 hold after any event sequence, and `word.length` helps always solve**
    - **Validates: Requirements 5.5 to 5.8, 6.5 to 6.9**
  - [ ] 4.3 Save and resume keep the puzzle state
    - `runtime/recall-resume-properties.test.ts`: Property 3 parts (a) to (d). Part (e) is added in 6.3 where the persistence fake is available.
    - **Property 3: Save and resume keep the puzzle state**
    - **Validates: Requirements 6.2, 6.13, 8.1 to 8.4**
  - [ ] 4.4 Old saves still load
    - `runtime/recall-old-saves-properties.test.ts`: Property 4, and a log with no recall events on a manifest that has a word.
    - **Property 4: Old saves still load**
    - **Validates: Requirements 7.1, 7.5, 7.6**
  - [ ] 4.5 Extend the model-based test
    - `test-support/runtime-model-commands.ts`: commands for the four events, with the model checking I1 to I5 after every command, and that `escaped` is still reachable at the end of every run.
    - _Requirements: 1.5, 5.5, 6.12_
  - [ ] 4.6 Verify: run the whole `packages/core` suite (existing room-runtime properties must pass with no changed expectations), `pnpm lint`, `pnpm typecheck`.

- [ ] 5. Word for sample and generated crypts
  - [ ] 5.1 Sample words
    - Add `recallWord` to the three samples: HEART, HTTPS, PRESS. The word is in the build the current IDs produce, or only in the `-v3` build if the bump below is made.
    - Check whether starting a sample reuses a crypt record already stored under the same manifest ID (read the sample start path in `apps/web/src/state/sample-crypt-source.ts` and the crypt repository). Write a test that stores a word-less crypt record under the current ID, starts the sample, and shows which manifest the run gets.
    - If it reuses the stored record: make `LEGACY_SAMPLE_MANIFEST_IDS` in `sample-crypt/sample-registry.ts` hold several IDs per sample (it holds one today), so that each older ID still resolves to the builder that made it: the unsuffixed ID (`human-heart-sample`, `https-sample`, `printing-press-sample`) to the legacy builder, `-v2` to today's builder without `recallWord`, and `-v3` (`human-heart-sample-v3`, `https-sample-v3`, `printing-press-sample-v3`) to today's builder with `recallWord`. `-v3` becomes the ID in `SAMPLE_MANIFEST_IDS`. `sampleIdForManifestId` and `getSampleBuilderForManifestId` must resolve all three. Do not just move the `-v2` IDs into the one-ID legacy entry: that pushes out the unsuffixed IDs and sends `-v2` to the legacy builder. Update the sample files and the registry, import (`import-run.test.ts` reads `LEGACY_SAMPLE_MANIFEST_IDS[id]` as one string) and determinism tests that name the IDs.
    - If it does not reuse the record: change no ID and note the finding in the build log.
    - Saved runs replay against their stored manifest (`apps/web/src/state/storage/restore-run.ts`).
    - Test (when the bump is made): for each sample, a saved run under each of the three IDs restores; the runs under the unsuffixed ID and `-v2` give `recall: null`, and the `-v3` run has the word. Also test that `sampleIdForManifestId` and `getSampleBuilderForManifestId` resolve all three IDs, and that the `-v2` build has no `recallWord`.
    - Tests: each word appears as a whole word in that sample's notes (case-insensitive); the sample determinism and registry tests still pass.
    - _Requirements: 3.5, 3.6, 7.2_
  - [ ] 5.2 `pipeline/recall-word.ts`
    - `pickRecallWord(input)` as in the design, one file, pure, no model.
    - Example tests: top concept qualifies; top concept is two words, so the second concept's word is used; the top two concepts fail and the third passes; no concept passes (null); a higher-cited concept that passes wins over a lower-cited one that also passes; title with a digit; title of 3 and of 9 letters; title not in the notes; tie goes to the earlier concept; mixed-case title uppercased; title that appears only inside a longer word ("heartbeat" for HEART) gives null.
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  - [ ] 5.3 Wire into `assembleCrypt`
    - Set `recallWord` on the manifest before `validateManifestForPublish`. The existing assembly property tests must pass with no changed expectations. Check that `contentManifestId` (`pipeline/crypt-manifest-id.ts`) reads only the rooms and the content, so `recallWord` leaves the generated manifest ID unchanged (design decision G). Add a test that the same notes give the same ID with and without a word.
    - _Requirements: 3.3, 3.4, 4.7_
  - [ ] 5.4 Property test: word selection
    - `pipeline/recall-word-property.test.ts`: Property 5.
    - **Property 5: Word selection**
    - **Validates: Requirements 3.3, 3.4, 4.1 to 4.5**
  - [ ] 5.5 Verify: run the tests, `pnpm lint`, `pnpm typecheck`.

- [ ] 6. Persistence, export and import
  - [ ] 6.1 Storage boundary
    - `apps/web/src/state/storage/`: confirm `eventGuard` accepts the new kinds, and that the crypt-record and export schemas accept `recallWord` as optional with no `schemaVersion` change. Add tests: a crypt record with and without the word; an event row of each new kind; a malformed recall row is refused like any malformed event.
    - _Requirements: 7.3, 7.4, 7.7_
  - [ ] 6.2 Old export files
    - Add a fixture of an export made before this spec (no `recallWord`, no recall events). Import it and check it loads and replays with `recall: null`.
    - _Requirements: 7.1, 7.4, 7.5_
  - [ ] 6.3 Resume and export round trip
    - Finish Property 3 part (e) through the in-memory persistence fake: write a run with recall events, restore it, compare `recall`. Check that export then import keeps the recall events in order.
    - _Requirements: 8.1, 8.2, 8.6_
  - [ ] 6.4 Verify: run the web storage tests and the core tests, `pnpm lint`, `pnpm typecheck`.

- [ ] 7. Web binding and the card
  - [ ] 7.1 Binding
    - `apps/web/src/state/room-event-mapper.ts` and `room-actions.ts`: actions `placeSigil`, `returnSigil`, `useRecallHelp`, `skipRecall` that dispatch the four events and write them to the log like any other event. `room-selectors.ts`: `recall`, `sealsActive`, `trayOrder` with the binding's `runId`. No game rule in this layer.
    - Tests: each action dispatches one event; a rejected event leaves the view unchanged.
    - _Requirements: 6.1, 8.1, 8.5_
  - [ ] 7.2 Components
    - `features/crypt/recall-card.tsx`, `recall-slot-row.tsx`, `recall-tray.tsx`, `recall-sigil.tsx`, `recall-controls.tsx`, plus a CSS file using design-system tokens. Keep pick-then-place: do not copy the Ossuary Shelf's Move up and Move down buttons or its Alt+arrow moves. Reuse only the Ossuary Shelf's conventions from `bone-ordering-panel.tsx`: a button for each action, visible state text, the live-region announcement style, the 2 px focus ring and 44 px targets. Actions: "Return to tray", "Place one sigil", "Skip the recall". No drag handler and no `draggable`. Targets 44 by 44 px. Bright and cracked differ by shape and a text label.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 9.1, 9.7_
  - [ ] 7.3 Door sequence
    - `final-door-section.tsx` and `final-door-seals.tsx`: show the card when `recall` is set and pending; seals inactive until `sealsActive`; no card and active seals when `recall` is `null`; card fits 1024 by 640 with no scrollbars; seal questions open in the shared overlay only after the card is resolved.
    - _Requirements: 9.1, 9.2, 9.5, 9.6, 9.8_
  - [ ] 7.4 Flare, sound and captions
    - On `recallSolved`: flare the sigils and play `seal-press` (already in `apps/web/src/features/sound/sound-cues.ts`); with `prefers-reduced-motion`, a still state change instead. On skip: no flare, no sound. Show the two fixed captions from `copy-recall.ts`.
    - _Requirements: 9.3, 9.4, 9.9, 11.2_
  - [ ] 7.5 Component tests
    - [ ] 7.5.1 Property test: the rendered final door always offers a way out
      - `features/crypt/recall-state-arbitrary.ts` builds `recallStateArb` from the core reducer (placements, returns, helps, skip). `features/crypt/final-door-escape-properties.test.tsx` renders the final door for each generated `RecallState` and for `recall: null`, and checks Property 6: active seals, or a visible, enabled "Skip the recall" button in the Tab order; and that activating it by click and by Enter or Space makes the seals active.
      - **Property 6: The rendered final door always offers a way out**
      - **Validates: Requirements 1.3, 1.7, 9.2**
    - [ ] 7.5.2 Component tests for each door state
      - Every UI state in the design table; keyboard-only placement; Escape cancels a pick; the card source and rendered DOM contain no drag handler; "Skip the recall" present in every pending state; no card when `recall` is `null`.
      - _Requirements: 1.3, 2.2, 2.3, 2.4, 9.1, 9.2, 9.3, 9.4, 9.5_
  - [ ] 7.6 Verify: run the web tests, `pnpm lint`, `pnpm typecheck`.

- [ ] 8. Accessibility, Autopsy and end to end
  - [ ] 8.1 Accessibility
    - Accessible names, roving tabindex, focus on open and on close, live-region messages, visible focus. axe test on the card in four states: pending, a sigil picked, solved, skipped.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_
  - [ ] 8.2 Autopsy line
    - Show "Final recall: HEART (arranged | placed with help | skipped)" from `recallLabel`, outside the outcome counts, for the live report and for `SavedAutopsy`. Nothing when `recall` is `null`.
    - Tests: the three labels, the pending-at-escape case, no line without a word, outcome counts unchanged.
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  - [ ] 8.3 Playwright
    - Three runs on a sample crypt: (1) arrange by keyboard only, seals wake, escape; (2) use "Place one sigil" until solved, check the label; (3) skip the recall and escape. Plus: reload mid-puzzle and find the same arrangement; open a pre-feature export and play it with no card.
    - _Requirements: 1.5, 2.2, 7.1, 8.2, 9.3, 9.4_
  - [ ] 8.4 Manual check
    - Keyboard-only play, 1024 by 640, 200% zoom, one screen-reader pass, reduced motion on and off. Note results in the build log.
    - _Requirements: 12.1, 9.6, 9.9_
  - [ ] 8.5 Build log and spec check
    - Add an entry to `docs/build-log.md`. Re-read `evidence-and-honesty.md` and `tone.md` against all new copy. Update the commands list in `tech.md` only if a script was added.
  - [ ] 8.6 Final checkpoint
    - Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm e2e`. Existing room-runtime and persistence properties must pass with no changed expectations. Ask the author if anything fails.

## Notes

- Sub-task 1.1 must run before any reducer change, because it records the "before" states that Property 4 compares against.
- No task is optional.

## Task Dependency Graph

Top-level order: 1 then 2 then 3 then 4. Task 5 needs only task 1. Task 6 needs tasks 3 and 5. Task 7 needs task 6. Task 8 needs task 7. Sub-task 1.1 comes before any reducer change. Tasks in one wave can run together.

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["1.5"] },
    { "id": 3, "tasks": ["2.1", "2.2", "5.1", "5.2"] },
    { "id": 4, "tasks": ["2.3", "2.4", "5.3"] },
    { "id": 5, "tasks": ["2.5", "5.4"] },
    { "id": 6, "tasks": ["3.1", "5.5"] },
    { "id": 7, "tasks": ["3.2"] },
    { "id": 8, "tasks": ["3.3"] },
    { "id": 9, "tasks": ["3.4"] },
    { "id": 10, "tasks": ["3.5"] },
    { "id": 11, "tasks": ["4.1", "4.2", "4.3", "4.4"] },
    { "id": 12, "tasks": ["4.5"] },
    { "id": 13, "tasks": ["4.6"] },
    { "id": 14, "tasks": ["6.1", "6.2"] },
    { "id": 15, "tasks": ["6.3"] },
    { "id": 16, "tasks": ["6.4"] },
    { "id": 17, "tasks": ["7.1"] },
    { "id": 18, "tasks": ["7.2"] },
    { "id": 19, "tasks": ["7.3", "7.4"] },
    { "id": 20, "tasks": ["7.5.1", "7.5.2"] },
    { "id": 21, "tasks": ["7.6"] },
    { "id": 22, "tasks": ["8.1", "8.2"] },
    { "id": 23, "tasks": ["8.3"] },
    { "id": 24, "tasks": ["8.4", "8.5"] },
    { "id": 25, "tasks": ["8.6"] }
  ]
}
```
