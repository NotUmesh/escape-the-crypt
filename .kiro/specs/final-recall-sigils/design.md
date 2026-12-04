# Design Document

## Overview

The final recall extends the room runtime with one optional sub-state, `recall`, that exists only at the final door. The reducer stays pure: no timers, no randomness, no I/O. The learner's moves are four new events in the same event log. The Tray order is a view concern computed from the run ID, so it is never stored.

Paths are under `packages/core/src/` unless stated otherwise. No file may pass about 300 lines. Existing code this spec touches: `types.ts`, `runtime/manifest-types.ts`, `runtime/manifest-schema.ts`, `runtime/state-types.ts`, `runtime/initial.ts`, `runtime/apply.ts`, `runtime/event-guard.ts`, `runtime/handlers-final-door.ts`, `runtime/notices.ts`, `runtime/selectors.ts`, `runtime/autopsy-selector.ts`, `pipeline/crypt-assembly.ts`, `sample-crypt/*`, and in `apps/web/src/`: `features/crypt/final-door-section.tsx`, `features/crypt/final-door-seals.tsx`, `state/room-selectors.ts`, `state/room-event-mapper.ts`, `state/storage/event-guard.ts`.

## Architecture

### Design decisions

| ID | Decision | Alternative and why not |
|----|----------|-------------------------|
| A | The reducer does **not** gate Final_Door answers on the recall. Only the interface keeps the seals inactive while `status` is `pending`. | Reject door answers with `recall-pending`. This makes "escape always possible" depend on the UI offering Skip. With no gate, escape holds by construction, old logs replay unchanged and existing final-door properties stay valid. |
| B | `recall` is created when `FinalDoorEntered` is applied, from the stations' final statuses. | Create it at `CryptFinalised`. Stations are not settled yet, so the sigils would not be known. |
| C | Placement is free: any sigil in any slot. Solved is "slots spell the word". | Reject wrong-letter placements. That tells the learner the answer and punishes experiments. |
| D | Tray order is a selector of `(sigilIds, runId)`, never stored. | Store the order in State. It needs a seed in the reducer, or a random event. Both break purity. |
| E | Rank concepts by citations, then take the first concept in rank order whose title passes every check. No word only if none passes. | Test only the top concept. A crypt whose most-cited concept is a phrase would get no puzzle although a later concept qualifies. |
| F | Sigil `i` always carries `word[i]`. The tray shuffle hides the order. | Random letter-to-station mapping. It needs randomness and gains nothing. |
| G | `recallWord` does not change a generated manifest ID. Generated IDs come from the document digest (`pipeline/crypt-manifest-id.ts`). Saved runs replay against the manifest stored with them (`apps/web/src/state/storage/restore-run.ts`). | Hash the word into the ID. Not needed, and it would split IDs for the same notes. |
| H | "Appears in the notes" means a whole word, compared without regard to case. | Case-sensitive match. Fewer crypts would get a word. |
| I | The solved state uses the `seal-press` cue, which already exists in `apps/web/src/features/sound/sound-cues.ts`. | None. No audio work is needed. |
| J | The term is the concept title (`CryptContent.concepts[id].title`). | A separate term field. If one is wanted later, `pickRecallWord` is the only place to change. |
| K | Sample IDs: if starting a sample reuses a crypt record stored under the same manifest ID, `LEGACY_SAMPLE_MANIFEST_IDS` changes from one ID per sample to several, and each ID resolves to the builder that made it: the unsuffixed ID (`human-heart-sample`, `https-sample`, `printing-press-sample`) to the legacy builder, `-v2` to today's builder without `recallWord`, and `-v3` to today's builder with `recallWord`. `sampleIdForManifestId` and `getSampleBuilderForManifestId` resolve all three. Returning players start `-v3` and get the word; saved runs keep their stored manifest. If the record is not reused, no ID changes. Task 5.1 checks which case applies. | Move the `-v2` IDs into the one-ID legacy entry: that pushes out the unsuffixed IDs and sends `-v2` runs to the wrong builder. Or leave the IDs: returning players keep word-less samples. |

