import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildManifest } from '../test-support/manifest-fixture';
import { inNotesAsWord, pickRecallWord } from './recall-word';
import type { RecallWordInput } from './recall-word';

// Titles that pass or fail for different reasons: a phrase, a digit, too short, too long, not A to Z.
const TITLES = ['Heart', 'Valve', 'Aorta', 'Lungs', 'Pump', 'Atrium', 'Septum', 'Ventricle', 'Ox', 'Two words', 'Vein2', 'Café', 'Pulse', 'Rhythm'];
const NOTE_WORDS = ['heart', 'Valve', 'AORTA', 'lungs', 'pumps', 'atrium', 'heartbeat', 'septum', 'pulse', 'blood', 'the', 'and'];

const caseArb = fc.record({
  rooms: fc.integer({ min: 1, max: 3 }),
  perRoom: fc.integer({ min: 1, max: 4 }),
  alternates: fc.boolean(),
  door: fc.integer({ min: 0, max: 4 }),
  titles: fc.array(fc.constantFrom(...TITLES), { minLength: 12, maxLength: 12 }),
  citations: fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 60, maxLength: 60 }),
  notes: fc.array(fc.constantFrom(...NOTE_WORDS), { maxLength: 30 }).map((w) => w.join(' ')),
});

type Case = typeof caseArb extends fc.Arbitrary<infer T> ? T : never;
function inputOf(c: Case): RecallWordInput {
  const manifest = buildManifest({ rooms: c.rooms, conceptsPerRoom: c.perRoom, alternates: c.alternates, finalDoorQuestions: c.door });
  const ids = [
    ...manifest.rooms.flatMap((r) => r.lockSlots.flatMap((s) => [s.primaryQuestion.questionId, ...(s.alternateQuestion === null ? [] : [s.alternateQuestion.questionId])])),
    ...manifest.finalDoor.slots.map((s) => s.question.questionId),
  ];
  const questions = Object.fromEntries(ids.map((id, i) => [id, {
    prompt: 'p', explanation: '', excerpts: Array.from({ length: c.citations[i] ?? 1 }, () => ({ chunkId: 'c', quote: 'q' })),
  }]));
  const conceptIds = manifest.rooms.flatMap((r) => r.lockSlots.map((s) => s.conceptId));
  const concepts = Object.fromEntries(conceptIds.map((id, i) => [id, { title: c.titles[i] ?? 'Ox' }]));
  return { manifest, content: { questions, concepts }, notesText: c.notes };
}

/** The ranking the rule describes: citations descending, ties in manifest order. */
function ranked(input: RecallWordInput): string[] {
  const order: string[] = [];
  const cites = new Map<string, number>();
  const add = (conceptId: string, questionId: string): void => {
    if (!cites.has(conceptId)) order.push(conceptId);
    cites.set(conceptId, (cites.get(conceptId) ?? 0) + (input.content.questions[questionId]?.excerpts.length ?? 0));
  };
  for (const room of input.manifest.rooms) for (const s of room.lockSlots) {
    add(s.conceptId, s.primaryQuestion.questionId);
    if (s.alternateQuestion !== null) add(s.conceptId, s.alternateQuestion.questionId);
  }
  for (const s of input.manifest.finalDoor.slots) add(s.conceptId, s.question.questionId);
  return [...order].sort((a, b) => (cites.get(b) ?? 0) - (cites.get(a) ?? 0) || order.indexOf(a) - order.indexOf(b));
}

const passes = (input: RecallWordInput, conceptId: string): boolean =>
  inNotesAsWord(input.content.concepts[conceptId]?.title.trim() ?? '', input.notesText);

describe('Property 5: Word selection', () => {
  /** **Validates: Requirements 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 4.5** */
  it('picks the first ranked concept whose title passes every check, or null when none does', () => {
    let sawWord = false;
    let sawNull = false;
    let sawSkippedTop = false;
    fc.assert(
      fc.property(caseArb, (c) => {
        const input = inputOf(c);
        const word = pickRecallWord(input);
        // (e) the same result twice.
        expect(pickRecallWord(input)).toBe(word);
        const order = ranked(input);
        const first = order.findIndex((id) => passes(input, id));
        if (word === null) {
          // (c) null iff no ranked concept passes; (d) a failing top concept never hides a passing lower one.
          expect(first).toBe(-1);
          sawNull = true;
          return;
        }
        // (a) 4 to 8 letters A to Z, a whole word of the notes regardless of case.
        expect(word).toMatch(/^[A-Z]{4,8}$/);
        expect(new RegExp(`(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`, 'iu').test(input.notesText)).toBe(true);
        // (b) the uppercased title of the first passing concept; every one ranked before it fails.
        expect(first).toBeGreaterThanOrEqual(0);
        expect(word).toBe(input.content.concepts[order[first] as string]?.title.trim().toUpperCase());
        for (const id of order.slice(0, first)) expect(passes(input, id)).toBe(false);
        sawWord = true;
        sawSkippedTop ||= first > 0;
      }),
      { numRuns: 400 },
    );
    expect(sawWord && sawNull && sawSkippedTop).toBe(true);
  });
});
