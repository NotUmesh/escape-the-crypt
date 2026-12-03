import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DescentGate } from '../descent/descent-gate';
import { isRoomClip } from '../descent/clip-sources';
import type { EndgameClip } from '../descent/clip-sources';

/** `room-fade`: into the next room where no clip was made (or it is missing). */
export type DescentVariant = 'clips' | 'desk-top' | 'fade' | 'room-fade' | EndgameClip;

const ROOM_TARGETS = '.room-hotspot, .room-screen__lock-button';
const MAX_FRAMES = 30;

function focusDestination(variant: DescentVariant, next: boolean): () => void {
  const screen = variant === 'escape' ? '.final-door--escaped' : variant === 'final-door' ? '.final-door' : '.room-screen';
  // After the door into the next room, focus starts at the new room's title, as on any room change.
  const selector = variant === 'escape' ? '.final-door__button' : variant === 'final-door' ? '.final-door__seal-button'
    : next ? '.room-screen__title' : ROOM_TARGETS;
  const focus = (): boolean => {
    const destination = document.querySelector(screen);
    if (destination?.contains(document.activeElement)) return true;
    const target = destination?.querySelector<HTMLElement>(selector);
    if (target == null) return false;
    target.focus();
    return true;
  };
  const destination = document.querySelector(screen);
  if (variant === 'final-door' && destination !== null) {
    // The clips can end before the room art (or its fallback) has drawn the seals.
    const observer = new MutationObserver(() => {
      if (document.activeElement !== document.body || focus()) observer.disconnect();
    });
    if (!focus()) observer.observe(destination, { childList: true, subtree: true });
    return () => observer.disconnect();
  }
  let frames = 0;
  let frame = 0;
  const attempt = (): void => {
    if (focus()) return;
    frames += 1;
    if (frames < MAX_FRAMES) frame = requestAnimationFrame(attempt);
  };
  attempt();
  return () => cancelAnimationFrame(frame);
}

export interface Descent {
  readonly variant: DescentVariant | null;
  /** `fresh` marks a run started new, not restored; such a run gets its opening chapter even from the desk. */
  readonly begin: (variant: DescentVariant, then?: DescentVariant, fresh?: boolean) => void;
  readonly fresh: boolean;
  readonly end: () => void;
}

/** Which descent is up over a freshly started run. It is view state only; the run does not know about it. */
export function useDescent(enabled: boolean): Descent {
  const [variant, setVariant] = useState<DescentVariant | null>(null);
  const focusAfter = useRef<DescentVariant | null>(null);
  const following = useRef<DescentVariant | null>(null);
  const fresh = useRef(false);
  const begin = useCallback(
    (next: DescentVariant, then?: DescentVariant, isFresh = false): void => {
      if (!enabled) return;
      fresh.current = isFresh;
      following.current = then ?? null;
      setVariant(next);
    },
    [enabled],
  );
  const end = useCallback((): void => {
    const next = following.current;
    following.current = null;
    if (next === null) focusAfter.current = variant;
    setVariant(next);
  }, [variant]);
  useEffect(() => {
    const destination = focusAfter.current;
    if (variant !== null || destination === null) return;
    focusAfter.current = null;
    return focusDestination(destination, isRoomClip(destination) || destination === 'room-fade');
  }, [variant]);
  return { variant, begin, end, fresh: fresh.current };
}

export interface DescentLayerProps {
  readonly variant: DescentVariant | null;
  readonly onDone: () => void;
  readonly announce: (message: string) => void;
  /**
   * True once a run is playing (or failed to start): the wrapper is then the page's `main`, with the
   * app's page frame. Before that the host's own screens draw their own `main`, so it draws no box.
   */
  readonly landmark: boolean;
  /** The run's screens. They stay mounted and unchanged; while the descent is up they are inert. */
  readonly children: ReactNode;
}

/**
 * Keeps the run's screens in one stable wrapper so the descent can cover them without remounting.
 * The wrapper draws no box of its own. While the descent is up the screens beneath are inert (no
 * focus, no clicks, hidden from screen readers); the gate itself always has a Skip button.
 */
export function DescentLayer({ variant, onDone, announce, landmark, children }: DescentLayerProps): ReactNode {
  const props = { inert: variant !== null, 'data-descending': variant ?? undefined };
  return (
    <>
      {landmark ? (
        <main className="screen crypt-stage crypt-stage--page" {...props}>
          {children}
        </main>
      ) : (
        <div className="crypt-stage" {...props}>
          {children}
        </div>
      )}
      {variant === null ? null : <DescentGate key={variant} variant={variant} onDone={onDone} announce={announce} />}
    </>
  );
}
