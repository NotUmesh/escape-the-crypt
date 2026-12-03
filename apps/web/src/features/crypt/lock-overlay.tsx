import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import type { LockType } from '@escape-the-crypt/core';
import { CandleIcon } from '../costume/ornaments';
import { useOptionalSound } from '../sound';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import type { ArtFailureLog } from './art-failure-log';
import { CloseUpMotion, MovingParts } from './close-up-motion';
import type { CloseUpMove } from './close-up-motion';
import { GhostFigure } from './ghost-layer';
import { OverlayStatusHost } from './lock-overlay-context';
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
  /** True when the room zoomed into the station first: the close-up then fades in after the zoom. */
  readonly zoomed?: boolean;
  readonly children: ReactNode;
}

/** How long a correct answer plays out in the close-up before the evidence slides in. */
export const REVEAL_MS = 900;

/**
 * The close-up of one station with its question. A correct answer happens in the world first: the
 * close-up holds, the lock opens with a warm light and its sound, and only then does the evidence
 * slide in. Under reduced motion the evidence shows at once. There is never any shake.
 */
export function LockOverlay({ heading, lockType, solved, evidence, ghostRises, hints, log, onClose, zoomed = false, children }: Props): ReactNode {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const statusHost = useContext(OverlayStatusHost);
  const menu = useContext(PlayMenuSlot);
  const reduced = usePrefersReducedMotion();
  const play = useOptionalSound()?.play;
  const [move, setMove] = useState<CloseUpMove | null>(null);
  const [revealing, setRevealing] = useState(false);
  const wasSolved = useRef(solved);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    const opened = solved && !wasSolved.current;
    wasSolved.current = solved;
    if (!opened) return undefined;
    play?.('lock-open');
    if (reduced) return undefined;
    setRevealing(true);
    const timer = setTimeout(() => setRevealing(false), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [solved, reduced, play]);

  function close(): void {
    dialogRef.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="lock-overlay"
      data-zoomed={zoomed && !reduced ? 'true' : undefined}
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
        <h2 id={titleId}>{heading}</h2>
        {hints === null ? null : <p>
          <CandleIcon lit={hints > 0} />{hints > 0 ? ROOM_PLAY_LABELS.hintsLeft(hints) : ROOM_PLAY_LABELS.noHintsLeft}
        </p>}
        {menu}
      </header>
      <div className="lock-overlay__status" ref={statusHost} />
      <div className="lock-overlay__body" data-testid="lock-closeup" data-side="right" data-lock={lockType} data-state={solved ? 'open' : 'closed'}
        data-revealing={revealing ? 'true' : undefined}>
        <div className="lock-overlay__object" aria-hidden="true">
          <div className="lock-overlay__frame">
            <CloseUpArt key={lockType} lockType={lockType} solved={solved} log={log} className="lock-overlay__art" />
            {solved ? null : <MovingParts lockType={lockType} move={move} className="lock-overlay__art" />}
            {revealing ? <span className="lock-overlay__bloom" data-testid="lock-bloom" /> : null}
            {ghostRises ? <span className="lock-overlay__ghost ghost-art ghost-art--rise"><GhostFigure /></span> : null}
          </div>
        </div>
        <div className="lock-overlay__paper costume-paper" data-hold={revealing ? 'true' : undefined}>
          <CloseUpMotion.Provider value={setMove}>
            {children}
          </CloseUpMotion.Provider>
        </div>
      </div>
    </dialog>
  );
}