### Reducer rules

All handlers live in `runtime/handlers-recall.ts` (events) and `runtime/recall-sigils.ts` (pure derivation). They are wired in `apply.ts`. Each returns the existing `accept(state, notices)` or `reject(kind)`.

#### Creating the recall (`FinalDoorEntered`)

`handleFinalDoorEntered` calls `createRecall(state)` once, when it first sets `atFinalDoor`. A repeated `FinalDoorEntered` is already a no-op and stays one.

```
createRecall(state):
  word = state.manifest.recallWord
  if word is absent: return null
  stations = state.rooms in manifest order, only rooms inside finalRoomCount,
             flatMap lockSlots (room order), keep status in {solved, settled, challenged}
  dropped = min(stations.length, word.length)
  if dropped === 0: return null
  sigils[i] for i in 0..word.length-1:
    i <  dropped: origin 'station', slotId = stations[i].slotId,
                  brightness = stations[i].status === 'solved' ? 'bright' : 'cracked'
    i >= dropped: origin 'preplaced', slotId null, brightness 'cracked'
  slots[i] = i >= dropped ? sigilId(i) : null
  return { word, status: 'pending', helpCount: 0, sigils, slots }
```

A Station whose question was replaced by its alternate after a challenge is `open` until answered, so at the door it is already `solved` or `settled`. A skipped Station is `settled`, so it gives a cracked sigil.

#### Placement

```
RecallSigilPlaced{sigilId, slotIndex}:
  guard(status pending, sigil exists, slotIndex in range, slots[slotIndex] not preplaced)
  guard(sigil is not preplaced)                       -> 'recall-slot-locked'
  displaced = slots[slotIndex]                        // goes back to the tray by omission
  slots' = slots with the sigil's old slot emptied, then slots'[slotIndex] = sigilId
  if spells(slots') -> status 'solved', notice recallSolved
```

`spells(slots)` is true when every slot is filled and the letters read from slot 0 equal `word`.

#### Return

```
RecallSigilReturned{slotIndex}:
  guard(status pending, slotIndex in range, slot filled -> else 'recall-slot-empty', sigil not preplaced)
  slots'[slotIndex] = null
```

#### Help

```
RecallHelpUsed:
  guard(status pending)
  i = lowest index where slots[i] is null or letterOf(slots[i]) !== word[i]
  candidate = tray sigil with letter word[i], lowest position
              else sigil with letter word[i] sitting in a wrong slot, lowest position
  slots' = candidate removed from its old slot, then slots'[i] = candidate
  helpCount += 1
  if spells(slots') -> status 'solved', notice recallSolved
```

A candidate always exists. Count the sigils with letter L: there are exactly as many as positions with letter L. If slot `i` needs L and is wrong, one L-sigil is not in a right L-slot, so it is in the tray or in a wrong slot. This also shows that at most `word.length` helps solve any state: each help fixes one more slot and never breaks a right one (the lowest wrong slot is chosen and right slots are never the source). Property 2 checks this.

#### Skip

`RecallSkipped` sets `status: 'skipped'` and changes nothing else.

#### Not touched

`candleCount`, `judgedAnswerCount`, `concepts`, `ghosts`, slot statuses and the escape rule are unchanged. `settleDoor` stays the only place that sets `escaped`.

### Selection rule for generated crypts

A pure function `pickRecallWord(input): string | null` in `pipeline/recall-word.ts`, called by `assembleCrypt` (in `pipeline/crypt-assembly.ts`) after the rooms are chosen and before the manifest is validated for publish.

```
input: { manifest (rooms, final door), content (questions[].excerpts, concepts[].title), notesText }
citations(concept) = sum over all questions of the concept (primary, alternate, reserved door)
                     of content.questions[qid].excerpts.length
ranked = concepts in manifest order, stable-sorted by citations descending (ties keep manifest order)
for concept in ranked:
  title = content.concepts[concept].title.trim()
  if /^[A-Za-z]{4,8}$/ fails: continue
  if notesText has no whole-word match of title (case-insensitive, Unicode word boundary): continue
  return title.toUpperCase()
return null
```

