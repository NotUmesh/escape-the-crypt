# Requirements Document

## Introduction

The final recall is a small word puzzle at the final door, shown before the seals. Each room station the learner settled drops one letter sigil. The learner arranges the sigils into a word taken from their own notes. Solving it opens the seals with a flourish. Skipping it, or asking for help, opens them too.

The puzzle is built to three rules from decision D17 in `docs/briefs/final-steps-dec2.md` (Step 6, item 3):

1. It never blocks escape.
2. It uses click and keyboard only. There is no drag.
3. The word comes from the learner's notes.

This spec covers the optional `recallWord` on a crypt manifest, the rule that picks it for generated crypts, the sample words, the reducer events and state, saving and resuming, the Autopsy line, the card and its controls, and the fixed copy. It extends the room runtime (`.kiro/specs/room-runtime/`) and the persistence layer (`.kiro/specs/persistence/`). It does not reopen either.

The puzzle is not a learning outcome. It does not change a concept's outcome, the candle count or the score. It makes no claim about learning.

## Glossary

- **Recall_Word**: The optional `recallWord` string on a `CryptManifest`. Four to eight letters, A to Z, uppercase.
- **Final_Recall**: The puzzle at the final door.
- **Station**: A Lock_Slot in a room (a Return_Slot is not a Station).
- **Settled_Station**: A Station whose Slot_Status is `solved`, `settled` or `challenged`. At the final door every Station of every played room is a Settled_Station.
- **Station_Order**: Rooms in manifest order, then Lock_Slots in the order they appear in their room.
- **Sigil**: One letter token of the Final_Recall. It has a `sigilId`, a `letter` and a `position` (its index in the Recall_Word).
- **Bright_Sigil**: A Sigil dropped by a `solved` Station.
- **Cracked_Sigil**: A Sigil dropped by a `settled` or `challenged` Station, or a Preplaced_Sigil.
- **Preplaced_Sigil**: A Sigil for a letter position that no Station covers. It starts in its own slot and cannot be moved.
- **Slot_Row**: The row of empty slots, one per letter of the Recall_Word, numbered from 0.
- **Tray**: The Sigils that are not in a slot, shown in a deterministic shuffled order.
- **Recall_Status**: `pending`, `solved` or `skipped`.
- **Help_Count**: The number of times "Place one sigil" was used in this run.
- **Recall_Label**: The Autopsy line: `arranged`, `placed with help` or `skipped`.
- **Run_ID**: The run identifier the web binding already holds. The shuffle uses it as a seed. The reducer never sees it.
- **Ossuary_Shelf_Conventions**: The conventions of the bone ordering station in `apps/web/src/features/crypt/bone-ordering-panel.tsx` that the recall reuses: a button for each action, state shown as visible text, the live-region announcement style, the 2 px focus ring and 44 px targets. The recall does not reuse that station's Move up and Move down buttons or its Alt+arrow move pattern.

## Requirements

### Requirement 1: Escape is always possible

**User Story:** As a learner, I want to leave the crypt whether or not I solve the puzzle, so that a word game never traps me.

#### Acceptance Criteria

1. THE Runtime SHALL accept every Final_Door answer, skip and challenge event whatever the Recall_Status is, and SHALL NOT reject any of them with a recall error kind.
2. WHILE the Recall_Status is `pending`, WHEN `RecallSkipped` is applied at the final door, THE Runtime SHALL set the Recall_Status to `skipped`.
3. THE interface SHALL show "Skip the recall" on the card for as long as the Recall_Status is `pending`, with no condition on Help_Count or placements.
4. THE Runtime SHALL decide that the run has escaped by the same rule as before this spec (no open Final_Door slot). The Recall_Status SHALL NOT be an input to that rule.
5. FROM any reachable state in which the final door has been entered, a finite sequence of events that contains no recall event other than `RecallSkipped` SHALL lead to the Escaped status.
6. IF the Recall_Status is `pending` when the run escapes, THEN THE Autopsy SHALL report the Recall_Label as `skipped`.
7. THE interface SHALL NOT require the learner to use a pointer drag, a timer, a hover, or any input other than a click or the keyboard to reach the seals.

### Requirement 2: No drag

**User Story:** As a learner who cannot drag, I want every action by click or keyboard, so that I can finish the puzzle.

#### Acceptance Criteria

