import { useId, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, ReactNode } from 'react';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import type { LockSlotState } from '@escape-the-crypt/core';
import { useLockPanelContext } from './lock-panel-context';
import type { LockPanelProps } from './lock-panel-registry';
import { LockSubmit } from './lock-submit';

/** Reads "first letter" and "length" out of the hint, tolerating a missing or other hint. */
function firstLetterHint(
  hint: LockSlotState['appliedHint'],
  questionId: string,
): { readonly firstLetter: string; readonly length: number } | null {
  if (hint === null || hint.questionId !== questionId) return null;
  const effect = hint.effect;
  if (effect === null || effect.kind !== 'reveal-first-letter') return null;
  return { firstLetter: effect.firstLetter, length: effect.length };
}

/**
 * Rune cipher: a typed answer (Requirement 14). The draft lives in this component only; the
 * question panel remounts it with a new key when the slot's question changes. Text is rendered
 * as plain React text.
 */
export function RuneCipherPanel({ slotId, questionId }: LockPanelProps): ReactNode {
  const context = useLockPanelContext();
  const [draft, setDraft] = useState('');
  const [askForAnswer, setAskForAnswer] = useState(false);
  const inputId = useId();
  const messageId = useId();
  const lengthId = useId();

  if (context === null) return null;
  const prompt = context.content.questions[questionId]?.prompt ?? '';
  const rejected = context.rejection?.kind === 'invalid-submission' && context.rejection['slotId'] === slotId;
  const showMessage = askForAnswer || rejected;
  const hint = firstLetterHint(context.appliedHintFor(slotId), questionId);
  // Apprentice and Gravedigger see the letter count from the start; a used hint says it too.
  const letterCount = context.showAnswerLength === true ? (context.answerLengthFor?.(questionId) ?? null) : null;
  const slots = hint?.length ?? letterCount;
  // The answer's words, as letter counts ("left ventricle" is [4, 9]), so the count says letters, not
  // characters, and the carving leaves a gap between words. Used only when it matches the known length.
  const shape = answerShape(context?.payloadFor?.(slotId, questionId), slots);
  const letterTotal = shape === null ? slots : shape.reduce((sum, n) => sum + n, 0);
  const words = shape?.length ?? 1;
  // Each typed letter fills its box. Without a known count, one box per letter typed so far.
  const letters = [...draft.replace(/\s+/g, '')];
  const boxes = letterTotal ?? letters.length;

  function submit(): void {
    if (context === null) return;
    if (draft.trim() === '') {
      setAskForAnswer(true);
      return;
    }
    setAskForAnswer(false);
    context.dispatch({ type: 'submitAnswer', slotId, submission: { text: draft } });
  }

  function onChange(event: ChangeEvent<HTMLInputElement>): void {
    setDraft(event.target.value);
    setAskForAnswer(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    submit();
  }

  return (
    <div className="rune-cipher-panel">
      <p className="rune-cipher-panel__prompt">{prompt}</p>
      {hint === null && letterCount !== null ? (
        <p className="rune-cipher-panel__length" id={lengthId}>
          {ROOM_PLAY_LABELS.runeLetterCount(letterTotal ?? letterCount, words)}
        </p>
      ) : null}
      {hint === null ? null : (
        <p className="rune-cipher-panel__hint">
          {ROOM_PLAY_LABELS.runeHint(hint.firstLetter, letterTotal ?? hint.length, words)}
        </p>
      )}
      {boxes === 0 ? null : (
        <div className="rune-cipher-panel__carving" aria-hidden="true" data-testid="rune-carving">
          {Array.from({ length: boxes }, (_, index) => {
            const letter = letters[index] ?? (index === 0 ? hint?.firstLetter : undefined);
            const box = <span key={index} data-filled={letters[index] === undefined ? undefined : 'true'}>{letter ?? null}</span>;
            return wordStarts(shape).has(index) ? [<i key={`gap-${index}`} className="rune-cipher-panel__gap" />, box] : box;
          })}
        </div>
      )}
      <label htmlFor={inputId}>Your answer</label>
      <input
        id={inputId}
        type="text"
        value={draft}
        autoComplete="off"
        aria-describedby={[hint === null && letterCount !== null ? lengthId : null, showMessage ? messageId : null].filter(Boolean).join(' ') || undefined}
        onChange={onChange}
        onKeyDown={onKeyDown}
      />
      <LockSubmit onClick={submit} />
      {showMessage ? (
        <p id={messageId} role="alert" className="rune-cipher-panel__message">
          {ROOM_PLAY_LABELS.emptyAnswer}
        </p>
      ) : null}
    </div>
  );
}

/** Letters per word of a rune answer, when its non-space length plus the spaces equals `known`. */
export function answerShape(payload: unknown, known: number | null): readonly number[] | null {
  if (known === null || typeof payload !== 'object' || payload === null) return null;
  const answer = (payload as { readonly answer?: unknown }).answer;
  if (typeof answer !== 'string') return null;
  const words = answer.trim().split(/\s+/).map((word) => [...word].length);
  const total = words.reduce((sum, n) => sum + n, 0);
  return words.length > 1 && (total + words.length - 1 === known || total === known) ? words : null;
}

/** Box indexes where a new word starts (after the first), for the gap in the carving. */
function wordStarts(shape: readonly number[] | null): ReadonlySet<number> {
  const starts = new Set<number>();
  let at = 0;
  for (const n of shape?.slice(0, -1) ?? []) starts.add((at += n));
  return starts;
}
