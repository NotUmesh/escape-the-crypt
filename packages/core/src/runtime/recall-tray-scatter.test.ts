import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { recallWordArb, settlePatternArb, stateForPattern } from '../test-support/recall-arbitraries';
import { createRecall } from './recall-sigils';
import { recallTrayOrder, trayOrder, trayOutOfPlace, trayScatterNeeded } from './recall-tray';
import type { RecallState } from './recall-types';

// Step 8 item 5a: the tray never shows the word nearly spelled.
function recallFor(word: string, stations: number): RecallState {
  const recall = createRecall(stateForPattern(word, Array(stations).fill('solved')));
  if (recall === null) throw new Error('recall');
  return recall;
}

describe('recallTrayOrder', () => {
  it.each([['HEART', 4], ['HEART', 5], ['HTTPS', 5], ['PRESS', 5], ['HEART', 3]] as const)(
    'scatters the %s tray (%i movable) for every run ID tried, as far as its letters allow', (word, stations) => {
      const recall = recallFor(word, stations);
      const need = trayScatterNeeded(stations);
      for (let i = 0; i < 200; i += 1) {
        const runId = `run-${i}`;
        const order = recallTrayOrder(recall, runId);
        expect([...order].sort()).toEqual(recall.sigils.filter((s) => s.origin === 'station').map((s) => s.sigilId).sort());
        expect(recallTrayOrder(recall, runId)).toEqual(order);
        // Distinct letters (HEART) always reach the bar; repeated ones (HTTPS, PRESS) reach the most they can.
        if (new Set(word.slice(0, stations)).size === stations) expect(trayOutOfPlace(recall, order)).toBeGreaterThanOrEqual(need);
        else expect(trayOutOfPlace(recall, order)).toBeGreaterThanOrEqual(Math.min(need, 2));
      }
    });

  it('keeps the first shuffle when it is scattered enough, and reshuffles the nearly-spelled one', () => {
    const recall = recallFor('HEART', 4);
    const ids = ['sigil-0', 'sigil-1', 'sigil-2', 'sigil-3'];
    let kept = 0;
    let changed = 0;
    for (let i = 0; i < 100; i += 1) {
      const first = trayOrder(ids, `run-${i}`);
      const order = recallTrayOrder(recall, `run-${i}`);
      if (trayOutOfPlace(recall, first) >= 3) {
        expect(order).toEqual(first);
        kept += 1;
      } else {
        expect(order).not.toEqual(first);
        changed += 1;
      }
    }
    expect(kept).toBeGreaterThan(0);
    expect(changed).toBeGreaterThan(0);
  });

  it('is never the word order and stays a permutation for any word and pattern', () => {
    fc.assert(fc.property(recallWordArb, settlePatternArb, fc.string({ maxLength: 16 }), (word, pattern, runId) => {
      const recall = createRecall(stateForPattern(word, pattern));
      if (recall === null) return;
      const ids = recall.sigils.filter((s) => s.origin === 'station').map((s) => s.sigilId);
      const order = recallTrayOrder(recall, runId);
      expect([...order].sort()).toEqual([...ids].sort());
      if (ids.length >= 2) expect(order).not.toEqual(ids);
    }), { numRuns: 300 });
  });
});