1. THE interface SHALL let the learner place a Sigil by two steps: pick a Sigil, then pick a slot.
2. THE interface SHALL let the learner do the same with the keyboard: arrow keys move focus between Sigils and slots, Enter or Space picks or places, and Escape cancels a pick.
3. THE interface SHALL NOT bind any drag event (`dragstart`, `pointermove` as a drag, `draggable`) to a Sigil or slot, and SHALL NOT offer drag as an extra.
4. THE interface SHALL offer "Return to tray" on every filled slot that is not a Preplaced_Sigil.
5. THE interface SHALL reuse only the Ossuary_Shelf_Conventions: a button for each action, state shown as visible text, announcements in the same live-region style, the 2 px focus ring, and targets of at least 44 by 44 px. THE interface SHALL keep pick-then-place (2.1 and 2.2) and SHALL NOT use Move up, Move down or Alt+arrow moves to place a Sigil.
6. THE interface SHALL NOT time the puzzle.

### Requirement 3: The word comes from the notes

**User Story:** As a learner, I want the word to be one my notes taught me, so that the puzzle belongs to my material.

#### Acceptance Criteria

1. THE CryptManifest SHALL carry `recallWord` as an optional field. WHEN it is absent, THE crypt SHALL have no Final_Recall.
2. WHEN `recallWord` is present, THE Manifest schema SHALL accept it only if it matches `^[A-Z]{4,8}$`.
3. WHEN the pipeline assembles a generated crypt, THE pipeline SHALL pick the Recall_Word by the Selection_Rule in Requirement 4 and SHALL write it into the manifest before the manifest is published.
4. FOR every generated crypt that has a Recall_Word, the notes SHALL contain that word as a whole word, compared without regard to case. A word that fails this check SHALL NOT be used.
5. THE three sample crypts SHALL carry these words: HEART for the human heart sample, HTTPS for the HTTPS sample, PRESS for the printing press sample.
6. THE tests SHALL check that each sample word appears as a whole word in that sample's notes.
7. THE Runtime and the interface SHALL NOT generate, translate or alter the word at play time. THE word SHALL NOT come from a model call during play.
8. THE published manifest SHALL stay immutable. No event SHALL change the Recall_Word.

### Requirement 4: Selection rule for generated crypts

**User Story:** As a learner, I want a puzzle only when my notes give a good word, so that I never get a made-up one.

#### Acceptance Criteria

1. THE pipeline SHALL rank the crypt's concepts by citation count: the number of evidence excerpts across all questions of the concept (primary, alternate and reserved final-door questions) in the crypt content. Ties SHALL go to the concept that comes first in manifest order.
2. THE pipeline SHALL test the ranked concepts in rank order and SHALL take the first concept whose title passes every test in 4.3. A concept whose title fails a test SHALL NOT stop the search.
3. THE title passes only if all of these hold: it is a single token with no whitespace or punctuation; it has four to eight letters; every letter is A to Z once uppercased; it appears in the notes as a whole word, compared without regard to case.
4. IF a concept's title passes, THEN THE pipeline SHALL set `recallWord` to that title uppercased. IF no ranked concept passes, THEN THE pipeline SHALL leave `recallWord` absent and SHALL NOT report an error or a notice.
5. THE rule SHALL be a pure function. The same crypt content and notes SHALL give the same result.
6. THE rule SHALL NOT call a model.
7. THE rule SHALL NOT change which questions a crypt holds, their order, or any check.

### Requirement 5: Sigils spell exactly the word

**User Story:** As a learner, I want the sigils to add up to the word, so that the puzzle is always solvable.

#### Acceptance Criteria

1. WHEN the final door is entered and the manifest has a Recall_Word, THE Runtime SHALL derive one Sigil per letter of the word, with `position` 0 to length minus 1 and `letter` equal to the letter at that position.
2. THE Runtime SHALL assign the Sigil at position `i` to the `i`-th Settled_Station in Station_Order, for each `i` below the number of Settled_Stations or the word length, whichever is smaller. A Sigil from a `solved` Station SHALL be a Bright_Sigil. A Sigil from any other Settled_Station SHALL be a Cracked_Sigil.
3. THE Runtime SHALL make every Sigil at a position that no Station covers a Preplaced_Sigil, placed in its own slot.
4. THE Runtime SHALL NOT drop more than one Sigil from a Station, and SHALL NOT drop a Sigil from a Return_Slot.
5. THE letters of all Sigils SHALL be exactly the letters of the Recall_Word, with the same count for each letter.
6. WHEN every Station has been counted and no Sigil would be dropped by a Station (no Settled_Station), THE Runtime SHALL create no Final_Recall.
7. THE Final_Recall SHALL be solved when the letters in the slots, read from slot 0, spell the Recall_Word. Two Sigils with the same letter SHALL be interchangeable.
8. THE Runtime SHALL accept any placement, including a placement that does not match the word. A wrong placement SHALL have no penalty and SHALL NOT be reported as wrong.

### Requirement 6: Reducer events and state

**User Story:** As the engine, I want the puzzle to be part of the event log, so that state stays one pure function of the log.

#### Acceptance Criteria

