import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { deleteCrypt } from '../../state/storage/run-repository';

export interface DeleteCryptProps {
  readonly factory: IDBFactory | undefined;
  readonly manifestId: string;
  /** Called after the crypt and its runs are gone. The host reloads the shelf and moves focus. */
  readonly onDeleted: () => void;
  /** The host's announcer: the outcome is read once. */
  readonly announce: (message: string) => void;
  /** Test seam. Defaults to the storage delete. */
  readonly remove?: typeof deleteCrypt;
}

/**
 * "Delete this crypt" on a saved crypt's card. It asks first, in place: the question takes focus,
 * "Keep it" puts focus back on the Delete button, and "Delete" removes the crypt, its runs and their
 * events from this device. Nothing else is touched (the notes stay in the notes book's store).
 */
export function DeleteCrypt({ factory, manifestId, onDeleted, announce, remove = deleteCrypt }: DeleteCryptProps): ReactNode {
  const copy = FRONT_OF_HOUSE_COPY.book;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const questionId = useId();
  const returnFocus = useRef(false);
  useEffect(() => {
    if (asking) question.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current = false;
      opener.current?.focus();
    }
  }, [asking]);
  function confirm(): void {
    setBusy(true);
    void remove(factory, manifestId).then((result) => {
      setBusy(false);
      if (result.ok) {
        announce(copy.deleted);
        onDeleted();
        return;
      }
      setFailed(true);
      announce(copy.deleteFailed);
    }, () => {
      setBusy(false);
      setFailed(true);
      announce(copy.deleteFailed);
    });
  }
  return (
    <div className="delete-crypt" data-testid="delete-crypt">
      {asking ? (
        <div className="delete-crypt__confirm" role="group" aria-labelledby={questionId}>
          <p id={questionId} ref={question} tabIndex={-1}>{copy.deleteConfirm}</p>
          <div className="delete-crypt__buttons">
            <button type="button" className="fh-button" disabled={busy} aria-disabled={busy || undefined} onClick={confirm}>
              {copy.deleteYes}
            </button>
            <button type="button" className="fh-button" disabled={busy} onClick={() => { returnFocus.current = true; setAsking(false); }}>
              {copy.deleteKeep}
            </button>
          </div>
        </div>
      ) : (
        <button ref={opener} type="button" className="fh-button delete-crypt__open" onClick={() => { setFailed(false); setAsking(true); }}>
          {copy.delete}
        </button>
      )}
      {failed ? <p className="fh-note">{copy.deleteFailed}</p> : null}
    </div>
  );
}
