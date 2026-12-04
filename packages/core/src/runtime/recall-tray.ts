import type { RecallState } from './recall-types';

/** 32-bit FNV-1a hash of a string. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** mulberry32: a small seeded generator, floats in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The order the tray shows the movable sigils in (final-recall-sigils, Requirement 8.5): a
 * Fisher-Yates shuffle seeded from the run ID, so a reload shows the same order. Never stored.
 * With two or more IDs the result is never the given (ascending) order, so the tray never shows
 * the word: if the shuffle gives that order back, the first two entries are swapped.
 */
export function trayOrder(sigilIds: readonly string[], runId: string): readonly string[] {
  const next = mulberry32(fnv1a(runId));
  const out = [...sigilIds];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j] as string, out[i] as string];
  }
  if (out.length >= 2 && out.every((id, index) => id === sigilIds[index])) {
    [out[0], out[1]] = [out[1] as string, out[0] as string];
  }
  return out;
}

/** How many of the tray's sigils must sit away from their own word position, for `count` movable sigils. */
export function trayScatterNeeded(count: number): number {
  return count <= 2 ? count : Math.max(Math.ceil(count / 2), 3);
}

/**
 * The tray order for a recall (Step 8 item 5a): `trayOrder` of the movable sigils, but if it leaves
 * the word nearly spelled (no more than two sigils away from their place, by letter, so duplicates count
 * as in place), it shuffles again with the next seed (`runId#1`, `runId#2`, ...) until at least half,
 * and at least three, are out of place. Still a pure function of the sigils and the run ID; when the
 * letters cannot be scattered that far (repeated letters), the most scattered order tried is kept.
 */
export function recallTrayOrder(recall: RecallState, runId: string): readonly string[] {
  const movable = recall.sigils.filter((s) => s.origin === 'station');
  const ids = movable.map((s) => s.sigilId);
  const letters = new Map(movable.map((s) => [s.sigilId, s.letter]));
  const outOfPlace = (order: readonly string[]): number =>
    order.filter((id, i) => letters.get(id) !== movable[i]?.letter).length;
  const need = trayScatterNeeded(ids.length);
  let best = trayOrder(ids, runId);
  for (let k = 1; k < 64 && outOfPlace(best) < need; k += 1) {
    const next = trayOrder(ids, `${runId}#${k}`);
    if (outOfPlace(next) > outOfPlace(best)) best = next;
  }
  return best;
}

/** Sigils of the tray away from their own word position (letters compared), for tests and checks. */
export function trayOutOfPlace(recall: RecallState, order: readonly string[]): number {
  const movable = recall.sigils.filter((s) => s.origin === 'station');
  return order.filter((id, i) => recall.sigils.find((s) => s.sigilId === id)?.letter !== movable[i]?.letter).length;
}