Notes:

- Only concepts that are in the assembled manifest count. A concept that failed the checks is not ranked.
- "Whole word" uses the letters-only boundary `(?<![\p{L}\p{N}])title(?![\p{L}\p{N}])` with the `iu` flags, built from an escaped title. The title is already limited to A to Z letters by the first test, so no regex special characters can enter.
- If the learner edited the extracted text, the check runs on the edited text (the same notes the questions cite).
- A concept whose title fails a test is skipped and the next ranked concept is tested. The result is `null` only when no ranked concept passes.
- The word does not change the generated manifest ID (decision G), so the same notes give the same ID with or without a word.
- Samples are not picked by the rule. Their words are written into the sample data: HEART (`sample-crypt/human-heart.ts`), HTTPS (`sample-crypt/https.ts`), PRESS (`sample-crypt/printing-press.ts`). A test checks each against its notes. Sample manifest IDs follow decision K.

### Persistence, export and import

- The stored `Crypt_Record.manifest` carries `recallWord` when present. `schemaVersion` does not change: the field is additive and optional.
- The bundle parser (`mapper/crypt-bundle-parse.ts`) validates the manifest through `validateManifestForPublish`, so the schema change covers it.
- Event rows are validated by `isEvent`, which the web storage layer re-exports. The four new kinds pass there once `EVENT_KINDS` and the guard are updated.
- Replay always uses the manifest stored with the run (`persistence` Req on restore). A log recorded without recall events replays with no change, on any manifest. A run recorded before this feature has a manifest without `recallWord`, so `recall` is `null` for it.
- An older app reading a newer file fails on the strict manifest schema or on `isEvent`. That is accepted (see Out of scope in the requirements).

## Components and Interfaces

### Selectors (in `runtime/selectors.ts` or `runtime/recall-selectors.ts`)

```ts
recallLabel(state): 'arranged' | 'placed with help' | 'skipped' | null
sealsActive(state): boolean        // recall === null || recall.status !== 'pending'
recallTray(recall): readonly SigilState[]      // sigils not in slots, by position
trayOrder(sigilIds: readonly string[], runId: string): readonly string[]
```

`recallLabel` returns `null` when `recall` is `null`, `skipped` when the status is `skipped` or when the run has `escaped` with a `pending` status, and otherwise by `helpCount`.

### Tray order

`trayOrder` is a pure Fisher-Yates shuffle of the **movable** sigil IDs. The seed is a 32-bit FNV-1a hash of `runId`. The generator is mulberry32. If the result has two or more IDs and equals ascending position order, the first two entries are swapped, so the tray never shows the word. The web binding shows the movable sigils still in the tray, in this fixed order, so placing a sigil never reshuffles the rest. It lives in `runtime/recall-tray.ts`.

### UI states

Components live in `apps/web/src/features/crypt/`, one per file: `recall-card.tsx`, `recall-slot-row.tsx`, `recall-tray.tsx`, `recall-sigil.tsx`, `recall-controls.tsx`. `final-door-section.tsx` chooses what to show from `sealsActive(state)` and `state.recall`. The React binding in `apps/web/src/state/` maps UI actions to the four events through `room-event-mapper.ts`. Components never change state themselves.

| State | Card | Seals | Notes |
|-------|------|-------|-------|
| No puzzle (`recall` null) | Not shown | Active | No trace of the puzzle. |
| Pending, nothing picked | Title, slots, tray, "Place one sigil", "Skip the recall" | Visible, inactive | Focus on the first tray sigil. |
| Pending, a sigil picked | Picked sigil marked "Picked" (outline plus text); slots show "Place here" | Visible, inactive | `Escape` cancels. A second click on the same sigil also cancels. |
| Pending, a filled slot focused | "Return to tray" button on movable sigils | Visible, inactive | Preplaced sigils show "Fixed" and have no button. |
| Solved | Sigils flare once; `seal-press` plays; card keeps the word shown, with a "Continue to the seals" button | Active | Reduced motion: still change, no flare. |
| Skipped | Card closes | Active | No flare, no sound. |
| Escaped | Not shown | n/a | Autopsy shows the line. |

