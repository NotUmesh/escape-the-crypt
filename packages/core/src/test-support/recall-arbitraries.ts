import fc from 'fast-check';
import { initial } from '../runtime/initial';
import type { SlotStatus, State } from '../runtime/state-types';
import type { Event } from '../types';
import { buildManifest } from './manifest-fixture';
import { SETTINGS } from './run-settings';

/** 4 to 8 letters from A to Z, repeats allowed (final-recall-sigils). */
export const recallWordArb: fc.Arbitrary<string> = fc
  .array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'), { minLength: 4, maxLength: 8 })
  .map((letters) => letters.join(''));

/** Statuses of the room stations in Station_Order at the door: 0 to 20 settled stations. */
export const settlePatternArb: fc.Arbitrary<readonly Exclude<SlotStatus, 'open'>[]> = fc.array(
  fc.constantFrom<Exclude<SlotStatus, 'open'>>('solved', 'settled', 'challenged'),
  { maxLength: 20 },
);

/** Placements, returns, helps and a skip, aimed at the sigils and slots of a word of up to 8 letters. */
export const recallEventArb: fc.Arbitrary<Event> = fc.oneof(
  { weight: 5, arbitrary: fc.tuple(fc.nat(8), fc.nat(8)).map(([s, i]): Event => ({ kind: 'RecallSigilPlaced', sigilId: `sigil-${s}`, slotIndex: i })) },
  { weight: 2, arbitrary: fc.nat(8).map((slotIndex): Event => ({ kind: 'RecallSigilReturned', slotIndex })) },
  { weight: 1, arbitrary: fc.constant<Event>({ kind: 'RecallHelpUsed' }) },
  { weight: 1, arbitrary: fc.constant<Event>({ kind: 'RecallSkipped' }) },
);

/**
 * A state as the door sees it: a manifest with `word`, with enough stations for the pattern (5 rooms
 * of up to 4 stations hold 20), each station given its pattern status in Station_Order; the rest stay
 * open. The rooms are not played through the reducer: `createRecall` reads only statuses.
 */
export function stateForPattern(word: string, pattern: readonly SlotStatus[]): State {
  const rooms = Math.max(1, Math.ceil(pattern.length / 4));
  const base = initial(buildManifest({ rooms, conceptsPerRoom: 4, recallWord: word }), SETTINGS);
  let i = 0;
  return {
    ...base,
    rooms: base.rooms.map((room) => ({
      ...room,
      lockSlots: room.lockSlots.map((slot) => ({ ...slot, status: pattern[i++] ?? 'open' })),
    })),
  };
}
