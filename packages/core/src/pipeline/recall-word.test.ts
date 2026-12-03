import { describe, expect, it } from 'vitest';
import { buildManifest } from '../test-support/manifest-fixture';
import type { CryptManifest } from '../runtime/manifest-types';
import { pickRecallWord } from './recall-word';
import type { RecallWordInput } from './recall-word';

// final-recall-sigils task 5.2. One room of three concepts, no alternates, no door questions:
// concept-1-1 owns q1, concept-1-2 owns q2, concept-1-3 owns q3.
const manifest: CryptManifest = buildManifest({ rooms: 1, conceptsPerRoom: 3, alternates: false, finalDoorQuestions: 0 });

function input(titles: readonly string[], citations: readonly number[], notesText: string): RecallWordInput {
  const questions = Object.fromEntries(citations.map((n, i) => [`q${i + 1}`, {
    prompt: 'p',
    explanation: '',
    excerpts: Array.from({ length: n }, () => ({ chunkId: 'c', quote: 'q' })),
  }]));
  const concepts = Object.fromEntries(titles.map((title, i) => [`concept-1-${i + 1}`, { title }]));
  return { manifest, content: { questions, concepts }, notesText };
}

const NOTES = 'The heart pumps blood. Valves stop backflow. Lungs add oxygen. The aorta is large.';

describe('pickRecallWord', () => {
  it('takes the most-cited concept when it qualifies', () => {
    expect(pickRecallWord(input(['Heart', 'Valves', 'Lungs'], [3, 2, 1], NOTES))).toBe('HEART');
  });
  it('skips a two-word top concept for the next one', () => {
    expect(pickRecallWord(input(['Heart valves', 'Lungs', 'Aorta'], [3, 2, 1], NOTES))).toBe('LUNGS');
  });
  it('skips the top two when both fail and takes the third', () => {
    expect(pickRecallWord(input(['Heart valves', 'Pump2', 'Aorta'], [3, 2, 1], NOTES))).toBe('AORTA');
  });
  it('gives null when no concept passes, with no error', () => {
    expect(pickRecallWord(input(['Heart valves', 'Ox', 'Circulation'], [3, 2, 1], NOTES))).toBeNull();
  });
  it('lets a higher-cited passing concept win over a lower-cited one that passes', () => {
    expect(pickRecallWord(input(['Valves', 'Heart', 'Lungs'], [1, 4, 2], NOTES))).toBe('HEART');
  });
  it('refuses a title with a digit, and titles of 3 and 9 letters', () => {
    expect(pickRecallWord(input(['Hea1t', 'Ear', 'Capillary'], [3, 2, 1], 'hea1t ear capillary'))).toBeNull();
  });
  it('refuses a title that is not in the notes', () => {
    expect(pickRecallWord(input(['Spleen', 'Lungs', 'Aorta'], [3, 2, 1], NOTES))).toBe('LUNGS');
  });
  it('breaks a tie by manifest order', () => {
    expect(pickRecallWord(input(['Lungs', 'Heart', 'Aorta'], [2, 2, 1], NOTES))).toBe('LUNGS');
  });
  it('uppercases a mixed-case title and matches without regard to case', () => {
    expect(pickRecallWord(input(['hEaRt', 'Lungs', 'Aorta'], [3, 2, 1], 'HEART and lungs'))).toBe('HEART');
  });
  it('does not match a title only inside a longer word', () => {
    expect(pickRecallWord(input(['Heart', 'Ox', 'Ox'], [3, 2, 1], 'A heartbeat, heartfelt and sweetheart.'))).toBeNull();
  });
  it('counts alternate and reserved final-door questions toward their concept', () => {
    const full = buildManifest({ rooms: 1, conceptsPerRoom: 2, alternates: true, finalDoorQuestions: 1 });
    const ids = [
      ...full.rooms.flatMap((r) => r.lockSlots.flatMap((s) => [s.primaryQuestion.questionId, s.alternateQuestion?.questionId ?? ''])),
      ...full.finalDoor.slots.map((s) => s.question.questionId),
    ];
    const questions = Object.fromEntries(ids.map((id) => [id, { prompt: 'p', explanation: '', excerpts: [{ chunkId: 'c', quote: 'q' }] }]));
    const doorConcept = full.finalDoor.slots[0]?.conceptId;
    const concepts = { 'concept-1-1': { title: 'Heart' }, 'concept-1-2': { title: 'Lungs' } };
    const word = pickRecallWord({ manifest: full, content: { questions, concepts }, notesText: NOTES });
    expect(word).toBe(doorConcept === 'concept-1-2' ? 'LUNGS' : 'HEART');
  });
});
