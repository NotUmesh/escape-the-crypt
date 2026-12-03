import { describe, expect, it } from 'vitest';
import { buildManifest } from '../test-support/manifest-fixture';
import { SETTINGS } from '../test-support/run-settings';
import { playToDoor } from '../test-support/recall-door';
import { startRun, step } from '../test-support/sequence-support';
import type { Event, RuntimeErrorKind } from '../types';
import { apply } from './apply';
import { initial } from './initial';
import type { State } from './state-types';

// final-recall-sigils task 3.4. One room of three stations, two reserved door questions.
function atDoor(word: string, wrongFirst = false): State {
  const manifest = buildManifest({ rooms: 1, conceptsPerRoom: 3, recallWord: word, alternates: false });
  return playToDoor(manifest, wrongFirst ? ['wrong'] : []).state;
}
const placed = (sigilId: string, slotIndex: number): Event => ({ kind: 'RecallSigilPlaced', sigilId, slotIndex });
const returned = (slotIndex: number): Event => ({ kind: 'RecallSigilReturned', slotIndex });
const HELP: Event = { kind: 'RecallHelpUsed' };
const SKIP: Event = { kind: 'RecallSkipped' };

function run(state: State, events: readonly Event[]): { state: State; solvedNotices: number } {
  let solvedNotices = 0;
  for (const event of events) {
    const r = step(state, event);
    state = r.state;
    solvedNotices += r.notices.filter((n) => n.kind === 'recallSolved').length;
  }
  return { state, solvedNotices };
}

function expectRejected(state: State, event: Event, kind: RuntimeErrorKind): void {
  const before = JSON.stringify(state);
  const r = apply(state, event);
  expect(r).toEqual({ ok: false, error: { kind } });
  expect(JSON.stringify(state)).toBe(before);
}

