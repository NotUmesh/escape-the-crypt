import { describe, expect, it } from 'vitest';
import { recallTrayOrder } from '@escape-the-crypt/core';
import { buildManifest } from '../../../../packages/core/src/test-support/manifest-fixture';
import { playToDoor } from '../../../../packages/core/src/test-support/recall-door';
import type { EventRoomAction } from './room-actions';
import { stepBinding } from './room-binding-model';
import type { BindingModel } from './room-binding-model';
import { selectRecall, selectSealsActive, selectTray } from './room-selectors';

// final-recall-sigils task 7.1: the four actions each write one event; a refused one changes nothing.
function doorModel(): BindingModel {
  const manifest = buildManifest({ rooms: 1, conceptsPerRoom: 3, recallWord: 'HEART', alternates: false });
  const { state, events } = playToDoor(manifest);
  return { manifest, eventLog: events, state, notices: [], rejection: null };
}

describe('recall actions in the binding', () => {
  it.each<[EventRoomAction, string]>([
    [{ type: 'placeSigil', sigilId: 'sigil-0', slotIndex: 0 }, 'RecallSigilPlaced'],
    [{ type: 'useRecallHelp' }, 'RecallHelpUsed'],
    [{ type: 'skipRecall' }, 'RecallSkipped'],
  ])('%j appends exactly one %s event', (action, kind) => {
    const model = doorModel();
    const next = stepBinding(model, action);
    expect(next.eventLog).toHaveLength(model.eventLog.length + 1);
    expect(next.eventLog.at(-1)?.kind).toBe(kind);
    expect(next.rejection).toBeNull();
  });

  it('returnSigil appends one RecallSigilReturned', () => {
    const placed = stepBinding(doorModel(), { type: 'placeSigil', sigilId: 'sigil-1', slotIndex: 2 });
    const back = stepBinding(placed, { type: 'returnSigil', slotIndex: 2 });
    expect(back.eventLog.at(-1)).toEqual({ kind: 'RecallSigilReturned', slotIndex: 2 });
    expect(back.state.recall?.slots[2]).toBeNull();
  });

  it('a refused action leaves the log, the state and the view as they were', () => {
    const model = doorModel();
    for (const action of [
      { type: 'returnSigil', slotIndex: 0 },
      { type: 'placeSigil', sigilId: 'sigil-3', slotIndex: 0 },
      { type: 'placeSigil', sigilId: 'sigil-9', slotIndex: 0 },
    ] as const) {
      const next = stepBinding(model, action);
      expect(next.eventLog).toBe(model.eventLog);
      expect(next.state).toBe(model.state);
      expect(next.rejection?.kind).toMatch(/^recall-/);
    }
  });
});

describe('recall selectors', () => {
  it('reads the recall, whether the seals are active, and the tray in the run order', () => {
    const model = doorModel();
    expect(selectRecall(model.state)?.word).toBe('HEART');
    expect(selectSealsActive(model.state)).toBe(false);
    if (model.state.recall === null) throw new Error('recall');
    const order = recallTrayOrder(model.state.recall, 'run-7');
    expect(selectTray(model.state, 'run-7').map((s) => s.sigilId)).toEqual(order);
    // Placing one keeps the others in the same order.
    const placed = stepBinding(model, { type: 'placeSigil', sigilId: order[1] ?? '', slotIndex: 0 });
    expect(selectTray(placed.state, 'run-7').map((s) => s.sigilId)).toEqual(order.filter((id) => id !== order[1]));
    expect(selectSealsActive(stepBinding(model, { type: 'skipRecall' }).state)).toBe(true);
    expect(selectSealsActive(null)).toBe(true);
    expect(selectTray(null, 'run-7')).toEqual([]);
  });
});
