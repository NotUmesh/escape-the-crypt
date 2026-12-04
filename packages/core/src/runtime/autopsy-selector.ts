import { AUTOPSY_LABELS, RETURN_LABEL } from '../copy';
import { deriveAllOutcomes } from './outcomes';
import type { ConceptOutcome, SlotStatus, State } from './state-types';

export const AUTOPSY_OUTCOME_ORDER = [
  'first-try-correct', 'assisted', 'retried', 'review-due', 'challenged',
] as const satisfies readonly ConceptOutcome[];

export interface AutopsyEntry {
  readonly conceptId: string;
  readonly outcome: ConceptOutcome;
  readonly label: string;
}

/** The five outcome counts (Req 22.1, 22.9). They sum to the number of concepts. */
export type AutopsyCounts = Readonly<Record<ConceptOutcome, number>>;
type SlotTally = Readonly<Record<SlotStatus, number>>;

function tally(slots: readonly { readonly status: SlotStatus }[]): SlotTally {
  const counts = { open: 0, solved: 0, settled: 0, challenged: 0 };
  for (const slot of slots) counts[slot.status] += 1;
  return counts;
}

/** Challenged questions: one count per published room, one for the final door, and their total. */
export interface ChallengeCounts {
  readonly rooms: readonly { readonly roomId: string; readonly challenged: number }[];
  readonly finalDoor: number;
  readonly total: number;
}

/**
 * The one place the Autopsy's challenge counts come from. A room counts the challenges on its stations
 * (the primary and, if it came in, the alternate; a replaced question leaves the slot open, so its
 * challenge lives in the concept record) and on its returning questions. The final door counts its
 * challenged seals, reserved or returning. The total is the sum of the parts.
 */
export function selectChallenges(state: State): ChallengeCounts {
  const records = new Map(state.concepts.map((c) => [c.conceptId, c]));
  const rooms = state.rooms.filter((room) => room.published).map((room) => {
    const spec = state.manifest.rooms.find((r) => r.roomId === room.roomId);
    const stations = (spec?.lockSlots ?? []).reduce((n, slot) => {
      const record = records.get(slot.conceptId);
      return n + (record?.firstQuestionResult === 'challenged' ? 1 : 0) + (record?.alternateResult === 'challenged' ? 1 : 0);
    }, 0);
    const returns = room.dueReturnSlots.filter((slot) => slot.status === 'challenged').length;
    return { roomId: room.roomId, challenged: stations + returns };
  });
  const finalDoor = state.finalDoor.slots.filter((slot) => slot.status === 'challenged').length;
  return { rooms, finalDoor, total: rooms.reduce((n, room) => n + room.challenged, 0) + finalDoor };
}

export type AutopsyView =
  | {
      readonly available: false;
      readonly entries: readonly [];
      readonly counts: null;
      readonly returnLabel: string;
    }
  | {
      readonly available: true;
      readonly entries: readonly AutopsyEntry[];
      readonly counts: AutopsyCounts;
      readonly rooms: readonly { readonly roomId: string; readonly counts: SlotTally }[];
      readonly finalDoor: SlotTally;
      /** Questions challenged, from selectChallenges: the total, by room and at the final door. */
      readonly challengedQuestions: number;
      readonly challenges: ChallengeCounts;
      readonly reviewPassages: readonly { readonly conceptId: string; readonly questionId: string; readonly evidenceRefs: readonly string[] }[];
      readonly returnLabel: string;
    };

/**
 * The Autopsy, available only when the run has Escaped (Req 21.6). Before that it returns an
 * unavailable result with no outcomes. Entries group by outcome, retaining manifest order within a group; labels come
 * from `copy.ts` (Req 23.1). JSON-safe.
 */
export function selectAutopsy(state: State): AutopsyView {
  if (state.status !== 'escaped') {
    return { available: false, entries: [], counts: null, returnLabel: RETURN_LABEL };
  }
  const outcomes = deriveAllOutcomes(state);
  const counts: Record<ConceptOutcome, number> = {
    'first-try-correct': 0,
    assisted: 0,
    retried: 0,
    challenged: 0,
    'review-due': 0,
  };
  const entries: AutopsyEntry[] = state.concepts.map((record) => {
    const outcome = outcomes[record.conceptId] as ConceptOutcome;
    counts[outcome] += 1;
    return { conceptId: record.conceptId, outcome, label: AUTOPSY_LABELS[outcome] };
  });
  entries.sort((a, b) => AUTOPSY_OUTCOME_ORDER.indexOf(a.outcome) - AUTOPSY_OUTCOME_ORDER.indexOf(b.outcome));
  const reviewPassages = state.manifest.rooms.flatMap((room) => room.lockSlots.flatMap(({ conceptId, primaryQuestion }) =>
    outcomes[conceptId] !== 'review-due' ? [] : [{
      conceptId, questionId: primaryQuestion.questionId, evidenceRefs: primaryQuestion.evidenceRefs,
    }]));
  const challenges = selectChallenges(state);
  const challengedQuestions = challenges.total;
  return {
    available: true, entries, counts, returnLabel: RETURN_LABEL,
    rooms: state.rooms.filter((room) => room.published).map((room) => ({
      roomId: room.roomId, counts: tally([...room.lockSlots, ...room.dueReturnSlots]),
    })),
    finalDoor: tally(state.finalDoor.slots), challengedQuestions, challenges, reviewPassages,
  };
}
