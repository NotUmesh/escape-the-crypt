import { describe, expect, it } from 'vitest';
import { apply, recallLabel, selectAutopsy } from '@escape-the-crypt/core';
import type { Event, State } from '@escape-the-crypt/core';
import { buildManifest } from '../../../../../packages/core/src/test-support/manifest-fixture';
import { playToDoor } from '../../../../../packages/core/src/test-support/recall-door';
import { useMount } from '../../test-support/flow-dom';
import { AutopsyView } from './autopsy-view';

// final-recall-sigils task 8.2: the Autopsy line, outside the outcome counts.
function escapedAfter(recallEvents: readonly Event[], word: string | null = 'HEART'): State {
  const manifest = buildManifest({ rooms: 1, conceptsPerRoom: 3, alternates: false, ...(word === null ? {} : { recallWord: word }) });
  let state = playToDoor(manifest).state;
  const step = (event: Event): void => {
    const r = apply(state, event);
    if (!r.ok) throw new Error(`${event.kind}: ${r.error.kind}`);
    state = r.state;
  };
  recallEvents.forEach(step);
  for (const slot of state.finalDoor.slots) if (slot.status === 'open') step({ kind: 'Skipped', slotId: slot.slotId });
  expect(state.status).toBe('escaped');
  return state;
}
const order: Event[] = [
  { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: 0 },
  { kind: 'RecallSigilPlaced', sigilId: 'sigil-1', slotIndex: 1 },
  { kind: 'RecallSigilPlaced', sigilId: 'sigil-2', slotIndex: 2 },
];

describe('the Autopsy line for the final recall', () => {
  const mount = useMount();
  const line = (state: State): string | null => {
    mount.render(<AutopsyView state={state} assets={null} announce={() => undefined} />);
    return mount.container.querySelector('[data-testid="autopsy-recall"]')?.textContent ?? null;
  };

  it.each<[string, Event[], string]>([
    ['arranged', order, 'Final recall: HEART (arranged)'],
    ['placed with help', [{ kind: 'RecallHelpUsed' }, ...order.slice(1)], 'Final recall: HEART (placed with help)'],
    ['skipped', [{ kind: 'RecallSkipped' }], 'Final recall: HEART (skipped)'],
    ['still pending at the escape', [], 'Final recall: HEART (skipped)'],
  ])('reads %s', (_name, events, expected) => {
    expect(line(escapedAfter(events))).toBe(expected);
  });

  it('shows no line without a word', () => {
    const state = escapedAfter([], null);
    expect(recallLabel(state)).toBeNull();
    expect(line(state)).toBeNull();
  });

  it('leaves the outcome counts as they are', () => {
    const solved = escapedAfter(order);
    const skipped = escapedAfter([{ kind: 'RecallSkipped' }]);
    const none = escapedAfter([], null);
    expect(selectAutopsy(solved).counts).toEqual(selectAutopsy(none).counts);
    expect(selectAutopsy(skipped).counts).toEqual(selectAutopsy(none).counts);
    expect(solved.candleCount).toBe(none.candleCount);
    mount.render(<AutopsyView state={solved} assets={null} announce={() => undefined} />);
    const counts = mount.container.querySelector('.autopsy-counts');
    expect(counts?.textContent).not.toContain('Final recall');
  });
});
