import { citationLabel, resolveQuote } from '@escape-the-crypt/core';
import type { CryptContent, FinalDoorSlotState, LockSlotState, ReturnSlotState } from '@escape-the-crypt/core';

import type { RoomAssets } from '../../state/room-assets';

export type EvidenceResult = 'correct' | 'wrong' | null;

/**
 * Which evidence wording a slot's panel shows. A Lock_Slot follows its judged result;
 * Return_Slots and Final_Door slots carry none, so their status decides.
 * Challenged and open slots show neither wording.
 */
export function evidenceResult(slot: LockSlotState | ReturnSlotState | FinalDoorSlotState): EvidenceResult {
  if ('judgedResult' in slot) {
    return slot.judgedResult === 'correct' || slot.judgedResult === 'wrong' ? slot.judgedResult : null;
  }
  if (slot.status === 'solved') return 'correct';
  if (slot.status === 'settled') return 'wrong';
  return null;
}

/** One excerpt of a Crypt_Content entry. Its `optionId` marks an Option_Excerpt. */
export type Excerpt = CryptContent['questions'][string]['excerpts'][number];

export interface ResolvedExcerpt {
  readonly quote: string;
  readonly citationLabel: string;
  readonly matched: boolean;
}

/**
 * Resolves one excerpt against the run's chunks. `matched` is true only when the quote resolves
 * to exactly one place in a known chunk. An unknown chunk gives an empty label and `matched: false`.
 */
export function resolveExcerpt(
  assets: Pick<RoomAssets, 'chunks'>,
  excerpt: Excerpt,
  source: 'notes' | 'sample',
): ResolvedExcerpt {
  const chunk = assets.chunks.get(excerpt.chunkId);
  const matched = chunk !== undefined && resolveQuote(assets.chunks, excerpt.chunkId, excerpt.quote).ok;
  return {
    quote: excerpt.quote,
    citationLabel: chunk === undefined ? '' : citationLabel(chunk, source),
    matched,
  };
}

/**
 * The excerpt that proves the right answer: the key option's on a séance question, else the first
 * excerpt that belongs to no option (the answer's own evidence), else the first. Returns its index.
 */
export function provingExcerptIndex(excerpts: readonly Excerpt[], keyOptionId?: string): number {
  if (excerpts.length === 0) return -1;
  const key = keyOptionId === undefined ? -1 : excerpts.findIndex((e) => e.optionId === keyOptionId);
  if (key >= 0) return key;
  const own = excerpts.findIndex((e) => e.optionId === undefined);
  return own >= 0 ? own : 0;
}

/** A passage around the proving line: the line itself, with a sentence of context on each side. */
export interface ProofPassage {
  readonly before: string;
  readonly line: string;
  readonly after: string;
}

const CONTEXT_CHARS = 220;

/**
 * Finds the quote in its chunk (the same resolution as the matched label) and returns it with up to
 * one sentence before and after, cut at sentence ends and at about 220 characters each side. When the
 * quote does not resolve, the quote alone is the passage.
 */
export function proofPassage(assets: Pick<RoomAssets, 'chunks'>, excerpt: Excerpt): ProofPassage {
  const chunk = assets.chunks.get(excerpt.chunkId);
  const found = chunk === undefined ? null : resolveQuote(assets.chunks, excerpt.chunkId, excerpt.quote);
  if (chunk === undefined || found === null || !found.ok) return { before: '', line: excerpt.quote, after: '' };
  const text = chunk.text;
  const { start, end } = found.value;
  const fromStart = start <= CONTEXT_CHARS;
  const head = text.slice(Math.max(0, start - CONTEXT_CHARS), start);
  // Sentence ends inside the head: one full sentence of context, plus the start of the quote's own.
  const ends = [...head.matchAll(/[.!?]\s+/g)].map((m) => (m.index ?? 0) + m[0].length);
  const cut = ends.length >= 2 ? ends[ends.length - 2] : ends.length === 1 && !fromStart ? ends[0] : fromStart ? 0 : null;
  const before = cut === null || cut === undefined ? '' : head.slice(cut);
  const tail = text.slice(end, end + CONTEXT_CHARS);
  const stop = tail.search(/[.!?](\s|$)/);
  const after = stop < 0 ? (end + CONTEXT_CHARS >= text.length ? tail : '') : tail.slice(0, stop + 1);
  return { before, line: text.slice(start, end), after };
}
/** One line on why: the explanation's first sentence. A full stop inside a number (TLS 1.2) ends nothing. */
export function whyLine(explanation: string): string {
  const match = /^.*?[.!?](?=\s|$)/s.exec(explanation.trim());
  return (match?.[0] ?? explanation).trim();
}

/**
 * Orders excerpts by index so each appears once: the chosen Option_Excerpt, then the key
 * Option_Excerpt, then the rest in stored order. A missing or repeated option id adds nothing extra.
 */
export function orderExcerpts(
  excerpts: readonly Excerpt[],
  chosenOptionId?: string,
  keyOptionId?: string,
): Excerpt[] {
  const used = new Set<number>();
  const result: Excerpt[] = [];
  const take = (index: number): void => {
    const excerpt = excerpts[index];
    if (excerpt === undefined || used.has(index)) return;
    used.add(index);
    result.push(excerpt);
  };
  for (const optionId of [chosenOptionId, keyOptionId]) {
    if (optionId === undefined) continue;
    take(excerpts.findIndex((e) => e.optionId === optionId));
  }
  excerpts.forEach((_e, index) => take(index));
  return result;
}