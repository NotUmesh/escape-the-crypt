import { useContext, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import type { LockType } from '@escape-the-crypt/core';
import { CandleIcon } from '../costume/ornaments';
import type { ArtFailureLog } from './art-failure-log';
import { GhostFigure } from './ghost-layer';
import { LockActionHost, OverlayStatusHost } from './lock-overlay-context';
import { CloseUpArt } from './lock-closeup';
import { PlayMenuSlot } from './play-stage';
import './lock-overlay.css';

interface Props {
  readonly heading: string;
  readonly lockType: LockType;
  readonly solved: boolean;
  readonly evidence: boolean;
  readonly ghostRises: boolean;
  readonly hints: number | null;
  readonly log: ArtFailureLog;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export function LockOverlay({ heading, lockType, solved, evidence, ghostRises, hints, log, onClose, children }: Props): ReactNode {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const statusHost = useContext(OverlayStatusHost);
  const [actionHost, setActionHost] = useState<HTMLElement | null>(null);
  const menu = useContext(PlayMenuSlot);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function close(): void {
    dialogRef.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="lock-overlay"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!evidence) close();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        if (!evidence) close();
      }}
    >
      <header className="lock-overlay__hud costume-stone">
        {!evidence ? <button type="button" className="lock-overlay__back" onClick={close}>{ROOM_PLAY_LABELS.backToRoom}</button> : null}
        <h2 id={titleId}>{heading}</h2>
        {hints === null ? null : <p>
          <CandleIcon lit={hints > 0} />{hints > 0 ? ROOM_PLAY_LABELS.hintsLeft(hints) : ROOM_PLAY_LABELS.noHintsLeft}
        </p>}
        {menu}
      </header>
      <div className="lock-overlay__status" ref={statusHost} />
      <div className="lock-overlay__body" data-testid="lock-closeup" data-side="right" data-lock={lockType} data-state={solved ? 'open' : 'closed'}>
        <div className="lock-overlay__object" aria-hidden="true">
          <div className="lock-overlay__frame">
            <CloseUpArt key={lockType} lockType={lockType} solved={solved} log={log} className="lock-overlay__art" />
            {ghostRises ? <span className="lock-overlay__ghost ghost-art ghost-art--rise"><GhostFigure /></span> : null}
          </div>
        </div>
        <div className="lock-overlay__paper costume-paper">
          <LockActionHost.Provider value={actionHost}>{children}</LockActionHost.Provider>
        </div>
      </div>
      <footer className="lock-overlay__ledge costume-stone" ref={setActionHost} hidden={evidence} />
    </dialog>
  );
}
