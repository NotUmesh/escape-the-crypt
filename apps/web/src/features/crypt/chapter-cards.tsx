import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FIRST_CHAPTER_TAG_LINE, ROOM_CHAPTER_COPY as copy } from '@escape-the-crypt/core';
import type { Event, State } from '@escape-the-crypt/core';
import { CryptKeeperStrip, useKeeperQueue } from './crypt-keeper';
import { useOptionalSound } from '../sound';
import './chapter-cards.css';

interface Props {
  readonly state: State;
  readonly intro: boolean;
  readonly paused: boolean;
  readonly announce: (message: string) => void;
  readonly onWrongDismissed?: () => void;
  /** The run's event log, for the Crypt Keeper's captions. Without it no caption is shown. */
  readonly events?: readonly Event[];
}
const NO_EVENTS: readonly Event[] = [];

function hasWrongAnswer(state: State): boolean {
  return state.concepts.some((concept) => [
    concept.firstQuestionResult, concept.alternateResult, concept.return1Result, concept.return2Result,
  ].includes('wrong'));
}

export function ChapterCards({ state, intro, paused, announce, onWrongDismissed, events }: Props): ReactNode {
  const keeper = useKeeperQueue(state, events ?? NO_EVENTS);
  const [shown, setShown] = useState('');
  const [withIntro] = useState(intro);
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() =>
    new Set(hasWrongAnswer(state) ? [copy.wrong] : []));
  const play = useOptionalSound()?.play;
  const button = useRef<HTMLButtonElement>(null);
  const priorFocus = useRef<HTMLElement | null>(null);
  const roomIndex = state.rooms.findIndex((room) => room.roomId === state.currentRoomId);
  const chapter = state.status === 'escaped' ? '' : state.atFinalDoor ? copy.final
    : roomIndex < 0 ? '' : copy.room(roomIndex);
  const wantsIntro = withIntro && roomIndex === 0 && !state.atFinalDoor && state.status !== 'escaped';
  const pending = hasWrongAnswer(state) && !dismissed.has(copy.wrong) ? copy.wrong
    : wantsIntro && !dismissed.has(copy.sample) ? copy.sample : dismissed.has(chapter) ? '' : chapter;

  useEffect(() => {
    if (dismissed.has(copy.wrong)) onWrongDismissed?.();
  }, [dismissed, onWrongDismissed]);

  function dismiss(message: string): void {
    setDismissed((seen) => new Set([...seen, message]));
  }

  useEffect(() => {
    if (paused || pending === '') return;
    if (shown !== pending) {
      setShown(pending);
      // The bell marks a turn in the story (the first ghost, the final door), not every room arriving.
      if (pending === copy.wrong || pending === copy.final) play?.('chapter');
      announce(pending);
    }
    const timer = setTimeout(() => {
      if (document.activeElement !== button.current) dismiss(pending);
    }, 2500);
    return () => clearTimeout(timer);
  }, [announce, paused, pending, play, shown]);

  // The caption waits while a chapter card is up, so the two are never on screen together.
  const strip = events === undefined ? null : (
    <CryptKeeperStrip text={keeper.current} paused={paused || pending !== ''} announce={announce} onDone={keeper.next} />
  );
  if (paused || shown === '' || shown !== pending) return strip;
  return (<>
    {strip}
    <aside className="chapter-card costume-paper" data-testid="chapter-card" data-kind={shown === copy.wrong ? 'wrong' : undefined}>
      <div>
        <p>{shown}</p>
        {shown === copy.room(0) && <p className="chapter-card__tags">{FIRST_CHAPTER_TAG_LINE}</p>}
        {shown === copy.final && <p className="chapter-card__scratches">{copy.scratches}</p>}
      </div>
      <button ref={button} className="costume-plaque" type="button" aria-label={copy.dismiss}
        onFocus={(event) => {
          priorFocus.current = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
        }}
        onBlur={() => dismiss(shown)}
        onClick={() => {
          if (priorFocus.current?.isConnected) priorFocus.current.focus();
          dismiss(shown);
        }}>
        <span aria-hidden="true">&times;</span>
      </button>
    </aside>
  </>);
}
