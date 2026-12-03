import type { CryptContent } from '../mapper/crypt-content';
import type { CryptManifest } from '../runtime/manifest-types';

export interface RecallWordInput {
  readonly manifest: Pick<CryptManifest, 'rooms' | 'finalDoor'>;
  readonly content: Pick<CryptContent, 'questions' | 'concepts'>;
  /** The notes the questions cite: the edited text when the learner edited the extraction. */
  readonly notesText: string;
}

const TITLE = /^[A-Za-z]{4,8}$/;

/** Concept IDs in manifest order (rooms, then the final door), each once, with their questions. */
function conceptQuestions(manifest: RecallWordInput['manifest']): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (conceptId: string, questionId: string): void => {
    out.set(conceptId, [...(out.get(conceptId) ?? []), questionId]);
  };
  for (const room of manifest.rooms) {
    for (const slot of room.lockSlots) {
      add(slot.conceptId, slot.primaryQuestion.questionId);
      if (slot.alternateQuestion !== null) add(slot.conceptId, slot.alternateQuestion.questionId);
    }
  }
  for (const slot of manifest.finalDoor.slots) add(slot.conceptId, slot.question.questionId);
  return out;
}

/** True when `title` (letters A to Z only) appears in the notes as a whole word, ignoring case. */
export function inNotesAsWord(title: string, notesText: string): boolean {
  if (!TITLE.test(title)) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${title}(?![\\p{L}\\p{N}])`, 'iu').test(notesText);
}

/**
 * The final recall word of a generated crypt (final-recall-sigils, Requirement 4). Concepts in the
 * assembled manifest are ranked by citations (evidence excerpts over all their questions: primary,
 * alternate and reserved final-door), ties in manifest order. The first whose title is one word of 4
 * to 8 letters A to Z that appears in the notes as a whole word gives the word, uppercased. Null when
 * none passes. Pure, and no model is called.
 */
export function pickRecallWord(input: RecallWordInput): string | null {
  const ranked = [...conceptQuestions(input.manifest)].map(([conceptId, questionIds], order) => ({
    conceptId,
    order,
    citations: questionIds.reduce((n, id) => n + (input.content.questions[id]?.excerpts.length ?? 0), 0),
  }));
  ranked.sort((a, b) => b.citations - a.citations || a.order - b.order);
  for (const { conceptId } of ranked) {
    const title = input.content.concepts[conceptId]?.title.trim() ?? '';
    if (inNotesAsWord(title, input.notesText)) return title.toUpperCase();
  }
  return null;
}