Layout: the card sits inside the full-screen stage, above the seals, and fits 1024 by 640 without scrollbars. At most 8 slots fit in one row at 44 px targets with spacing. Seal questions open in the shared station overlay, so the card never stacks with a seal question: seals are inactive until the card is resolved.

Sigil visuals: a bright sigil is a filled rune with a glow ring and the text "bright"; a cracked sigil is the same rune with a drawn crack line and the text "cracked". The letter is always printed. The state never relies on colour.

Captions: "The final recall…" shows as the card opens; "Every seal is something you were taught." shows when the seals become active. Both are fixed lines in `copy-recall.ts`.

### Accessibility notes

- The card is a region labelled by its title. Slots are a list; the tray is a list; every item is a button.
- Controls are pick-then-place. The recall reuses only the Ossuary Shelf's conventions (`bone-ordering-panel.tsx`): a button for each action, visible state text, the live-region announcement style, the 2 px focus ring and 44 px targets. It does not reuse the Move up and Move down buttons or the Alt+arrow move pattern. There is no drag. Names:
  - Tray sigil: "Sigil H, bright, from the Rune Tablet, in the tray".
  - Preplaced: "Sigil T, cracked, fixed in slot 5 of 5".
  - Slot: "Slot 2 of 5, empty" or "Slot 2 of 5, holds sigil E".
- Keyboard: Tab enters the tray, then the slots, then the two buttons. Inside the tray and the slot row, Left and Right arrows move focus (roving tabindex); Enter or Space picks a tray sigil or places the picked sigil in the focused slot; Escape cancels the pick. Focus stays on the slot after a placement and moves to the next tray sigil after a pick is spent.
- The polite live region announces: "Sigil E placed in slot 2.", "Sigil E back in the tray.", "A sigil was placed for you in slot 1.", "The recall is complete. The seals are awake.", "The recall was skipped. The seals are awake." No announcement says a placement is wrong.
- Focus: opens on the first tray sigil, returns to the first seal when the card closes. 2 px `--spectre-300` outline with offset.
- All targets are at least 44 by 44 px. No hover-only effect.
- Copy follows `tone.md`. The card never states that the word shows what was learned.
- axe runs on the card in four states (pending, picked, solved, skipped). Manual: keyboard-only play, 1024 by 640, 200% zoom, one screen reader pass.

## Data Models

### Manifest

```json
{
  "manifestId": "heart-sample-v1",
  "recallWord": "HEART",
  "rooms": [ { "roomId": "room-1", "lockSlots": [] } ],
  "finalDoor": { "slots": [] }
}
```

`recallWord` is optional. When it is absent, the field is not present at all (no `null`, no `undefined`). The Zod schema is `z.string().regex(/^[A-Z]{4,8}$/).optional()` on the existing strict object.

### State (`recall`)

State gains one field. `null` means no puzzle (no word, final door not entered, or no letter dropped).

```json
{
  "recall": {
    "word": "HEART",
    "status": "pending",
    "helpCount": 0,
    "sigils": [
      { "sigilId": "sigil-0", "position": 0, "letter": "H", "origin": "station", "slotId": "rune-1", "brightness": "bright" },
      { "sigilId": "sigil-1", "position": 1, "letter": "E", "origin": "station", "slotId": "seance-1", "brightness": "cracked" },
      { "sigilId": "sigil-2", "position": 2, "letter": "A", "origin": "station", "slotId": "bone-1", "brightness": "bright" },
      { "sigilId": "sigil-3", "position": 3, "letter": "R", "origin": "preplaced", "slotId": null, "brightness": "cracked" },
      { "sigilId": "sigil-4", "position": 4, "letter": "T", "origin": "preplaced", "slotId": null, "brightness": "cracked" }
    ],
    "slots": [null, null, null, "sigil-3", "sigil-4"]
  }
}
```

