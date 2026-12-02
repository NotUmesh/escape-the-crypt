import type { ReactNode } from 'react';
import { useArtSet } from '../art-sets';
import { DeskScene } from './desk-scene';
import { DESK_TOP_ART, deskArea } from './desk-top';
import type { Size } from './desk-scene-layout';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { SettingsSlot } from './settings-slot';
import './open-book.css';
import './open-book-top.css';

export interface BringNotesScreenProps {
  /** The ingest flow, as the host builds it. It is placed on the open book unchanged. */
  readonly ingest: ReactNode | ((renderPages: (left: ReactNode, right: ReactNode) => ReactNode) => ReactNode);
  /** True once the notes are confirmed: the settings slot and the actions appear. */
  readonly confirmed: boolean;
  /** `StartActions` or equivalent. Shown after the notes are confirmed. */
  readonly actions?: ReactNode;
  /** Defaults to the (empty) `SettingsSlot`. */
  readonly settingsSlot?: ReactNode;
  /** The "Judge access" disclosure, only when generating is possible. In the book it sits on the left page. */
  readonly judgeAccess?: ReactNode;
  readonly backHref: string;
  /** True while the dig covers this screen: the book stays mounted so the notes survive a cancel. */
  readonly hidden?: boolean;
  readonly viewport?: Size;
}

/**
 * The open book on the desk. The pages are the existing ingest panels laid out in two pages
 * (see open-book.css); nothing about how they work changes. After Confirm the length and
 * difficulty slot and the Generate / sample actions follow, in that order.
 */
export function BringNotesScreen({
  ingest,
  confirmed,
  actions,
  settingsSlot = <SettingsSlot />,
  judgeAccess,
  backHref,
  hidden = false,
  viewport,
}: BringNotesScreenProps): ReactNode {
  const copy = FRONT_OF_HOUSE_COPY;
  const pages = useArtSet(typeof ingest === 'function' ? 'desk-top' : null)?.desktop.bookPages;
  const paged = typeof ingest === 'function';
  // In the book, Judge access sits on the left page under the confirmed notes, so the right page keeps
  // length, difficulty and Generate in view at 1280x720.
  const end = confirmed && <>
    <div className="book-settings-slot" data-testid="settings-slot">{settingsSlot}</div>
    <div className="bring__actions fh-panel" data-testid="bring-actions">{actions}{paged ? null : judgeAccess}</div>
  </>;
  const judge = paged && confirmed && judgeAccess !== undefined
    ? <div className="bring__judge fh-panel" data-testid="bring-judge">{judgeAccess}</div> : null;
  return (
    <div hidden={hidden} data-testid="bring-notes-screen">
      <DeskScene variant="book" viewport={viewport}>
        <main className={`bring${pages ? ' bring--top' : ''}`}>
          {pages && <img className="desk-top__layer" src={`${DESK_TOP_ART}/book-open.webp`} alt="" />}
          <div className="bring__tools">
            <a className="fh-button" href={backHref}>
              {copy.bring.back}
            </a>
          </div>
          <h1 className="fh-title bring__title">{copy.bring.title}</h1>
          <div className="book-pages" data-testid="book-pages">
            {typeof ingest === 'function' ? ingest((left, right) => (
              <>
                <div className="book-page" tabIndex={-1} style={pages && deskArea(pages.left)}>{left}{judge}</div>
                <div className="book-page" tabIndex={-1} style={pages && deskArea(pages.right)}>{right}{end}</div>
              </>
            )) : ingest}
          </div>
          {typeof ingest !== 'function' && end}
        </main>
      </DeskScene>
    </div>
  );
}
