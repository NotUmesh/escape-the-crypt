import { recallTray, sealsActive, trayOrder, z } from '@escape-the-crypt/core';
import type { Event, RecallState, SigilState, State } from '@escape-the-crypt/core';

const ChosenOptionSubmission = z.object({ selectedOptionId: z.string() });

/**
 * The option id from the latest accepted AnswerSubmitted Event for `slotId`, or undefined when
 * there is none or its submission carries no string `selectedOptionId` (for example rune `{ text }`).
 * Reads only the Event_Log, never State. Rejected submissions are absent from the log.
 */
export function chosenOptionFor(eventLog: readonly Event[], slotId: string): string | undefined {
  for (let i = eventLog.length - 1; i >= 0; i -= 1) {
    const event = eventLog[i];
    if (event === undefined || event.kind !== 'AnswerSubmitted' || event.slotId !== slotId) continue;
    const parsed = ChosenOptionSubmission.safeParse(event.submission);
    return parsed.success ? parsed.data.selectedOptionId : undefined;
  }
  return undefined;
}

/** The run's final recall, or null when there is no puzzle (final-recall-sigils). */
export function selectRecall(state: State | null): RecallState | null {
  return state?.recall ?? null;
}

/** True when the seals may be answered: no puzzle, or it is solved or skipped. */
export function selectSealsActive(state: State | null): boolean {
  return state === null || sealsActive(state);
}

/**
 * The movable sigils still in the tray, in the run's fixed tray order: the order is taken over every
 * movable sigil once, so placing one never reshuffles the rest, and a reload shows the same order.
 * Without a run ID (an unsaved run) the manifest ID seeds it.
 */
export function selectTray(state: State | null, runId: string | undefined): readonly SigilState[] {
  const recall = state?.recall ?? null;
  if (state === null || recall === null) return [];
  const movable = recall.sigils.filter((s) => s.origin === 'station').map((s) => s.sigilId);
  const inTray = new Set(recallTray(recall).map((s) => s.sigilId));
  return trayOrder(movable, runId ?? state.manifestId)
    .filter((id) => inTray.has(id))
    .map((id) => recall.sigils.find((s) => s.sigilId === id))
    .filter((s): s is SigilState => s !== undefined);
}
