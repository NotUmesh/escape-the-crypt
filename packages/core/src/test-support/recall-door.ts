import { apply } from '../runtime/apply';
import { initial } from '../runtime/initial';
import type { CryptManifest } from '../runtime/manifest-types';
import type { State } from '../runtime/state-types';
import type { Event } from '../types';
import { submissionFor } from './question-answers';
import { SETTINGS } from './run-settings';
import { questionMap, shownQuestionId } from './sequence-support';

export type StationMove = 'right' | 'wrong' | 'skip' | 'challenge';

export interface DoorRun {
  readonly state: State;
  readonly events: readonly Event[];
}

/**
 * Plays every room through the reducer to the final door: room stations get `moves[i]` in Station_Order
 * (default right); due returns in a room are answered right. Then `FinalDoorEntered`. Each event is
 * kept, so a test can replay the log. A rejection throws.
 */
export function playToDoor(manifest: CryptManifest, moves: readonly StationMove[] = []): DoorRun {
  let state = initial(manifest, SETTINGS);
  const events: Event[] = [];
  const push = (event: Event): void => {
    const r = apply(state, event);
    if (!r.ok) throw new Error(`playToDoor: ${event.kind} rejected: ${r.error.kind}`);
    state = r.state;
    events.push(event);
  };
  const questions = questionMap(manifest);
  const answer = (slotId: string, correct: boolean): void => {
    const question = questions.get(shownQuestionId(state, slotId));
    if (question === undefined) throw new Error('playToDoor: question');
    push({ kind: 'AnswerSubmitted', slotId, submission: submissionFor(question, correct) });
  };
  push({ kind: 'RunStarted', manifestId: manifest.manifestId });
  push({ kind: 'CryptFinalised', finalRoomCount: manifest.rooms.length });
  let station = 0;
  for (const room of manifest.rooms) {
    push({ kind: 'RoomPublished', roomId: room.roomId });
    push({ kind: 'RoomEntered', roomId: room.roomId });
    for (let guard = 0; guard < 40; guard += 1) {
      const current = state.rooms.find((r) => r.roomId === room.roomId);
      const lock = current?.lockSlots.find((s) => s.status === 'open');
      const ret = current?.dueReturnSlots.find((s) => s.status === 'open');
      const target = lock ?? ret;
      if (target === undefined) break;
      // A challenged lock shows its alternate and stays open: it is then answered right.
      const fresh = lock !== undefined && lock.currentQuestionId === manifest.rooms
        .flatMap((r) => r.lockSlots).find((s) => s.slotId === lock.slotId)?.primaryQuestion.questionId;
      const move: StationMove = lock !== undefined && fresh ? (moves[station] ?? 'right') : 'right';
      if (lock !== undefined && fresh) station += 1;
      if (move === 'skip') push({ kind: 'Skipped', slotId: target.slotId });
      else if (move === 'challenge') push({ kind: 'Challenged', slotId: target.slotId });
      else answer(target.slotId, move === 'right');
    }
  }
  push({ kind: 'FinalDoorEntered' });
  return { state, events };
}
