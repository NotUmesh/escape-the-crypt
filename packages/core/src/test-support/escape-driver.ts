import { apply } from '../runtime/apply';
import { initial } from '../runtime/initial';
import type { CryptManifest } from '../runtime/manifest-types';
import type { State } from '../runtime/state-types';
import type { Event } from '../types';
import { submissionFor } from './question-answers';
import { SETTINGS } from './run-settings';
import { openTargets, questionFor } from './runtime-model-support';
import type { TerminationPolicy } from './termination-driver';

export interface EscapeResult {
  readonly state: State;
  /** Prompts acted on across rooms and the final door (answer, skip or challenge each count once). */
  readonly prompts: number;
  /** The bound `(totalConcepts x 4) + reservedFinalDoorQuestionCount` for the rooms played. */
  readonly budget: number;
  readonly exhausted: boolean;
  /** Times the run was left and resumed. */
  readonly leaves: number;
  /** True when the crypt was shortened below the manifest's room count. */
  readonly shortened: boolean;
}

function step(state: State, event: Event): State {
  const result = apply(state, event);
  if (!result.ok) throw new Error(`${event.kind} rejected: ${result.error.kind}`);
  return result.state;
}

function nextRandom(seed: number): number {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0;
}

function chooseEvent(policy: TerminationPolicy, state: State, slotId: string, questionId: string, bits: number): Event {
  const choice = policy === 'seeded random' ? bits % 4 : { 'all wrong': 0, 'all skip': 1, 'all challenge': 2 }[policy];
  if (choice === 1) return { kind: 'Skipped', slotId };
  if (choice === 2) return { kind: 'Challenged', slotId };
  const correct = policy === 'seeded random' && choice === 3;
  return { kind: 'AnswerSubmitted', slotId, submission: submissionFor(questionFor(state.manifest, questionId), correct) };
}

function openDoorTarget(state: State): { slotId: string; questionId: string } | undefined {
  const slot = state.finalDoor.slots.find((s) => s.status === 'open');
  return slot === undefined ? undefined : { slotId: slot.slotId, questionId: slot.currentQuestionId };
}

/**
 * Plays a whole run to the escape under one policy. Rooms are published one at a time, only
 * when the learner is waiting for them. The seed decides whether the crypt is shortened after
 * room 1 and when the run is left and resumed (a left run refuses learner events).
 */
export function playToEscape(manifest: CryptManifest, policy: TerminationPolicy, seed: number): EscapeResult {
  let state = initial(manifest, SETTINGS);
  state = step(state, { kind: 'RunStarted', manifestId: state.manifestId });
  const total = manifest.rooms.length;
  let rng = seed >>> 0;
  const bits = (): number => {
    rng = nextRandom(rng);
    return rng >>> 16;
  };
  const shorten = bits() % 2 === 0 ? 1 + (bits() % total) : total;
  const firstId = manifest.rooms[0]?.roomId ?? '';
  state = step(state, { kind: 'RoomPublished', roomId: firstId });
  state = step(state, { kind: 'CryptFinalised', finalRoomCount: total });
  if (shorten < total) state = step(state, { kind: 'CryptShortened', finalRoomCount: shorten });
  state = step(state, { kind: 'RoomEntered', roomId: firstId });

  const played = manifest.rooms.slice(0, shorten);
  const concepts = played.reduce((n, room) => n + room.lockSlots.length, 0);
  const budget = concepts * 4 + manifest.finalDoor.slots.length;
  let prompts = 0;
  let leaves = 0;

  while (state.status !== 'escaped') {
    const target = state.atFinalDoor ? openDoorTarget(state) : openTargets(state)[0];
    if (target !== undefined) {
      if (prompts >= budget) return { state, prompts, budget, exhausted: true, leaves, shortened: shorten < total };
      if (bits() % 7 === 0) {
        state = step(state, { kind: 'RunLeft' });
        const refused = apply(state, { kind: 'Skipped', slotId: target.slotId });
        if (refused.ok || refused.error.kind !== 'run-left') throw new Error('a left run accepted a learner event');
        state = step(state, { kind: 'RunResumed' });
        leaves += 1;
      }
      state = step(state, chooseEvent(policy, state, target.slotId, target.questionId, bits()));
      prompts += 1;
      continue;
    }
    if (state.atFinalDoor) break; // every door slot closed would already be Escaped
    if (state.finalDoor.available) {
      state = step(state, { kind: 'FinalDoorEntered' });
      continue;
    }
    const index = state.rooms.findIndex((r) => r.roomId === state.currentRoomId);
    const next = manifest.rooms[index + 1];
    if (next === undefined || index + 1 >= shorten) break;
    if (state.rooms[index + 1]?.published !== true) state = step(state, { kind: 'RoomPublished', roomId: next.roomId });
    state = step(state, { kind: 'RoomEntered', roomId: next.roomId });
  }
  return { state, prompts, budget, exhausted: state.status !== 'escaped', leaves, shortened: shorten < total };
}

