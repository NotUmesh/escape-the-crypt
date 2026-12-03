import { apply } from '../runtime/apply';
import { initial } from '../runtime/initial';
import type { CryptManifest } from '../runtime/manifest-types';
import type { State } from '../runtime/state-types';
import type { Event } from '../types';
import { buildManifest } from './manifest-fixture';
import { submissionFor } from './question-answers';
import { SETTINGS } from './run-settings';
import { questionMap, shownQuestionId } from './sequence-support';

/**
 * Five fixed event logs on the fixture manifests, recorded before the final recall existed
 * (final-recall-sigils task 1.1). `recall-baseline-states.json` holds the states the reducer gave
 * for them then; Property 4 and the baseline test compare against it. Do not change these logs.
 */
export interface BaselineLog {
  readonly name: string;
  readonly manifest: CryptManifest;
  readonly events: readonly Event[];
}

class Recorder {
  state: State;
  readonly events: Event[] = [];
  constructor(readonly manifest: CryptManifest) {
    this.state = initial(manifest, SETTINGS);
  }
  push(event: Event): this {
    const r = apply(this.state, event);
    if (!r.ok) throw new Error(`baseline log rejected ${event.kind}: ${r.error.kind}`);
    this.state = r.state;
    this.events.push(event);
    return this;
  }
  start(): this {
    const first = this.manifest.rooms[0]?.roomId ?? '';
    return this.push({ kind: 'RunStarted', manifestId: this.manifest.manifestId })
      .push({ kind: 'RoomPublished', roomId: first })
      .push({ kind: 'CryptFinalised', finalRoomCount: this.manifest.rooms.length })
      .push({ kind: 'RoomEntered', roomId: first });
  }
  enter(roomIndex: number): this {
    const roomId = this.manifest.rooms[roomIndex]?.roomId ?? '';
    return this.push({ kind: 'RoomPublished', roomId }).push({ kind: 'RoomEntered', roomId });
  }
  answer(slotId: string, correct: boolean): this {
    const question = questionMap(this.manifest).get(shownQuestionId(this.state, slotId));
    if (question === undefined) throw new Error('baseline question');
    return this.push({ kind: 'AnswerSubmitted', slotId, submission: submissionFor(question, correct) });
  }
  /** Answers every open slot of the current room (locks and due returns), right or wrong. */
  clearRoom(correct: (index: number) => boolean): this {
    for (let i = 0; i < 20; i += 1) {
      const room = this.state.rooms.find((r) => r.roomId === this.state.currentRoomId);
      const open = [...(room?.lockSlots ?? []), ...(room?.dueReturnSlots ?? [])].find((s) => s.status === 'open');
      if (open === undefined) return this;
      this.answer(open.slotId, correct(i));
    }
    return this;
  }
  door(correct: boolean): this {
    this.push({ kind: 'FinalDoorEntered' });
    for (let i = 0; i < 20; i += 1) {
      const open = this.state.finalDoor.slots.find((s) => s.status === 'open');
      if (open === undefined) return this;
      this.answer(open.slotId, correct);
    }
    return this;
  }
}

function log(name: string, manifest: CryptManifest, play: (r: Recorder) => Recorder): BaselineLog {
  const recorder = play(new Recorder(manifest).start());
  return { name, manifest, events: recorder.events };
}

export function baselineLogs(): readonly BaselineLog[] {
  const two = buildManifest({ manifestId: 'baseline-two', rooms: 2, conceptsPerRoom: 3 });
  const one = buildManifest({ manifestId: 'baseline-one', rooms: 1, conceptsPerRoom: 3, hintEffects: true });
  const three = buildManifest({ manifestId: 'baseline-three', rooms: 3, conceptsPerRoom: 2, seed: 7 });
  return [
    // Escaped: every room and the door answered right.
    log('escaped all correct', two, (r) => r.clearRoom(() => true).enter(1).clearRoom(() => true).door(true)),
    // In a room: a hint, a wrong answer, a skip, then left.
    log('left mid-room', one, (r) => r
      .push({ kind: 'HintUsed', slotId: 'room-1-slot-1' })
      .answer('room-1-slot-1', false)
      .push({ kind: 'EvidenceContinued', slotId: 'room-1-slot-1' })
      .push({ kind: 'Skipped', slotId: 'room-1-slot-2' })
      .push({ kind: 'RunLeft' })),
    // At the door with its slots still open, after a challenge and some wrong answers.
    log('at the door, open', two, (r) => r
      .push({ kind: 'Challenged', slotId: 'room-1-slot-1' })
      .clearRoom((i) => i % 2 === 0)
      .enter(1)
      .clearRoom((i) => i !== 1)
      .push({ kind: 'FinalDoorEntered' })),
    // Ghosts across three rooms; room 3 in progress.
    log('ghosts in room 3', three, (r) => r
      .clearRoom(() => false)
      .enter(1)
      .clearRoom((i) => i % 2 === 1)
      .enter(2)
      .answer('room-3-slot-1', false)),
    // Escaped through wrong answers at the door, after a left and resumed run.
    log('escaped all wrong', one, (r) => r
      .clearRoom(() => false)
      .push({ kind: 'RunLeft' })
      .push({ kind: 'RunResumed' })
      .door(false)),
  ];
}

/** Replays a log from `initial`; a rejection throws. */
export function replayBaseline({ manifest, events }: BaselineLog): State {
  let state = initial(manifest, SETTINGS);
  for (const event of events) {
    const r = apply(state, event);
    if (!r.ok) throw new Error(`baseline replay rejected ${event.kind}: ${r.error.kind}`);
    state = r.state;
  }
  return state;
}

/** A state as plain JSON, without the manifest and without the `recall` field this spec adds. */
export function withoutRecall(state: object): Record<string, unknown> {
  const plain = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(plain).filter(([key]) => key !== 'recall' && key !== 'manifest'));
}
