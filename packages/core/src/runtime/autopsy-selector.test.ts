import { describe, expect, it } from 'vitest';
import { AUTOPSY_LABELS, RETURN_LABEL } from '../copy';
import { buildManifest } from '../test-support/manifest-fixture';
import { SETTINGS } from '../test-support/run-settings';
import { selectAutopsy } from './autopsy-selector';
import { initial } from './initial';
import type { RunStatus, State } from './state-types';

function stateWith(status: RunStatus): State {
  const base = initial(buildManifest({ rooms: 2, conceptsPerRoom: 2 }), SETTINGS);
  const [a, b, c, d] = base.concepts;
  if (!a || !b || !c || !d) throw new Error('fixture');
  return {
    ...base,
    status,
    concepts: [
      { ...a, firstQuestionResult: 'correct' },
      { ...b, firstQuestionResult: 'correct', hintUsedOnCorrectQuestion: true },
      { ...c, firstQuestionResult: 'challenged' },
      { ...d, firstQuestionResult: 'wrong', return1Result: 'correct' },
    ],
  };
}

describe('selectAutopsy', () => {
  it.each<RunStatus>(['not started', 'in progress', 'left'])(
    'is unavailable with no outcomes while %s',
    (status) => {
      const view = selectAutopsy(stateWith(status));
      expect(view).toEqual({ available: false, entries: [], counts: null, returnLabel: RETURN_LABEL });
    },
  );

  it('exposes outcomes, labels and the five counts once escaped', () => {
    const state = stateWith('escaped');
    const view = selectAutopsy(state);
    if (!view.available) throw new Error('expected available');
    expect(view.entries.map((e) => e.outcome)).toEqual(['first-try-correct', 'assisted', 'retried', 'challenged']);
    for (const e of view.entries) expect(e.label).toBe(AUTOPSY_LABELS[e.outcome]);
    expect(view.entries.map((e) => e.conceptId)).toEqual([0, 1, 3, 2].map((i) => state.concepts[i]?.conceptId));
    expect(view.counts).toEqual({
      'first-try-correct': 1,
      assisted: 1,
      retried: 1,
      challenged: 1,
      'review-due': 0,
    });
    expect(Object.values(view.counts).reduce((x, y) => x + y, 0)).toBe(state.concepts.length);
  });

  it('is JSON-safe and does not change State', () => {
    const state = stateWith('escaped');
    const before = JSON.stringify(state);
    const view = selectAutopsy(state);
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('counts replaced and reserved questions and keeps door seals out of room tallies', () => {
    const state = stateWith('escaped');
    const [room] = state.rooms;
    const [spec] = state.manifest.finalDoor.slots;
    const review = state.manifest.rooms[1]?.lockSlots[1];
    if (!room || !spec || !review) throw new Error('fixture');
    const view = selectAutopsy({
      ...state,
      rooms: [{ ...room, published: true, lockSlots: room.lockSlots.map((slot) => ({ ...slot, status: 'solved' })) },
        ...state.rooms.slice(1).map((r) => ({ ...r, published: true }))],
      concepts: state.concepts.map((record) => record.conceptId === review.conceptId
        ? { ...record, firstQuestionResult: 'challenged', alternateUsed: true, alternateResult: 'wrong', return1Result: 'challenged' }
        : record),
      finalDoor: { ...state.finalDoor, slots: [{
        slotId: spec.slotId, origin: 'reserved', conceptId: spec.conceptId, currentQuestionId: spec.question.questionId,
        currentQuestionType: spec.question.lockType, returnNumber: null, label: null, status: 'challenged',
        appliedHint: null, candleLit: false, evidencePanelOpen: false,
      }] },
    });
    if (!view.available) throw new Error('expected available');
    expect(view.rooms[0]).toEqual({ roomId: room.roomId, counts: { open: 0, solved: 2, settled: 0, challenged: 0 } });
    expect(view.finalDoor).toEqual({ open: 0, solved: 0, settled: 0, challenged: 1 });
    expect(view.counts.challenged).toBe(1);
    // One selector (selectChallenges): the replaced question's challenge counts in its room (it left the
    // slot open), the reserved seal at the door; a return challenge counts only where its slot was played.
    expect(view.challenges.rooms.find((r) => r.roomId === state.rooms[1]?.roomId)?.challenged).toBe(2);
    expect(view.challenges.finalDoor).toBe(1);
    expect(view.challengedQuestions).toBe(view.challenges.total);
    expect(view.challengedQuestions).toBe(3);
    expect(view.reviewPassages).toEqual([{
      conceptId: review.conceptId, questionId: review.primaryQuestion.questionId, evidenceRefs: review.primaryQuestion.evidenceRefs,
    }]);
  });
});
