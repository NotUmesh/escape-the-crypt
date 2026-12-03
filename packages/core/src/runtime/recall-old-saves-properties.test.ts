import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import pinned from '../test-support/recall-baseline-states.json';
import { eventArb, manifestArb } from '../test-support/arbitraries';
import { baselineLogs, withoutRecall } from '../test-support/recall-baseline-logs';
import { recallWordArb } from '../test-support/recall-arbitraries';
import { submissionFor } from '../test-support/question-answers';
import { SETTINGS } from '../test-support/run-settings';
import { openTargets, questionFor } from '../test-support/runtime-model-support';
import type { Event } from '../types';
import { apply } from './apply';
import { initial } from './initial';
import type { CryptManifest } from './manifest-types';
import type { State } from './state-types';

const stepArb = fc.record({ choice: fc.nat(99), pick: fc.nat(40), correct: fc.boolean(), noise: eventArb });
type WalkStep = typeof stepArb extends fc.Arbitrary<infer T> ? T : never;

/** A log as the existing runtime properties make one: answers, skips, challenges, rooms, the door, noise. */
function walk(manifest: CryptManifest, steps: readonly WalkStep[]): { state: State; log: Event[] } {
  let state = initial(manifest, SETTINGS);
  const log: Event[] = [];
  const push = (event: Event): void => {
    const r = apply(state, event);
    if (!r.ok) return;
    state = r.state;
    log.push(event);
  };
  push({ kind: 'RunStarted', manifestId: manifest.manifestId });
  push({ kind: 'CryptFinalised', finalRoomCount: manifest.rooms.length });
  for (const room of manifest.rooms) push({ kind: 'RoomPublished', roomId: room.roomId });
  push({ kind: 'RoomEntered', roomId: manifest.rooms[0]?.roomId ?? '' });
  for (const step of steps) {
    const targets = state.atFinalDoor
      ? state.finalDoor.slots.filter((s) => s.status === 'open').map((s) => ({ slotId: s.slotId, questionId: s.currentQuestionId }))
      : openTargets(state);
    const target = targets[step.pick % Math.max(targets.length, 1)];
    if (target !== undefined && step.choice < 70) {
      if (step.choice < 50) {
        push({ kind: 'AnswerSubmitted', slotId: target.slotId, submission: submissionFor(questionFor(manifest, target.questionId), step.correct) });
      } else push({ kind: step.choice < 60 ? 'Skipped' : 'Challenged', slotId: target.slotId });
    } else if (step.choice < 85) {
      const index = state.rooms.findIndex((r) => r.roomId === state.currentRoomId);
      const next = manifest.rooms[index + 1];
      push(state.finalDoor.available || next === undefined ? { kind: 'FinalDoorEntered' } : { kind: 'RoomEntered', roomId: next.roomId });
    } else if (!step.noise.kind.startsWith('Recall')) push(step.noise);
  }
  return { state, log };
}

describe('Property 4: Old saves still load', () => {
  /** **Validates: Requirements 7.1, 7.6** */
  it('the pinned pre-change logs give the pinned states, with recall null', () => {
    const records = pinned as unknown as readonly { events: Event[]; state: object }[];
    baselineLogs().forEach((log, i) => {
      const record = records[i];
      if (record === undefined) throw new Error('pinned');
      const state = record.events.reduce((s, e) => {
        const r = apply(s, e);
        if (!r.ok) throw new Error(`${e.kind} rejected: ${r.error.kind}`);
        return r.state;
      }, initial(log.manifest, SETTINGS));
      expect(state.recall).toBeNull();
      expect(withoutRecall(state)).toEqual(withoutRecall(record.state));
    });
  });

  /** **Validates: Requirements 7.1, 7.5, 7.6** */
  it('a manifest without a word gives recall null, and adding a word changes only recall', () => {
    let sawDoor = false;
    fc.assert(
      fc.property(manifestArb, recallWordArb, fc.array(stepArb, { maxLength: 60 }), (manifest, word, steps) => {
        const { state, log } = walk(manifest, steps);
        expect('recallWord' in manifest).toBe(false);
        expect(state.recall).toBeNull();
        // The same log, none of it a recall event, replays with no error on the manifest with a word.
        let worded = initial({ ...manifest, recallWord: word }, SETTINGS);
        for (const event of log) {
          const r = apply(worded, event);
          if (!r.ok) throw new Error(`${event.kind} rejected with a word: ${r.error.kind}`);
          worded = r.state;
        }
        expect(withoutRecall(worded)).toEqual(withoutRecall(state));
        sawDoor ||= state.atFinalDoor;
      }),
      { numRuns: 150 },
    );
    expect(sawDoor).toBe(true);
  });
});
