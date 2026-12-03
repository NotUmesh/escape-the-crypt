import { useId, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { LETTER_COPY } from '@escape-the-crypt/core';
import { StationsGuide } from './stations-guide';
import './letter-spread.css';

export interface LetterSpreadProps {
  /** The letter's art, drawn behind the two pages when it exists. */
  readonly artUrl?: string;
  readonly onFold: () => void;
}

/**
 * "Read this first": the scholar's note on the left page and the stations guide on the right. It
 * opens full screen over the desk. Escape and "Fold the letter" both fold it.
 */
export function LetterSpread({ artUrl, onFold }: LetterSpreadProps): ReactNode {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const howId = useId();
  useLayoutEffect(() => {
    const node = dialog.current;
    if (node !== null && !node.open) node.showModal();
    title.current?.focus();
    return () => node?.close();
  }, []);
  return (
    <dialog ref={dialog} className="letter-spread" aria-labelledby={titleId} data-testid="letter-spread"
      style={artUrl === undefined ? undefined : { '--letter-art': `url("${artUrl}")` } as CSSProperties}
      onCancel={(event) => { event.preventDefault(); onFold(); }}>
      <div className="letter-spread__pages">
        <article className="letter-spread__page letter-spread__page--left">
          <h2 id={titleId} ref={title} tabIndex={-1}>{LETTER_COPY.heading}</h2>
          <p>{LETTER_COPY.note}</p>
          <div className="letter-spread__lore">
            {LETTER_COPY.lore.map((line) => <p key={line}>{line}</p>)}
          </div>
          <section className="letter-spread__how" aria-labelledby={howId}>
            <h3 id={howId}>{LETTER_COPY.howHeading}</h3>
            <ul>{LETTER_COPY.how.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
          <button type="button" className="fh-button" onClick={onFold}>{LETTER_COPY.fold}</button>
        </article>
        <div className="letter-spread__page letter-spread__page--right">
          <StationsGuide mode="letter" />
        </div>
      </div>
    </dialog>
  );
}