Types (in `runtime/state-types.ts`; the sigil and status types are in `runtime/recall-types.ts` to keep files short):

```ts
export type RecallStatus = 'pending' | 'solved' | 'skipped';
export interface SigilState {
  readonly sigilId: string;            // `sigil-${position}`
  readonly position: number;           // index in the word
  readonly letter: string;             // word[position]
  readonly origin: 'station' | 'preplaced';
  readonly slotId: string | null;      // the Lock_Slot that dropped it, null if preplaced
  readonly brightness: 'bright' | 'cracked';
}
export interface RecallState {
  readonly word: string;
  readonly status: RecallStatus;
  readonly helpCount: number;
  readonly sigils: readonly SigilState[];            // by position, length === word.length
  readonly slots: readonly (string | null)[];        // length === word.length; sigilId or null
}
```

Invariants (the properties in this spec check them):

- I1. `sigils.length === word.length`, and `sigils[i].letter === word[i]` and `sigils[i].position === i`.
- I2. `slots.length === word.length`. Every non-null entry names an existing sigil. No sigil appears in two slots.
- I3. Every preplaced sigil sits in its own slot (`slots[position] === sigilId`) in every state.
- I4. `status === 'pending'` implies the slots do not spell the word. `status === 'solved'` implies they do. A solved or skipped state never changes again, because every later recall event is rejected.
- I5. `helpCount` never decreases.

The Tray is derived: `sigils` whose `sigilId` is not in `slots`.

### Events (in `types.ts`)

```json
{ "kind": "RecallSigilPlaced", "sigilId": "sigil-2", "slotIndex": 0 }
{ "kind": "RecallSigilReturned", "slotIndex": 0 }
{ "kind": "RecallHelpUsed" }
{ "kind": "RecallSkipped" }
```

`EVENT_KINDS` gains the four names, in this order, after `FinalDoorEntered`. `isEvent` checks that `sigilId` is a string and `slotIndex` is a non-negative integer.

### New rejection kinds (added to `RuntimeErrorKind`)

`recall-unavailable` (no `recall`), `recall-resolved` (status is not `pending`), `recall-not-at-door`, `recall-unknown-sigil`, `recall-slot-out-of-range`, `recall-slot-locked` (preplaced sigil), `recall-slot-empty`. A left, finished or not-started run keeps its existing kinds (`run-left`, `run-finished`, `run-not-started`).

### New notice

`recallSolved` is added to the Outcome_Notice union. It is emitted once, by the event that causes `solved`.

## Error Handling

A recall event that fails a guard returns the existing typed rejection `{ ok: false, error: { kind } }`. A rejected recall event leaves the state unchanged: no slot, status, `helpCount` or notice changes, and nothing is added to the event log by the reducer. Guards run in this order, and the first failure decides the kind:

1. Run status: `run-not-started`, `run-left` or `run-finished` (the existing kinds).
2. `recall-not-at-door`: the final door has not been entered.
3. `recall-unavailable`: `recall` is `null` (no word, or no letter dropped).
4. `recall-resolved`: the status is `solved` or `skipped`, so no further recall event is accepted.
5. Argument checks: `recall-unknown-sigil` (no such sigil ID), `recall-slot-out-of-range` (slot index outside the word), `recall-slot-locked` (the target slot or the sigil is a preplaced sigil), `recall-slot-empty` (`RecallSigilReturned` on an empty slot).

A malformed recall event (a missing `sigilId`, or a `slotIndex` that is not a non-negative integer) is refused by `isEvent` and by `apply` with the existing `malformed-event` kind.

Final-door answer, skip and challenge events are never rejected with a `recall-*` kind (decision A). The web binding shows nothing different after a rejected event and does not announce it. A word that fails the selection rule is not an error: the crypt has no puzzle and the pipeline reports nothing.

## Correctness Properties