1. THE Event union SHALL gain `RecallSigilPlaced { sigilId, slotIndex }`, `RecallSigilReturned { slotIndex }`, `RecallHelpUsed` and `RecallSkipped`.
2. THE State SHALL gain `recall`, which is `null` or a `RecallState` as described in `design.md`. It SHALL be plain JSON: no Set, Map, Date, function or `undefined`.
3. THE Runtime SHALL create `recall` when `FinalDoorEntered` is applied (see 5.1 to 5.6). It SHALL create it once. Entering again SHALL NOT change it.
4. THE Runtime SHALL reject a recall event, with a typed rejection and no change to state, in these cases: the run is left, finished or not started; the final door has not been entered; `recall` is `null`; the Recall_Status is not `pending`; the sigil ID or slot index does not exist; the target slot holds a Preplaced_Sigil.
5. WHEN `RecallSigilPlaced` is applied, THE Runtime SHALL put the Sigil in the slot. IF the Sigil was in another slot, THEN THE Runtime SHALL empty that slot. IF the target slot held a movable Sigil, THEN THAT Sigil SHALL return to the Tray.
6. WHEN `RecallSigilReturned` is applied to a filled slot, THE Runtime SHALL move its Sigil to the Tray. Applied to an empty slot, it SHALL be rejected.
7. WHEN `RecallHelpUsed` is applied, THE Runtime SHALL fill the left-most slot whose letter is wrong, with a Sigil of the right letter, and SHALL add 1 to Help_Count. Help SHALL be unlimited and SHALL NOT be scored.
8. THE Runtime SHALL choose the helping Sigil without randomness: a Tray Sigil of the right letter with the lowest position, otherwise the Sigil of the right letter in a wrong slot with the lowest position.
9. WHEN a placement or a help makes the slots spell the word, THE Runtime SHALL set the Recall_Status to `solved` and SHALL return a `recallSolved` Outcome_Notice, once.
10. THE `RecallSkipped` event SHALL set the Recall_Status to `skipped` and SHALL leave the slots as they are.
11. THE Recall_Label SHALL be derived: `skipped` when the status is `skipped`; `placed with help` when it is `solved` and Help_Count is above 0; `arranged` when it is `solved` and Help_Count is 0.
12. THE puzzle SHALL NOT change `candleCount`, `judgedAnswerCount`, any concept outcome, any ghost or any slot status.
13. THE new event kinds SHALL be added to `EVENT_KINDS` and the `isEvent` guard, with field checks, so that a stored event row is validated at the storage boundary.

### Requirement 7: Old saves still load

**User Story:** As a returning learner, I want my earlier saved runs and exported books to open as they did, so that an update never breaks them.

#### Acceptance Criteria

1. WHEN a run's manifest has no `recallWord`, THE Runtime SHALL give `recall: null`, and every other State field SHALL equal what the runtime before this spec gave for the same log.
2. THE persistence layer SHALL replay a saved run against the manifest stored with it. It SHALL NOT replace that manifest with a newer one.
3. THE `schemaVersion` of stored records SHALL NOT change. `recallWord` SHALL be optional in the stored manifest and in the export and import format.
4. WHEN an export file or a stored crypt record has no `recallWord`, THE parsers SHALL accept it.
5. WHEN an event log contains none of the four recall events, THE Runtime SHALL replay it without error, whatever the manifest.
6. THE existing room-runtime and persistence property tests SHALL still pass with no change to their expected values.
7. IF a stored event row has an unknown recall field, THEN THE storage boundary SHALL reject it the way it rejects any malformed event today.
8. IF starting a sample would reuse a crypt record already stored under the same manifest ID, THEN THE legacy sample ID table SHALL hold several IDs per sample, each older ID SHALL still resolve to the builder that made it, and each sample SHALL get a `-v3` ID whose build carries the word, so that returning learners get the sample word. THE lookups from a manifest ID to its sample and to its builder SHALL resolve the unsuffixed, `-v2` and `-v3` IDs. Runs saved under an older ID SHALL still replay against their stored manifest, with `recall: null` for the unsuffixed and `-v2` IDs.
9. THE `recallWord` SHALL NOT change the manifest ID of a generated crypt.

### Requirement 8: Save and resume keep the puzzle

**User Story:** As a learner, I want to close the tab mid-puzzle and come back to the same arrangement.

#### Acceptance Criteria

