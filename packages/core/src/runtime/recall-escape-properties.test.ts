import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { manifestArb } from '../test-support/arbitraries';
import { escapeFromDoor } from '../test-support/escape-driver';
import { recallEventArb, recallWordArb } from '../test-support/recall-arbitraries';
import { playToDoor } from '../test-support/recall-door';
import type { StationMove } from '../test-support/recall-door';
import type { Event } from '../types';
import { apply } from './apply';
import type { State } from './state-types';

const moveArb = fc.array(fc.constantFrom<StationMove>('right', 'wrong', 'skip', 'challenge'), { maxLength: 30 });
const noiseArb: fc.Arbitrary<Event> = fc.oneof(
  { weight: 6, arbitrary: recallEventArb },
  { weight: 1, arbitrary: fc.constant<Event>({ kind: 'RunLeft' }) },
  { weight: 1, arbitrary: fc.constant<Event>({ kind: 'RunResumed' }) },
);

/** Applies each event; a rejected one is dropped, as the binding drops it. */
function fold(state: State, events: readonly Event[]): State {
  return events.reduce((s, e) => {
    const r = apply(s, e);
    return r.ok ? r.state : s;
  }, state);
}

describe('Property 1: Escape is reachable from any final-door state without solving the puzzle', () => {
  /** **Validates: Requirements 1.1, 1.2, 1.4, 1.5** */
  it('skipping or ignoring the recall always reaches the escape within the escape bound', () => {
    let sawPending = false;
    let sawSolvedOrSkipped = false;
    fc.assert(
      fc.property(manifestArb, recallWordArb, moveArb, fc.array(noiseArb, { maxLength: 30 }), fc.nat(), (base, recallWord, moves, noise, seed) => {
        const manifest = { ...base, recallWord };
        const door = playToDoor(manifest, moves).state;
        const at = fold(door, noise);
        // RecallSkipped is accepted whenever the recall is pending and the run is not left.
        if (at.recall?.status === 'pending' && at.status === 'in progress') {
          expect(apply(at, { kind: 'RecallSkipped' }).ok).toBe(true);
        }
        sawPending ||= at.recall?.status === 'pending';
        sawSolvedOrSkipped ||= at.recall !== null && at.recall.status !== 'pending';
        const concepts = manifest.rooms.reduce((n, r) => n + r.lockSlots.length, 0);
        const budget = concepts * 4 + manifest.finalDoor.slots.length;
        const result = escapeFromDoor(at, 'neverSolveRecall', seed, budget);
        // No door answer, skip or challenge is refused, least of all for a recall reason.
        expect(result.doorRejections).toEqual([]);
        expect(result.state.status).toBe('escaped');
        expect(result.prompts).toBeLessThanOrEqual(budget);
      }),
      { numRuns: 150 },
    );
    expect(sawPending && sawSolvedOrSkipped).toBe(true);
  });
});
