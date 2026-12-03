import { useCallback, useLayoutEffect, useRef } from 'react';
import type { Event, State } from '@escape-the-crypt/core';
import type { DescentVariant } from './crypt-descent';
import { useOptionalSound } from '../sound';
import { runEventCue } from './run-event-cue';
import { roomClipFor } from '../descent/clip-sources';

export function useEndgameClips(
  state: State | null,
  log: readonly Event[],
  hasEvidence: boolean,
  begin: (variant: DescentVariant, then?: DescentVariant) => void,
): () => void {
  const previous = useRef({ state, log });
  const pendingEscape = useRef(false);
  const play = useOptionalSound()?.play;
  const escape = useCallback(() => {
    play?.('escape-door');
    begin('escape');
  }, [begin, play]);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { state, log };
    if (log === before.log) return;
    // Live appends retain the previous event objects; restore and replay replace them.
    const lastIndex = before.log.length - 1;
    if (lastIndex < 0 || log.length <= before.log.length || log[lastIndex] !== before.log[lastIndex]) {
      pendingEscape.current = false;
      return;
    }

    for (const event of log.slice(before.log.length)) {
      const cue = runEventCue(event, state);
      if (cue !== undefined) play?.(cue);
      // Walking through the door into the next room: that room's clip, or a short fade without one.
      if (event.kind === 'RoomEntered' && before.state?.currentRoomId !== null && before.state?.currentRoomId !== event.roomId) {
        const position = (state?.rooms.findIndex((room) => room.roomId === event.roomId) ?? -1) + 1;
        if (position > 1) begin(roomClipFor(position) ?? 'room-fade');
      }
    }
    if (before.state?.atFinalDoor && state?.finalDoor.slots.some((slot) => slot.status !== 'open' &&
      before.state?.finalDoor.slots.some((prior) => prior.slotId === slot.slotId && prior.status === 'open'))) {
      play?.('seal-break');
    }
    if (state?.status === 'escaped' && before.state?.status !== 'escaped') {
      pendingEscape.current = hasEvidence;
      if (!hasEvidence) escape();
    }
  }, [state, log, hasEvidence, escape, play]);

  return useCallback(() => {
    if (!pendingEscape.current) return;
    pendingEscape.current = false;
    escape();
  }, [escape]);
}
