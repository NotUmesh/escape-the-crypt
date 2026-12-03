import { describe, expect, it } from 'vitest';
import { initial } from '@escape-the-crypt/core';
import type { Event, State } from '@escape-the-crypt/core';
import { SAMPLE_CRYPT } from '../../test-support/sample-bundle';
import { RUN_SETTINGS } from '../../state/room-binding';
import { keeperMoments } from './crypt-keeper';
import { buildManifest } from '../../../../../packages/core/src/test-support/manifest-fixture';
import { playToDoor } from '../../../../../packages/core/src/test-support/recall-door';

const start = initial(SAMPLE_CRYPT.manifest, RUN_SETTINGS);
const roomId = start.rooms[0]?.roomId ?? '';
const run = (state: State, events: readonly Event[]) => ({ state, events });
const withConcept = (state: State, result: 'wrong' | 'correct' | null): State => ({
  ...state,
  concepts: state.concepts.map((concept, index) => index === 0 ? { ...concept, firstQuestionResult: result } : concept),
});

describe('the Crypt Keeper\'s moments', () => {
  it('greets a room on entry, by its place in the crypt', () => {
    expect(keeperMoments(run(start, []), run(start, [{ kind: 'RoomEntered', roomId }]))).toEqual(['enterFirstRoom']);
  });

  it('says the first wrong answer differently from later ones', () => {
    const once = withConcept(start, 'wrong');
    expect(keeperMoments(run(start, []), run(once, [{ kind: 'AnswerSubmitted', slotId: 's', submission: 'x' }]))).toEqual(['firstWrong']);
    const twice: State = { ...once, concepts: once.concepts.map((concept, index) => index === 0 ? { ...concept, alternateResult: 'wrong' } : concept) };
    expect(keeperMoments(run(once, []), run(twice, [{ kind: 'AnswerSubmitted', slotId: 's', submission: 'x' }]))).toEqual(['laterWrong']);
  });

  it('marks a skip and a challenge, and nothing for a correct answer', () => {
    expect(keeperMoments(run(start, []), run(start, [{ kind: 'Skipped', slotId: 's' }]))).toEqual(['skip']);
    expect(keeperMoments(run(start, []), run(start, [{ kind: 'Challenged', slotId: 's' }]))).toEqual(['challenge']);
    expect(keeperMoments(run(start, []), run(withConcept(start, 'correct'), [{ kind: 'AnswerSubmitted', slotId: 's', submission: 'x' }]))).toEqual([]);
  });

  it('says a ghost is banished when a spirit candle is lit for it', () => {
    const room = start.rooms[0];
    if (room === undefined) throw new Error('no room');
    const banished: State = { ...start, rooms: [{ ...room, spiritCandles: [{ conceptId: 'c', returnSlotId: 'r' }] }, ...start.rooms.slice(1)] };
    expect(keeperMoments(run(start, []), run(banished, [{ kind: 'AnswerSubmitted', slotId: 'r', submission: 'x' }]))).toEqual(['ghostBanished']);
  });
});
describe('the Crypt Keeper at the final door (final-recall-sigils)', () => {
  const door = playToDoor(buildManifest({ rooms: 1, conceptsPerRoom: 3, recallWord: 'HEART', alternates: false }));
  const before = { state: start, events: door.events.slice(0, -1) };
  it('says "The final recall�" as the card opens, then the seals line once they wake', () => {
    expect(keeperMoments(before, { state: door.state, events: door.events })).toEqual(['finalDoor']);
    const skipped = { ...door.state, recall: door.state.recall === null ? null : { ...door.state.recall, status: 'skipped' as const } };
    expect(keeperMoments({ state: door.state, events: door.events }, { state: skipped, events: [...door.events, { kind: 'RecallSkipped' }] }))
      .toEqual(['seals']);
    const solved = { ...door.state, recall: door.state.recall === null ? null : { ...door.state.recall, status: 'solved' as const } };
    expect(keeperMoments({ state: door.state, events: door.events }, { state: solved, events: [...door.events, { kind: 'RecallHelpUsed' }] }))
      .toEqual(['seals']);
  });
  it('goes straight to the seals line at a door with no puzzle', () => {
    expect(keeperMoments(before, { state: { ...door.state, recall: null }, events: door.events })).toEqual(['seals']);
  });
});
