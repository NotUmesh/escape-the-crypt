import type { ReactNode, RefObject } from 'react';
import { RECALL_COPY } from '@escape-the-crypt/core';

/**
 * The card's actions. While the recall is pending: "Place one sigil" (unlimited, not scored) and
 * "Skip the recall", which is always there. Once solved: "Continue to the seals".
 */
export function RecallControls({ solved, skipRef, continueRef, onHelp, onSkip, onContinue }: {
  readonly solved: boolean;
  readonly skipRef: RefObject<HTMLButtonElement | null>;
  readonly continueRef: RefObject<HTMLButtonElement | null>;
  readonly onHelp: () => void;
  readonly onSkip: () => void;
  readonly onContinue: () => void;
}): ReactNode {
  if (solved) {
    return (
      <div className="recall-card__controls">
        <button type="button" ref={continueRef} className="recall-card__button costume-seal" onClick={onContinue}>
          {RECALL_COPY.continueToSeals}
        </button>
      </div>
    );
  }
  return (
    <div className="recall-card__controls">
      <button type="button" className="recall-card__button" onClick={onHelp}>{RECALL_COPY.help}</button>
      <button type="button" ref={skipRef} className="recall-card__button" data-testid="recall-skip" onClick={onSkip}>
        {RECALL_COPY.skip}
      </button>
    </div>
  );
}