### Property 1: Escape is reachable from any final-door state

*For any* manifest with a Recall_Word, any pattern of settled stations, and any prefix of events taken after `FinalDoorEntered` (any mix of placements, returns, helps, skip, `RunLeft` and `RunResumed`), a finite sequence that uses no placement, return or help reaches `status: 'escaped'`, and the length is within the existing escape bound. Also: no door answer, skip or challenge event is ever rejected with a `recall-*` kind, and `RecallSkipped` is accepted whenever the status is `pending` and the run is not left.

**Validates: Requirements 1.1, 1.2, 1.4, 1.5**

### Property 2: The sigils always spell exactly the word

*For any* `recallWordArb` and `settlePatternArb`: (a) the letters of `recall.sigils` read by position equal the word, and the multiset of letters equals the multiset of the word; (b) the number of station sigils is `min(settled stations, word length)`, bright exactly for solved stations, and the rest are preplaced and cracked; (c) after any sequence of placement, return and help events, invariants I1 to I5 hold; (d) while `status` is `pending` the slot letters do not spell the word, and the event that makes them spell it sets `solved` and emits `recallSolved` once; (e) from any state, at most `word.length` `RecallHelpUsed` events reach `solved`; (f) `trayOrder` is a permutation of the movable sigil IDs, the same for the same `runId`, and not ascending when it has two or more IDs.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 6.5, 6.6, 6.7, 6.8, 6.9, 8.5**

### Property 3: Save and resume keep the puzzle state

*For any* event log that includes recall events: (a) `events.reduce(apply, initial)` gives a `recall` deep-equal to the one from applying the events one by one; (b) inserting `RunLeft` then `RunResumed` at any point gives the same `recall`; (c) `JSON.parse(JSON.stringify(state))` has a `recall` deep-equal to the original and contains no Set, Map, Date, function or `undefined`; (d) each event survives `JSON.parse(JSON.stringify(event))` and passes `isEvent`; (e) a run written and restored through the persistence layer in-memory fake gives the same `recall`.

**Validates: Requirements 6.2, 6.13, 8.1, 8.2, 8.3, 8.4, 8.6**

### Property 4: Old saves still load

*For any* manifest without `recallWord` and any log from the existing arbitraries, `state.recall` is `null`, and the state with the `recall` field removed equals the state the reducer gave before this spec. The test checks this against a pinned set of expected states recorded from the existing reducer before the change (task 1.1 records them). A log with no recall events replays without error on a manifest that has a word.

**Validates: Requirements 7.1, 7.5, 7.6**

### Property 5: Word selection

*For any* generated crypt content and notes: (a) the result is `null` or a string matching `^[A-Z]{4,8}$` that appears in the notes as a whole word, case-insensitively; (b) when it is not `null`, it is the uppercased title of the first concept in rank order (citations descending, ties in manifest order) whose title passes every check, and every concept ranked before that one fails at least one check; (c) it is `null` iff no ranked concept passes; (d) a failing top concept never makes the result `null` while a lower-ranked concept passes; (e) calling it twice gives the same result.

**Validates: Requirements 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 4.5**

### Property 6: The rendered final door always offers a way out

*For any* `RecallState` (status `pending`, `solved` or `skipped`; any arrangement of sigils in the slots; any `helpCount`), and for `recall: null`, the rendered final door has active seals, or a "Skip the recall" button that is visible, enabled and reachable by keyboard (it is in the Tab order, has no negative `tabindex`, and is not inside a hidden or inert region). When the seals are not active, activating the button by click, and by Enter or Space, applies `RecallSkipped`, and the seals are then active. When the status is `solved` or `skipped`, the seals are active.

The generator `recallStateArb` builds states by applying random placement, return and help events to a created recall (and, for `skipped`, a skip), so every generated state is reachable and satisfies I1 to I5. It lives in `apps/web/src/features/crypt/` beside the test and uses the reducer exported from core.

**Validates: Requirements 1.3, 1.7, 9.2**

## Testing strategy