describe('the recall at the door', () => {
  it('is created on entering the door: three station sigils, two preplaced', () => {
    const state = atDoor('HEART', true);
    expect(state.recall?.sigils.map((s) => `${s.letter}:${s.origin}:${s.brightness}`)).toEqual([
      'H:station:cracked', 'E:station:bright', 'A:station:bright', 'R:preplaced:cracked', 'T:preplaced:cracked',
    ]);
    expect(state.recall?.slots).toEqual([null, null, null, 'sigil-3', 'sigil-4']);
    // Entering again changes nothing.
    expect(step(state, { kind: 'FinalDoorEntered' }).state).toBe(state);
  });

  it('places into an occupied slot, sending the old sigil back to the tray; moves a sigil between slots', () => {
    const start = atDoor('HEART');
    const a = run(start, [placed('sigil-1', 0), placed('sigil-2', 0)]).state;
    expect(a.recall?.slots).toEqual(['sigil-2', null, null, 'sigil-3', 'sigil-4']);
    const b = run(a, [placed('sigil-2', 2)]).state;
    expect(b.recall?.slots).toEqual([null, null, 'sigil-2', 'sigil-3', 'sigil-4']);
    const c = run(b, [returned(2)]).state;
    expect(c.recall?.slots).toEqual([null, null, null, 'sigil-3', 'sigil-4']);
    expect(c.recall?.status).toBe('pending');
  });

  it('solves by placement, once, with one recallSolved, and then refuses every recall event', () => {
    const result = run(atDoor('HEART'), [placed('sigil-1', 0), placed('sigil-0', 0), placed('sigil-1', 1), placed('sigil-2', 2)]);
    expect(result.state.recall?.status).toBe('solved');
    expect(result.state.recall?.helpCount).toBe(0);
    expect(result.solvedNotices).toBe(1);
    for (const event of [placed('sigil-0', 1), returned(0), HELP, SKIP]) expectRejected(result.state, event, 'recall-resolved');
  });

  it('accepts swapped duplicate letters as solved (PRESS with its two S)', () => {
    const manifest = buildManifest({ rooms: 2, conceptsPerRoom: 3, recallWord: 'PRESS', alternates: false });
    const state = playToDoor(manifest).state;
    const solved = run(state, [placed('sigil-0', 0), placed('sigil-1', 1), placed('sigil-2', 2), placed('sigil-4', 3), placed('sigil-3', 4)]);
    expect(solved.state.recall?.status).toBe('solved');
  });

  it('helps from the tray, then from a wrong slot, counting each help, and solves', () => {
    const start = run(atDoor('HEART'), [placed('sigil-0', 1)]).state; // H in the E slot
    const one = step(start, HELP);
    // Slot 0 needs H; the only H sits in slot 1 (wrong), so it moves.
    expect(one.state.recall?.slots).toEqual(['sigil-0', null, null, 'sigil-3', 'sigil-4']);
    const two = step(one.state, HELP);
    expect(two.state.recall?.slots).toEqual(['sigil-0', 'sigil-1', null, 'sigil-3', 'sigil-4']);
    const three = step(two.state, HELP);
    expect(three.state.recall?.status).toBe('solved');
    expect(three.state.recall?.helpCount).toBe(3);
    expect(three.notices).toEqual([{ kind: 'recallSolved' }]);
  });

  it('skips, leaving the slots as they were', () => {
    const start = run(atDoor('HEART'), [placed('sigil-2', 0)]).state;
    const skipped = step(start, SKIP).state;
    expect(skipped.recall).toEqual({ ...start.recall, status: 'skipped' });
  });

  it('refuses each bad event with its kind and leaves the state unchanged', () => {
    const state = atDoor('HEART');
    expectRejected(state, placed('sigil-9', 0), 'recall-unknown-sigil');
    expectRejected(state, placed('sigil-0', 5), 'recall-slot-out-of-range');
    expectRejected(state, returned(7), 'recall-slot-out-of-range');
    expectRejected(state, placed('sigil-0', 3), 'recall-slot-locked');
    expectRejected(state, placed('sigil-3', 0), 'recall-slot-locked');
    expectRejected(state, returned(3), 'recall-slot-locked');
    expectRejected(state, returned(0), 'recall-slot-empty');
    expectRejected(state, { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: -1 } as Event, 'malformed-event');
  });

  it('refuses recall events before the door, without a recall, while left and after escape', () => {
    const manifest = buildManifest({ rooms: 1, conceptsPerRoom: 3, recallWord: 'HEART', alternates: false });
    expectRejected(initial(manifest, SETTINGS), SKIP, 'run-not-started');
    expectRejected(startRun(manifest), SKIP, 'recall-not-at-door');
    const plain = buildManifest({ rooms: 1, conceptsPerRoom: 3, alternates: false });
    const noWord = playToDoor(plain).state;
    expect(noWord.recall).toBeNull();
    expectRejected(noWord, HELP, 'recall-unavailable');
    const left = step(atDoor('HEART'), { kind: 'RunLeft' }).state;
    expectRejected(left, SKIP, 'run-left');
    let escaped = atDoor('HEART');
    for (const slot of escaped.finalDoor.slots) escaped = step(escaped, { kind: 'Skipped', slotId: slot.slotId }).state;
    expect(escaped.status).toBe('escaped');
    expectRejected(escaped, SKIP, 'run-finished');
  });

  it('accepts door answers while the recall is pending, and the puzzle touches no score', () => {
    const state = atDoor('HEART');
    const after = run(state, [placed('sigil-0', 0), HELP]).state;
    for (const key of ['candleCount', 'judgedAnswerCount', 'concepts', 'ghosts', 'rooms', 'finalDoor'] as const) {
      expect(after[key]).toEqual(state[key]);
    }
    const door = state.finalDoor.slots[0];
    if (door === undefined) throw new Error('door slot');
    expect(apply(state, { kind: 'Skipped', slotId: door.slotId }).ok).toBe(true);
    expect(apply(state, { kind: 'Challenged', slotId: door.slotId }).ok).toBe(true);
  });
});