/** At the door, the recall is never solved: skipped, or left alone (final-recall-sigils Property 1). */
export type DoorRecallPolicy = 'neverSolveRecall';

export interface DoorEscape {
  readonly state: State;
  /** Door prompts acted on (answer, skip or challenge each count once). */
  readonly prompts: number;
  /** Rejections of door events, by kind (none may be a recall kind). */
  readonly doorRejections: readonly string[];
}

/**
 * From any state at the final door, plays to the escape with no placement, return or help: resumes a
 * left run, then (by the seed) skips the recall or leaves it, then answers, skips or challenges each
 * open door slot. Stops after `budget` prompts. Pure.
 */
export function escapeFromDoor(from: State, policy: DoorRecallPolicy, seed: number, budget: number): DoorEscape {
  let state = from;
  let rng = seed >>> 0;
  const bits = (): number => {
    rng = nextRandom(rng);
    return rng >>> 16;
  };
  const doorRejections: string[] = [];
  let prompts = 0;
  if (state.status === 'left') state = step(state, { kind: 'RunResumed' });
  if (policy === 'neverSolveRecall' && state.status !== 'escaped' && state.recall?.status === 'pending' && bits() % 2 === 0) {
    state = step(state, { kind: 'RecallSkipped' });
  }
  while (state.status !== 'escaped' && prompts < budget) {
    const open = openDoorTarget(state);
    if (open === undefined) break;
    const choice = bits() % 3;
    const event: Event = choice === 0 ? { kind: 'Skipped', slotId: open.slotId }
      : choice === 1 ? { kind: 'Challenged', slotId: open.slotId }
      : { kind: 'AnswerSubmitted', slotId: open.slotId, submission: submissionFor(questionFor(state.manifest, open.questionId), bits() % 2 === 0) };
    const result = apply(state, event);
    if (!result.ok) {
      doorRejections.push(result.error.kind);
      break;
    }
    state = result.state;
    prompts += 1;
  }
  return { state, prompts, doorRejections };
}

/**
 * From any state, finishes the run by skipping: resumes a left run, starts or finalises one that needs
 * it, skips every open room slot, walks to the door and then leaves the recall alone or skips it.
 * Returns the last state; an escaped status means escape was still reachable (final-recall-sigils 4.5).
 */
export function escapeFromAnyState(from: State, seed: number): State {
  let state = from;
  const manifest = state.manifest;
  const doorBudget = manifest.rooms.reduce((n, r) => n + r.lockSlots.length, 0) * 4 + manifest.finalDoor.slots.length;
  for (let guard = 0; guard < 400 && state.status !== 'escaped'; guard += 1) {
    if (state.status === 'left') state = step(state, { kind: 'RunResumed' });
    else if (state.status === 'not started') state = step(state, { kind: 'RunStarted', manifestId: manifest.manifestId });
    else if (state.atFinalDoor) return escapeFromDoor(state, 'neverSolveRecall', seed, doorBudget).state;
    else if (state.finalRoomCount === null) state = step(state, { kind: 'CryptFinalised', finalRoomCount: manifest.rooms.length });
    else {
      const target = state.currentRoomId === null ? undefined : openTargets(state)[0];
      if (target !== undefined) state = step(state, { kind: 'Skipped', slotId: target.slotId });
      else if (state.finalDoor.available) state = step(state, { kind: 'FinalDoorEntered' });
      else {
        const index = state.rooms.findIndex((r) => r.roomId === state.currentRoomId);
        const next = manifest.rooms[index + 1];
        if (next === undefined || index + 1 >= state.finalRoomCount) return state;
        if (state.rooms[index + 1]?.published !== true) state = step(state, { kind: 'RoomPublished', roomId: next.roomId });
        state = step(state, { kind: 'RoomEntered', roomId: next.roomId });
      }
    }
  }
  return state;
}
