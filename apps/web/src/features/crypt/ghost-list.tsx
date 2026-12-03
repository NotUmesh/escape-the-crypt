import { useState } from 'react';
import type { ReactNode } from 'react';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { ghostName } from './accessible-names';
import { assignGhostAnchors } from './ghost-assignment';
import { HAUNT_COPY } from './haunt-copy';

/** The fields of a pending ghost this list reads (a subset of State.ghosts entries). */
export interface GhostItem {
  readonly conceptId: string;
  readonly returnNumber: 1 | 2;
  readonly due: boolean;
}

export interface GhostListProps {
  readonly ghosts: readonly GhostItem[];
  /** Number of Ghost_Anchors in the current Scene_File, when known. */
  readonly anchorCount?: number;
  /** Lit Spirit_Candles for the current room or the final door. */
  readonly spiritCandleCount?: number;
  readonly conceptTitle?: (id: string) => string;
  /** True over the room art, where the ghosts are drawn: the list is then for screen readers only. */
  readonly visuallyHidden?: boolean;
}

/** Pending ghosts and lit Spirit_Candles as plain text. Never intercepts pointer events (Requirement 18.10). */
export function GhostList({ ghosts, anchorCount = 0, spiritCandleCount = 0, conceptTitle, visuallyHidden = false }: GhostListProps): ReactNode {
  const [tagged, setTagged] = useState<string>();
  if (ghosts.length === 0 && spiritCandleCount === 0) return null;
  const placed = assignGhostAnchors(ghosts, anchorCount);
  return (
    <div className={`ghost-list${visuallyHidden ? ' visually-hidden' : ''}`} data-testid="ghost-list">
      {placed.length > 0 ? (
        <ul className="ghost-list__ghosts">
          {placed.map(({ ghost, anchorIndex }) => (
            <li
              key={`${ghost.conceptId}:${ghost.returnNumber}`}
              className="ghost-list__ghost"
              data-anchor={anchorIndex ?? undefined}
            >
              {/* Hidden from sight, the list holds text only: no focus stop the eye cannot see. */}
              {visuallyHidden && conceptTitle !== undefined && !ghost.due ? <span>{HAUNT_COPY.later(conceptTitle(ghost.conceptId))}</span>
              : conceptTitle === undefined || ghost.due ? <>
                <span>{ghostName(ghost.returnNumber)}</span>
                {ghost.due ? null : <span className="ghost-list__later"> {ROOM_PLAY_LABELS.ghostReturnsLater}</span>}
              </> : <button type="button" className="costume-plaque"
                aria-label={HAUNT_COPY.later(conceptTitle(ghost.conceptId))} aria-pressed={tagged === ghost.conceptId}
                onClick={() => setTagged(tagged === ghost.conceptId ? undefined : ghost.conceptId)}>
                {tagged === ghost.conceptId ? conceptTitle(ghost.conceptId) : ghostName(ghost.returnNumber)}
              </button>}
            </li>
          ))}
        </ul>
      ) : null}
      {spiritCandleCount > 0 ? (
        <p className="ghost-list__spirit">
          <span className="ghost-list__flame" aria-hidden="true">
            {'\u2726'}
          </span>{' '}
          {ROOM_PLAY_LABELS.spiritCandlesLit(spiritCandleCount)}
        </p>
      ) : null}
    </div>
  );
}
