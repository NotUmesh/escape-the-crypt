import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { STATIONS_GUIDE_COPY, STATION_COPY, STATION_ORDER } from '@escape-the-crypt/core';
import type { LockType } from '@escape-the-crypt/core';
import { SKIP_GUIDE_KEY, readFlag, writeFlag } from './guide-prefs';
import './stations-guide.css';

export type StationsGuideMode = 'letter' | 'before-descent' | 'menu';

export interface StationsGuideProps {
  readonly mode: StationsGuideMode;
  /** The stations this crypt uses. Only the before-descent mode dims the others. */
  readonly usedTypes?: readonly LockType[];
  /** The card line, such as "The human heart · Short · 2 rooms, 6 locks". */
  readonly cardLine?: string;
  readonly onBegin?: () => void;
  readonly onBack?: () => void;
  readonly beginLabel?: string;
  /** False keeps focus where it is (the dig screen puts focus on its own progress line). Default true. */
  readonly autoFocus?: boolean;
  /** Replaces the before-descent note, for example while the crypt is still being dug. */
  readonly note?: string;
  /** While true, Begin stays focusable but does nothing, and is described by the note. */
  readonly beginUnavailable?: boolean;
  /** Moves focus to Begin once, for example when a crypt that was being dug is ready. */
  readonly focusBegin?: boolean;
}

function StationArt({ type }: { readonly type: LockType }): ReactNode {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="stations-guide__art stations-guide__art--drawn" aria-hidden="true" />;
  return <img className="stations-guide__art" src={`/art/locks/${type}/closed.webp`} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

/**
 * The six stations: picture, name, what each asks and a line of lore. One component in three places.
 * In `before-descent` the crypt's own stations are bright and the rest are dim, with a text label
 * so the difference never rests on dimming alone. Focus starts on the heading in the two modes that
 * open on their own; in the letter the letter's own title takes it.
 */
export function StationsGuide({
  mode, usedTypes, cardLine, onBegin, onBack, beginLabel, autoFocus = true, note, beginUnavailable = false, focusBegin = false,
}: StationsGuideProps): ReactNode {
  const copy = STATIONS_GUIDE_COPY;
  const heading = useRef<HTMLHeadingElement>(null);
  const begin = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const noteId = useId();
  const [skip, setSkip] = useState(() => readFlag(SKIP_GUIDE_KEY));
  const descending = mode === 'before-descent';
  useEffect(() => {
    if (mode !== 'letter' && autoFocus) heading.current?.focus();
  }, [mode, autoFocus]);
  useEffect(() => {
    if (focusBegin) begin.current?.focus();
  }, [focusBegin]);
  return (
    <section className={`stations-guide stations-guide--${mode}`} aria-labelledby={headingId} data-testid="stations-guide">
      <h2 id={headingId} className="stations-guide__heading" ref={heading} tabIndex={-1}>
        {descending ? copy.beforeDescent : copy.heading}
      </h2>
      {cardLine === undefined ? null : <p className="stations-guide__card">{cardLine}</p>}
      {descending ? <p className="stations-guide__note" id={noteId}>{note ?? copy.beforeDescentNote}</p> : null}
      <ul className="stations-guide__grid" aria-label={copy.gridLabel}>
        {STATION_ORDER.map((type) => {
          const dim = descending && usedTypes !== undefined && !usedTypes.includes(type);
          const station = STATION_COPY[type];
          return (
            <li key={type} className={`stations-guide__station${dim ? ' stations-guide__station--dim' : ''}`} data-station={type}>
              <StationArt type={type} />
              <h3>{station.name}</h3>
              <p className="stations-guide__asks">{station.asks}</p>
              <p className="stations-guide__lore">{station.lore}</p>
              {dim ? <p className="stations-guide__sealed">{copy.sealedNote}</p> : null}
            </li>
          );
        })}
      </ul>
      {descending ? (
        <div className="stations-guide__actions">
          <label className="stations-guide__tick">
            <input type="checkbox" checked={skip} onChange={(event) => { setSkip(event.target.checked); writeFlag(SKIP_GUIDE_KEY, event.target.checked); }} />
            {copy.skipTick}
          </label>
          <button type="button" ref={begin} className="fh-button costume-seal" aria-disabled={beginUnavailable || undefined}
            aria-describedby={beginUnavailable ? noteId : undefined} onClick={beginUnavailable ? undefined : onBegin}>
            {beginLabel ?? copy.begin}
          </button>
          {onBack === undefined ? null : <button type="button" className="fh-button" onClick={onBack}>{copy.back}</button>}
        </div>
      ) : null}
    </section>
  );
}
