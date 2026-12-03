import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { recallWordArb, settlePatternArb, stateForPattern } from '../test-support/recall-arbitraries';
import { createRecall, recallTray } from './recall-sigils';
import { trayOrder } from './recall-tray';

const sorted = (text: string): string => [...text].sort().join('');

describe('Property 2 (derivation): the sigils always spell exactly the word', () => {
  /** **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5** */
  it('(a) the sigils by position read the word, letter for letter and count for count', () => {
    fc.assert(
      fc.property(recallWordArb, settlePatternArb, (word, pattern) => {
        const recall = createRecall(stateForPattern(word, pattern));
        if (pattern.length === 0) {
          expect(recall).toBeNull();
          return;
        }
        if (recall === null) throw new Error('a settled station must give a recall');
        const letters = recall.sigils.map((s) => s.letter).join('');
        expect(letters).toBe(word);
        expect(sorted(letters)).toBe(sorted(word));
        recall.sigils.forEach((s, i) => {
          expect(s.position).toBe(i);
          expect(s.sigilId).toBe(`sigil-${i}`);
        });
        expect(recall.slots).toHaveLength(word.length);
      }),
      { numRuns: 300 },
    );
  });

  /** **Validates: Requirements 5.2, 5.3, 5.4, 5.6** */
  it('(b) min(stations, letters) station sigils, bright exactly for solved ones; the rest preplaced and cracked', () => {
    fc.assert(
      fc.property(recallWordArb, settlePatternArb, (word, pattern) => {
        const state = stateForPattern(word, pattern);
        const recall = createRecall(state);
        if (recall === null) {
          expect(pattern).toHaveLength(0);
          return;
        }
        const dropped = Math.min(pattern.length, word.length);
        const stations = state.rooms.flatMap((r) => r.lockSlots);
        expect(recall.sigils.filter((s) => s.origin === 'station')).toHaveLength(dropped);
        recall.sigils.forEach((s, i) => {
          if (i < dropped) {
            expect(s.origin).toBe('station');
            expect(s.slotId).toBe(stations[i]?.slotId);
            expect(s.brightness).toBe(pattern[i] === 'solved' ? 'bright' : 'cracked');
            expect(recall.slots[i]).toBeNull();
          } else {
            expect(s.origin).toBe('preplaced');
            expect(s.slotId).toBeNull();
            expect(s.brightness).toBe('cracked');
            expect(recall.slots[i]).toBe(s.sigilId);
          }
        });
        // No station drops twice.
        const from = recall.sigils.map((s) => s.slotId).filter((id) => id !== null);
        expect(new Set(from).size).toBe(from.length);
      }),
      { numRuns: 300 },
    );
  });

  /** **Validates: Requirement 8.5** */
  it('(f) the tray order is a permutation of the movable sigils, fixed per run ID, never ascending', () => {
    fc.assert(
      fc.property(recallWordArb, settlePatternArb, fc.string({ maxLength: 24 }), (word, pattern, runId) => {
        const recall = createRecall(stateForPattern(word, pattern));
        if (recall === null) return;
        const movable = recallTray(recall).map((s) => s.sigilId);
        const order = trayOrder(movable, runId);
        expect([...order].sort()).toEqual([...movable].sort());
        expect(trayOrder(movable, runId)).toEqual(order);
        if (movable.length >= 2) expect(order).not.toEqual(movable);
      }),
      { numRuns: 300 },
    );
  });
});
