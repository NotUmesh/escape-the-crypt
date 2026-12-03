import type { RecallLabel } from './recall-types';
import type { State } from './state-types';

/**
 * The Autopsy's word for the final recall (Requirements 6.11, 1.6, 10.1): null without a puzzle;
 * `skipped` when skipped, or when the run escaped with it still pending; otherwise by help count.
 */
export function recallLabel(state: State): RecallLabel | null {
  const recall = state.recall;
  if (recall === null) return null;
  if (recall.status === 'skipped' || recall.status === 'pending') {
    return recall.status === 'skipped' || state.status === 'escaped' ? 'skipped' : null;
  }
  return recall.helpCount > 0 ? 'placed with help' : 'arranged';
}

/** True when the seals may be answered: no puzzle, or the puzzle solved or skipped (Requirement 9.2). */
export function sealsActive(state: State): boolean {
  return state.recall === null || state.recall.status !== 'pending';
}
