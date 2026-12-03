import { expect } from 'vitest';
import type { Event } from '../types';
import { command } from './runtime-model-commands';
import type { RuntimeCommand } from './runtime-model-commands';
import { applyChecked } from './runtime-model-support';
import type { Real } from './runtime-model-support';

// Commands for the four final recall events (final-recall-sigils task 4.5). The wrapper checks I1 to I5
// after each; these check what each event does to the recall and that a refusal leaves State as it was.

const atDoor = (r: Real): boolean => r.state.atFinalDoor && r.state.status === 'in progress';

function refusalKind(r: Real): string | null {
  if (!r.state.atFinalDoor) return 'recall-not-at-door';
  if (r.state.recall === null) return 'recall-unavailable';
  if (r.state.recall.status !== 'pending') return 'recall-resolved';
  return null;
}

function applyRecall(r: Real, event: Event): void {
  const expected = refusalKind(r);
  const result = applyChecked(r, event);
  if (expected !== null) {
    expect(result).toEqual({ ok: false, error: { kind: expected } });
    return;
  }
  if (!result.ok) expect(result.error.kind).toMatch(/^recall-(unknown-sigil|slot-out-of-range|slot-locked|slot-empty)$/);
}

export const recallPlaced = (sigil: number, slot: number): RuntimeCommand =>
  command(`RecallSigilPlaced sigil-${sigil} -> ${slot}`, (m) => m.entered, (_m, r) => {
    const word = r.state.recall?.word.length ?? 5;
    const event: Event = { kind: 'RecallSigilPlaced', sigilId: `sigil-${sigil % (word + 1)}`, slotIndex: slot % (word + 1) };
    const before = r.state.recall;
    applyRecall(r, event);
    if (before !== null && r.state.recall !== before && r.state.recall !== null) {
      expect(r.state.recall.slots[event.slotIndex]).toBe(event.sigilId);
    }
  });

export const recallReturned = (slot: number): RuntimeCommand =>
  command(`RecallSigilReturned ${slot}`, (m) => m.entered, (_m, r) => {
    const word = r.state.recall?.word.length ?? 5;
    const event: Event = { kind: 'RecallSigilReturned', slotIndex: slot % word };
    const before = r.state.recall;
    applyRecall(r, event);
    if (before !== null && r.state.recall !== before) expect(r.state.recall?.slots[event.slotIndex]).toBeNull();
  });

export const recallHelp = (): RuntimeCommand =>
  command('RecallHelpUsed', (m) => m.entered, (_m, r) => {
    const before = r.state.recall;
    const pending = atDoor(r) && before?.status === 'pending';
    applyRecall(r, { kind: 'RecallHelpUsed' });
    // While pending, help is always accepted and counts once.
    if (pending) expect(r.state.recall?.helpCount).toBe((before?.helpCount ?? 0) + 1);
  });

export const recallSkipped = (): RuntimeCommand =>
  command('RecallSkipped', (m) => m.entered, (_m, r) => {
    const before = r.state.recall;
    const pending = atDoor(r) && before?.status === 'pending';
    applyRecall(r, { kind: 'RecallSkipped' });
    if (pending) expect(r.state.recall).toEqual({ ...before, status: 'skipped' });
  });
