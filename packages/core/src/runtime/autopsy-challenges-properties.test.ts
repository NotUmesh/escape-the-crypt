import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { manifestArb } from '../test-support/arbitraries';
import { submissionFor } from '../test-support/question-answers';
import { playToDoor } from '../test-support/recall-door';
import type { StationMove } from '../test-support/recall-door';
import { questionFor } from '../test-support/runtime-model-support';
import type { Event } from '../types';
import { apply } from './apply';
import { selectAutopsy, selectChallenges } from './autopsy-selector';
import type { State } from './state-types';

/** Plays the door to the escape by a seeded mix of answers, skips and challenges, keeping every accepted event. */
function escape(from: State, seed: number): { state: State; events: Event[] } {
  let state = from;
  let rng = seed >>> 0;
  const events: Event[] = [];
  for (let guard = 0; guard < 60 && state.status !== 'escaped'; guard += 1) {
    const open = state.finalDoor.slots.find((s) => s.status === 'open');
    if (open === undefined) break;
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    const pick = (rng >>> 16) % 4;
    const event: Event = pick === 0 ? { kind: 'Skipped', slotId: open.slotId } : pick === 1 ? { kind: 'Challenged', slotId: open.slotId }
      : { kind: 'AnswerSubmitted', slotId: open.slotId, submission: submissionFor(questionFor(state.manifest, open.currentQuestionId), pick === 2) };
    const r = apply(state, event);
    if (!r.ok) throw new Error(`${event.kind}: ${r.error.kind}`);
    state = r.state;
    events.push(event);
  }
  return { state, events };
}

describe('the Autopsy\'s challenge counts', () => {
  /** **Validates: Step 8 item 2 (one selector for the challenged counts)** */
  it('the total equals the rooms plus the final door, and the number of accepted challenges', () => {
    let sawChallenge = false;
    fc.assert(
      fc.property(manifestArb, fc.array(fc.constantFrom<StationMove>('right', 'wrong', 'skip', 'challenge'), { maxLength: 30 }), fc.nat(),
        (manifest, moves, seed) => {
          const door = playToDoor(manifest, moves);
          const end = escape(door.state, seed);
          if (end.state.status !== 'escaped') return;
          const challenges = selectChallenges(end.state);
          const view = selectAutopsy(end.state);
          if (!view.available) throw new Error('escaped run has an Autopsy');
          expect(challenges.total).toBe(challenges.rooms.reduce((n, r) => n + r.challenged, 0) + challenges.finalDoor);
          expect(view.challengedQuestions).toBe(challenges.total);
          expect(view.challenges).toEqual(challenges);
          const accepted = [...door.events, ...end.events].filter((e) => e.kind === 'Challenged').length;
          expect(challenges.total).toBe(accepted);
          // The outcome counts still cover every concept once.
          expect(Object.values(view.counts).reduce((a, b) => a + b, 0)).toBe(end.state.concepts.length);
          sawChallenge ||= accepted > 0;
        }),
      { numRuns: 200 },
    );
    expect(sawChallenge).toBe(true);
  });
});
