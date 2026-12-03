import type { Event } from '../types';
import { recallSolved } from './notices';
import { findSigil, letterOf, spells } from './recall-sigils';
import type { RecallState } from './recall-types';
import { accept, reject } from './result';
import type { ApplyResult } from './result';
import type { State } from './state-types';

type PlacedEvent = Extract<Event, { kind: 'RecallSigilPlaced' }>;
type ReturnedEvent = Extract<Event, { kind: 'RecallSigilReturned' }>;

/**
 * The guards every recall event shares, after the run-status guards in `apply`: the door entered,
 * a recall to play, still pending. Returns the recall, or the rejection.
 */
function pendingRecall(state: State): RecallState | ApplyResult {
  if (!state.atFinalDoor) return reject('recall-not-at-door');
  if (state.recall === null) return reject('recall-unavailable');
  if (state.recall.status !== 'pending') return reject('recall-resolved');
  return state.recall;
}

function isRecall(value: RecallState | ApplyResult): value is RecallState {
  return 'word' in value;
}

const isPreplaced = (recall: RecallState, sigilId: string | null): boolean =>
  sigilId !== null && findSigil(recall, sigilId)?.origin === 'preplaced';

/** Writes new slots and, when they now spell the word, marks it solved with one `recallSolved`. */
function settleSlots(state: State, recall: RecallState, slots: readonly (string | null)[], helps = 0): ApplyResult {
  const solved = spells(recall, slots);
  const next: RecallState = { ...recall, slots, helpCount: recall.helpCount + helps, status: solved ? 'solved' : 'pending' };
  return accept({ ...state, recall: next }, solved ? [recallSolved()] : []);
}

/**
 * Put a sigil in a slot (Requirement 6.5). Its old slot empties; a movable sigil already in the
 * target goes back to the tray. Any letter may go anywhere: a placement is never judged.
 */
export function handleRecallPlaced(state: State, event: PlacedEvent): ApplyResult {
  const recall = pendingRecall(state);
  if (!isRecall(recall)) return recall;
  if (findSigil(recall, event.sigilId) === undefined) return reject('recall-unknown-sigil');
  if (event.slotIndex >= recall.slots.length) return reject('recall-slot-out-of-range');
  if (isPreplaced(recall, event.sigilId) || isPreplaced(recall, recall.slots[event.slotIndex] ?? null)) {
    return reject('recall-slot-locked');
  }
  const slots = recall.slots.map((id, index) =>
    index === event.slotIndex ? event.sigilId : id === event.sigilId ? null : id,
  );
  return settleSlots(state, recall, slots);
}

/** Take a movable sigil out of a slot, back to the tray (Requirement 6.6). */
export function handleRecallReturned(state: State, event: ReturnedEvent): ApplyResult {
  const recall = pendingRecall(state);
  if (!isRecall(recall)) return recall;
  if (event.slotIndex >= recall.slots.length) return reject('recall-slot-out-of-range');
  const held = recall.slots[event.slotIndex] ?? null;
  if (held === null) return reject('recall-slot-empty');
  if (isPreplaced(recall, held)) return reject('recall-slot-locked');
  return settleSlots(state, recall, recall.slots.map((id, index) => (index === event.slotIndex ? null : id)));
}

/**
 * "Place one sigil" (Requirements 6.7, 6.8): fill the left-most slot whose letter is wrong with a
 * sigil of the right letter, from the tray first (lowest position), else from a wrong slot (lowest
 * position). Unlimited and not scored; no randomness. One always exists while the recall is pending.
 */
export function handleRecallHelp(state: State): ApplyResult {
  const recall = pendingRecall(state);
  if (!isRecall(recall)) return recall;
  const target = recall.slots.findIndex((id, index) => letterOf(recall, id) !== recall.word[index]);
  const letter = recall.word[target];
  if (target < 0 || letter === undefined) return reject('recall-resolved');
  const wrongSlot = (sigilId: string): boolean => {
    const at = recall.slots.indexOf(sigilId);
    return at >= 0 && recall.word[at] !== letter;
  };
  const candidates = recall.sigils.filter((s) => s.letter === letter && s.origin !== 'preplaced');
  const candidate =
    candidates.find((s) => !recall.slots.includes(s.sigilId)) ?? candidates.find((s) => wrongSlot(s.sigilId));
  if (candidate === undefined) return reject('recall-resolved');
  const slots = recall.slots.map((id, index) =>
    index === target ? candidate.sigilId : id === candidate.sigilId ? null : id,
  );
  return settleSlots(state, recall, slots, 1);
}

/** "Skip the recall" (Requirement 6.10): the seals open; the slots stay as they are. */
export function handleRecallSkipped(state: State): ApplyResult {
  const recall = pendingRecall(state);
  if (!isRecall(recall)) return recall;
  return accept({ ...state, recall: { ...recall, status: 'skipped' } });
}
