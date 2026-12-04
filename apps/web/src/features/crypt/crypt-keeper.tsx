import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CRYPT_KEEPER_COPY, roomEntryMoment } from '@escape-the-crypt/core';
import type { CryptKeeperMoment, Event, State } from '@escape-the-crypt/core';
import { usePrefersReducedMotion } from '../use-prefers-reduced-motion';
import './crypt-keeper.css';

/** How long a caption stays, typing included. */
export const CAPTION_MS = 4000;
/** One character every this many ms while it types. */
export const CAPTION_TYPE_MS = 28;

function wrongCount(state: State): number {
  return state.concepts.reduce((sum, concept) => sum + [
    concept.firstQuestionResult, concept.alternateResult, concept.return1Result, concept.return2Result,
  ].filter((result) => result === 'wrong').length, 0);
}

function spiritCount(state: State): number {
  return state.rooms.reduce((sum, room) => sum + room.spiritCandles.length, 0) + state.finalDoor.spiritCandles.length;
}

function roomMoment(state: State, roomId: string | null): CryptKeeperMoment | null {
  const index = state.rooms.findIndex((room) => room.roomId === roomId);
  return index < 0 ? null : roomEntryMoment(index, state.finalRoomCount ?? state.rooms.length);
}

/**
 * The Crypt Keeper's lines for what just happened, in order. Pure: it compares the run before and
 * after one accepted dispatch. The escape and the Autopsy lines are left to their own steps.
 */
export function keeperMoments(before: { readonly state: State; readonly events: readonly Event[] },
  after: { readonly state: State; readonly events: readonly Event[] }): CryptKeeperMoment[] {
  const added = after.events.slice(before.events.length);
  const moments: CryptKeeperMoment[] = [];
  for (const event of added) {
    if (event.kind === 'RoomEntered') {
      const moment = roomMoment(after.state, event.roomId);
      if (moment !== null) moments.push(moment);
    }
    // The door: "The final recall…" as its card opens, then the seals' line once they are awake.
    if (event.kind === 'FinalDoorEntered') moments.push(after.state.recall?.status === 'pending' ? 'finalDoor' : 'seals');
    if (event.kind === 'RecallSkipped') moments.push('seals');
    if (event.kind === 'Skipped') moments.push('skip');
    if (event.kind === 'Challenged') moments.push('challenge');
  }
  const wrongBefore = wrongCount(before.state);
  if (wrongCount(after.state) > wrongBefore) moments.push(wrongBefore === 0 ? 'firstWrong' : 'laterWrong');
  if (spiritCount(after.state) > spiritCount(before.state)) moments.push('ghostBanished');
  if (before.state.recall?.status === 'pending' && after.state.recall?.status === 'solved') moments.push('seals');
  return moments;
}

/**
 * Queues the Crypt Keeper's lines as the run goes on. A newly mounted run starts with the line for
 * the room it is in. A restore or a replay (the log is replaced, not appended to) starts over.
 */
export function useKeeperQueue(state: State, events: readonly Event[]): { readonly current: string | null; readonly next: () => void } {
  const previous = useRef<{ state: State; events: readonly Event[] } | null>(null);
  const [queue, setQueue] = useState<readonly CryptKeeperMoment[]>([]);
  useEffect(() => {
    const before = previous.current;
    previous.current = { state, events };
    // After the escape the escape view and the Autopsy say their own lines: nothing queued is shown.
    if (state.status === 'escaped') {
      setQueue([]);
      return;
    }
    if (before === null) {
      const moment = state.atFinalDoor ? null : roomMoment(state, state.currentRoomId);
      if (moment !== null) setQueue([moment]);
      return;
    }
    const last = before.events.length - 1;
    const appended = events.length > before.events.length && (last < 0 || events[last] === before.events[last]);
    if (!appended) return;
    const moments = keeperMoments(before, { state, events });
    if (moments.length > 0) setQueue((queued) => [...queued, ...moments]);
  }, [state, events]);
  const head = queue[0];
  return { current: head === undefined ? null : CRYPT_KEEPER_COPY[head], next: () => setQueue((queued) => queued.slice(1)) };
}

/**
 * The caption strip: a short typed line in stone at the bottom centre, for about 4 s. Under reduced
 * motion the line shows in full at once. It is read once through the polite live region when it
 * starts. While `paused` (a chapter card, a descent or an open question) it waits, so it never
 * covers the question panel.
 */
export function CryptKeeperStrip({ text, paused, announce, onDone, className = '' }: {
  readonly text: string | null;
  /** An extra class, for a strip that must sit above a full-window layer. */
  readonly className?: string;
  readonly paused: boolean;
  readonly announce: (message: string) => void;
  readonly onDone: () => void;
}): ReactNode {
  const reduced = usePrefersReducedMotion();
  const [typed, setTyped] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  const showing = text !== null && !paused;
  useEffect(() => {
    if (!showing) return undefined;
    setTyped(reduced ? text.length : 0);
    announce(text);
    const typing = reduced ? undefined : setInterval(() => setTyped((count) => Math.min(text.length, count + 1)), CAPTION_TYPE_MS);
    const hide = setTimeout(() => done.current(), CAPTION_MS);
    return () => {
      clearInterval(typing);
      clearTimeout(hide);
    };
  }, [showing, text, reduced, announce]);
  if (!showing) return null;
  return (
    <div className={`crypt-keeper costume-stone ${className}`.trim()} data-testid="crypt-keeper" aria-hidden="true">
      <p className="crypt-keeper__line">
        <span>{text.slice(0, typed)}</span>
        {/* The rest holds the strip at its full width while the line types. */}
        <span className="crypt-keeper__rest">{text.slice(typed)}</span>
      </p>
    </div>
  );
}