1. THE Final_Recall state SHALL be a pure function of the manifest, the run settings and the event log. THE binding SHALL persist the four recall events like any other event.
2. FOR every event log, replaying it from `initial` SHALL give a `recall` deep-equal to the `recall` held before the reload.
3. WHEN `RunLeft` and `RunResumed` are applied anywhere in the log, THE `recall` value SHALL be the same as without them.
4. WHEN a `State` is written with `JSON.stringify` and read with `JSON.parse`, THE `recall` value SHALL be deep-equal to the original.
5. THE Tray order SHALL be a pure function of the Sigil IDs and the Run_ID, so it is the same after a reload. IT SHALL NOT be stored in State or in an event.
6. THE export and import of a run SHALL keep the recall events in the log.

### Requirement 9: The card and the door sequence

**User Story:** As a learner, I want the puzzle before the seals, in the same dark room, and the seals to wake when I finish.

#### Acceptance Criteria

1. WHEN the final door is entered and the Recall_Status is `pending`, THE interface SHALL show the card titled "THE FINAL RECALL" with the Slot_Row, the Tray, "Place one sigil" and "Skip the recall", before the seals are active.
2. WHILE the Recall_Status is `pending`, THE seals SHALL be visible but inactive, and THE interface SHALL NOT remove the "Skip the recall" button.
3. WHEN the Recall_Status becomes `solved`, THE interface SHALL flare the sigils, play the `seal-press` sound, and make the seals active.
4. WHEN the Recall_Status becomes `skipped`, THE interface SHALL make the seals active, with no flare and no sound.
5. WHEN the manifest has no Recall_Word or `recall` is `null`, THE interface SHALL show the seals active with no card and no trace of the puzzle.
6. THE card SHALL fit the full-screen stage without scrollbars at 1024 by 640 and up.
7. THE interface SHALL show Bright_Sigils and Cracked_Sigils differently by shape and a text label, not by colour alone.
8. WHEN a lock question for a seal is opened, THE puzzle card SHALL NOT be on screen.
9. WHEN `prefers-reduced-motion` is on, THE flare SHALL be replaced by a still change of state.

### Requirement 10: The Autopsy line

**User Story:** As a learner, I want the report to mention the puzzle plainly, without it counting for anything.

#### Acceptance Criteria

1. WHEN `recall` is not `null`, THE Autopsy SHALL show "Final recall: HEART (arranged)", "Final recall: HEART (placed with help)" or "Final recall: HEART (skipped)", with the run's word.
2. WHEN `recall` is `null`, THE Autopsy SHALL NOT show a Final recall line.
3. THE Autopsy SHALL keep this line outside the learning outcomes, the counts of first-try correct, assisted, retried, challenged and review due, and the candle count.
4. THE saved Autopsy of a past run SHALL show the line from the saved log in the same way.

### Requirement 11: Copy, tone and honesty

**User Story:** As a learner, I want plain, kind words, with no claim about what the puzzle does for me.

#### Acceptance Criteria

1. THE fixed copy SHALL live in `packages/core/src/copy-recall.ts` and include the card title "THE FINAL RECALL", "Place one sigil", "Skip the recall", the slot and sigil accessible names, and the live-region messages.
2. THE Crypt Keeper captions SHALL be "The final recall…" followed by "Every seal is something you were taught." They SHALL be fixed lines, never generated, with no voice.
3. THE copy SHALL follow `.kiro/steering/tone.md`. It SHALL NOT scold a wrong placement, and SHALL NOT use the words listed in `evidence-and-honesty.md` under "Language we never use".
4. THE copy SHALL NOT say the puzzle shows what the learner has learned or retained.

### Requirement 12: Accessibility

**User Story:** As a learner using a keyboard or a screen reader, I want the puzzle to be fully usable.

#### Acceptance Criteria

1. THE card SHALL meet WCAG 2.2 AA and `.kiro/steering/accessibility.md`.
2. WHEN the card opens, THE focus SHALL move to the first Tray Sigil (or "Skip the recall" if the Tray is empty). WHEN the card closes, THE focus SHALL move to the first seal.
3. EVERY Sigil and slot SHALL have an accessible name that states letter, state and place, for example "Sigil H, bright, from the Rune Tablet, in the tray" and "Slot 2 of 5, empty".
4. A placement, a return, a help, a solve and a skip SHALL each be announced once in the polite live region.
5. FOCUS SHALL be visible with the 2 px `--spectre-300` outline and offset, and focus order SHALL follow the visual order.
6. NO state SHALL be shown by colour alone.
7. THE axe check SHALL pass on the card in each state: pending, a Sigil picked, solved, skipped.

## Out of scope

- Scoring, timers, leaderboards, streaks, or any effect on candles or concept outcomes.
- A model call at play time, or a word the learner types.
- A second puzzle word, hints beyond "Place one sigil", or a retry limit.
- Words in a language other than English, or words with letters outside A to Z.
- Changing the seals, the final door questions, ghosts, or the Autopsy outcome counts.
- Importing a run exported by a newer app into an older app (the older app's strict schema refuses the new event kinds).
