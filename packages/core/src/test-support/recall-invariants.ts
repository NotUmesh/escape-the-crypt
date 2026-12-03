import { expect } from 'vitest';
import { spells } from '../runtime/recall-sigils';
import type { RecallState } from '../runtime/recall-types';

/** What a model remembers between commands to check I4 and I5. */
export interface RecallMemory {
  helps: number;
  /** The recall as it was when it was resolved, or null while it is pending or absent. */
  resolved: RecallState | null;
}

/**
 * Invariants I1 to I5 of final-recall-sigils, checked on one state against what the model remembers.
 * A null recall passes. Updates `memory`.
 */
export function expectRecallInvariants(recall: RecallState | null, memory: RecallMemory): void {
  if (recall === null) return;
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
  // I4
  if (recall.status === 'pending') expect(spells(recall)).toBe(false);
  if (recall.status === 'solved') expect(spells(recall)).toBe(true);
  if (memory.resolved !== null) expect(recall).toEqual(memory.resolved);
  else if (recall.status !== 'pending') memory.resolved = recall;
  // I5
  expect(recall.helpCount).toBeGreaterThanOrEqual(memory.helps);
  memory.helps = recall.helpCount;
}
