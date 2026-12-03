import fc from 'fast-check';
import { apply } from '@escape-the-crypt/core';
import type { Event, State } from '@escape-the-crypt/core';
import { buildManifest } from '../../../../../packages/core/src/test-support/manifest-fixture';
import { playToDoor } from '../../../../../packages/core/src/test-support/recall-door';
import type { StationMove } from '../../../../../packages/core/src/test-support/recall-door';

const WORDS = ['HEART', 'PRESS', 'HTTPS', 'AORTA', 'VALVES', 'ATRIUM', 'LUNGS', 'SEPTUM'];

const recallEvent: fc.Arbitrary<Event> = fc.oneof(
  { weight: 5, arbitrary: fc.tuple(fc.nat(7), fc.nat(7)).map(([s, i]): Event => ({ kind: 'RecallSigilPlaced', sigilId: `sigil-${s}`, slotIndex: i })) },
  { weight: 2, arbitrary: fc.nat(7).map((slotIndex): Event => ({ kind: 'RecallSigilReturned', slotIndex })) },
  { weight: 1, arbitrary: fc.constant<Event>({ kind: 'RecallHelpUsed' }) },
);

/**
 * Door states with a final recall, built through the core reducer (final-recall-sigils Property 6):
 * rooms played to the door with any mix of right, wrong, skipped and challenged stations, then any
 * placements, returns and helps, and sometimes a skip. Every state is reachable, so I1 to I5 hold.
 * The door keeps open seals, so the run is still in progress.
 */
export const recallStateArb: fc.Arbitrary<State> = fc
  .record({
    word: fc.constantFrom(...WORDS),
    rooms: fc.integer({ min: 1, max: 2 }),
    moves: fc.array(fc.constantFrom<StationMove>('right', 'wrong', 'skip', 'challenge'), { maxLength: 8 }),
    events: fc.array(recallEvent, { maxLength: 25 }),
    skip: fc.boolean(),
  })
  .map(({ word, rooms, moves, events, skip }) => {
    const manifest = buildManifest({ rooms, conceptsPerRoom: 3, recallWord: word, finalDoorQuestions: 2 });
    let state = playToDoor(manifest, moves).state;
    for (const event of [...events, ...(skip ? [{ kind: 'RecallSkipped' } as Event] : [])]) {
      const r = apply(state, event);
      if (r.ok) state = r.state;
    }
    return state;
  });
