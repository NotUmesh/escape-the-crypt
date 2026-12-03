import { describe, expect, it } from 'vitest';
import { initial } from '@escape-the-crypt/core';
import type { Event, State } from '@escape-the-crypt/core';
import { SAMPLE_CRYPT } from '../../test-support/sample-bundle';
import { RUN_SETTINGS } from '../../state/room-binding';
import { keeperMoments } from './crypt-keeper';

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