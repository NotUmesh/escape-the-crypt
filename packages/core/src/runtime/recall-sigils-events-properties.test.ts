import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { recallEventArb, recallWordArb, settlePatternArb, stateForPattern } from '../test-support/recall-arbitraries';
import type { Event } from '../types';
import { apply } from './apply';
import { createRecall, spells } from './recall-sigils';
import type { RecallState } from './recall-types';
import type { State } from './state-types';

/** A run at the door with the recall just created (the reducer reads only these fields for it). */
function doorState(word: string, pattern: Parameters<typeof stateForPattern>[1]): State | null {
  const base = stateForPattern(word, pattern);
  const recall = createRecall(base);
  return recall === null ? null : { ...base, status: 'in progress', atFinalDoor: true, recall };
}

/** I1 to I3, and the half of I4 that reads one state. */
function expectInvariants(recall: RecallState): void {
  // I1
  expect(recall.sigils).toHaveLength(recall.word.length);
  recall.sigils.forEach((s, i) => {
    expect(s.letter).toBe(recall.word[i]);
    expect(s.position).toBe(i);
  });
  // I2
  expect(recall.slots).toHaveLength(recall.word.length);
  const held = recall.slots.filter((id): id is string => id !== null);
  for (const id of held) expect(recall.sigils.some((s) => s.sigilId === id)).toBe(true);
  expect(new Set(held).size).toBe(held.length);
  // I3
  for (const s of recall.sigils) if (s.origin === 'preplaced') expect(recall.slots[s.position]).toBe(s.sigilId);
  // I4 (one state)
  if (recall.status === 'pending') expect(spells(recall)).toBe(false);
  if (recall.status === 'solved') expect(spells(recall)).toBe(true);
}

describe('Property 2 (events): the sigils always spell exactly the word', () => {
  /** **Validates: Requirements 5.5, 5.6, 5.7, 5.8, 6.5, 6.6, 6.7, 6.8, 6.9** */
  it('(c, d) any placement, return, help or skip keeps I1 to I5; the event that spells the word solves it, once', () => {
    fc.assert(
      fc.property(recallWordArb, settlePatternArb, fc.array(recallEventArb, { maxLength: 60 }), (word, pattern, events) => {
        let state = doorState(word, pattern);
        if (state === null) return;
        let solvedNotices = 0;
        for (const event of events) {
          const before = state.recall as RecallState;
          const result = apply(state, event);
          if (!result.ok) {
            expect(result.error.kind).toMatch(/^recall-/);
            continue;
          }
          const after = result.state.recall as RecallState;
          expectInvariants(after);
          // I4: a resolved recall never changes again; I5: help never goes down.
          expect(before.status).toBe('pending');
          expect(after.helpCount).toBeGreaterThanOrEqual(before.helpCount);
          const notices = result.notices.filter((n) => n.kind === 'recallSolved').length;
          expect(notices).toBe(after.status === 'solved' ? 1 : 0);
          if (event.kind === 'RecallSkipped') expect(after).toEqual({ ...before, status: 'skipped' });
          else expect(after.status).toBe(spells(after) ? 'solved' : 'pending');
          solvedNotices += notices;
          state = result.state;
        }
        expect(solvedNotices).toBeLessThanOrEqual(1);
      }),
      { numRuns: 300 },
    );
  });

  /** **Validates: Requirements 6.7, 6.8** */
  it('(e) from any reachable state, at most word.length helps solve it', () => {
    const notSkip = recallEventArb.filter((e) => e.kind !== 'RecallSkipped');
    fc.assert(
      fc.property(recallWordArb, settlePatternArb, fc.array(notSkip, { maxLength: 40 }), (word, pattern, events) => {
        let state = doorState(word, pattern);
        if (state === null) return;
        for (const event of events) {
          const r = apply(state, event);
          if (r.ok) state = r.state;
        }
        const help: Event = { kind: 'RecallHelpUsed' };
        let helps = 0;
        while (state.recall?.status === 'pending' && helps <= word.length) {
          const r = apply(state, help);
          if (!r.ok) throw new Error(`help refused: ${r.error.kind}`);
          state = r.state;
          helps += 1;
        }
        expect(state.recall?.status).toBe('solved');
        expect(helps).toBeLessThanOrEqual(word.length);
      }),
      { numRuns: 300 },
    );
  });
});