Vitest and fast-check in `packages/core`, except Property 6, which renders the final door in `apps/web`. No test calls a model.

Support code in `test-support/`:

- `recall-arbitraries.ts`: `recallWordArb` (4 to 8 letters from A to Z, with repeats allowed), `settlePatternArb` (a list of `solved | settled | challenged` of length 0 to 20), `recallEventArb`.
- `manifest-fixture.ts`: `buildManifest` gains `recallWord` as an option.
- `escape-driver.ts`: a policy `neverSolveRecall` that uses only `RecallSkipped` (or nothing) at the door.
- `runtime-model-commands.ts`: new commands for the four events so the model-based test covers them.

### Example-based tests

- Placement into an occupied slot returns the old sigil to the tray; placement of a sigil from another slot empties that slot.
- Placing on a preplaced slot is rejected with `recall-slot-locked`, state unchanged.
- Duplicate letters: PRESS solved with the two S sigils swapped.
- HEART with two solved stations and one skipped: sigils 0 and 1 bright, 2 cracked, 3 and 4 preplaced.
- Zero stations covered gives `recall: null`.
- `recallSolved` appears exactly once.
- Sample words HEART, HTTPS, PRESS appear in their notes.
- Autopsy labels for arranged, placed with help, skipped, and pending-at-escape.
- Component tests for each UI state; keyboard-only run; no `draggable` attribute or drag handler in the card (a test greps the rendered DOM and the component source).

## As built (Step 6, December 2026)

Where the build differs from the plan above, or settles a question it left open:

- **Sample IDs (decision K).** Task 5.1 found that starting a sample does not reuse a stored record: it saves its freshly built crypt under its manifest ID, and a different crypt already stored under that ID is refused as `manifest-conflict`, so a returning learner's run would stop saving. The bump was made: `LEGACY_SAMPLE_MANIFEST_IDS` holds two older IDs per sample (unsuffixed, then `-v2`), `-v3` is the ID in `SAMPLE_MANIFEST_IDS`, and each ID resolves to its own build (`SampleVersion` in `sample-builder.ts`). The unnamed notes-book practice run still builds the original `human-heart-sample`, which has no word.
- **`recallLabel`** returns `null` while the recall is pending and the run has not escaped (there is no Autopsy then), `skipped` once a pending recall meets the escape.
- **Components.** The door view is `features/crypt/final-door.tsx` (the design's `final-door-section.tsx` is the Autopsy's final-door section). The card is `recall-card.tsx` with `recall-slot-row.tsx`, `recall-tray.tsx`, `recall-sigil.tsx` and `recall-controls.tsx`; the tray order comes from `selectTray` in `apps/web/src/state/room-selectors.ts`.
- **Names.** Sigil and slot buttons take their accessible name from their own text (the letter and "bright" or "cracked" are visible; the rest is visually hidden), so the visible label is always inside the name. "Return to tray" is named "Return to tray: sigil E from slot 2".
- **Announcements.** Pick, cancel, place, return, help and skip are read through the lock announcer; the solve is read once from the `recallSolved` notice.
- **A door with no seals** escapes as it is entered, so its recall is created but never shown, and the Autopsy reads `skipped`.
- **Tray scatter (Step 8).** The tray uses `recallTrayOrder`: `trayOrder` of the movable sigils, reshuffled with `runId#1`, `runId#2`, ... while no more than two sigils sit away from their own word position (letters compared), until at least half and at least three are out of place (`trayScatterNeeded`). It stays a pure function of the sigils and the run ID; repeated letters keep the most scattered order tried. The human-heart run that showed H E R A now never shows a nearly spelled word.
- **Seal labels (Step 8).** A haunted seal's ghost sits inside its own seal, and the "Haunted: ..." line is cut to one line (the full title is in the seal's name), so the label never touches the ghost of the seal below.
- **Live region (Step 8).** A panel action's message (pick, place, return, help, skip) is said at once and replaces any older line still being read or waiting, so the region always reads the latest action, once.
