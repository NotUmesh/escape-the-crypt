import type { Event, State } from '@escape-the-crypt/core';
import type { SoundCue } from '../sound';
import { evidenceResult } from './evidence-text';

export function runEventCue(event: Event, state: State | null): SoundCue | undefined {
  switch (event.kind) {
    case 'LockOpened': return 'lock-open';
    case 'HintUsed': return 'hint';
    case 'Skipped': return 'skip';
    case 'Challenged': return 'challenge';
    case 'AnswerSubmitted': {
      const currentRoom = state?.rooms.find((room) => room.roomId === state.currentRoomId);
      const slots = state?.atFinalDoor ? state.finalDoor.slots :
        [...(currentRoom?.lockSlots ?? []), ...(currentRoom?.dueReturnSlots ?? [])];
      const slot = slots.find((candidate) => candidate.slotId === event.slotId && candidate.evidencePanelOpen);
      if (slot === undefined) return undefined;
      const result = evidenceResult(slot);
      return result === 'correct' ? 'candle-catch' : result === 'wrong' ? 'wrong' : undefined;
    }
    default: return undefined;
  }
}
