import type { RecallState, SigilState } from './recall-types';
import type { SlotStatus, State } from './state-types';

/** Statuses of a Settled_Station: every played station at the final door has one of them. */
const SETTLED: ReadonlySet<SlotStatus> = new Set<SlotStatus>(['solved', 'settled', 'challenged']);

export function sigilIdAt(position: number): string {
  return `sigil-${position}`;
}

/**
 * The final recall as the final door is entered (Requirement 5). Station i in Station_Order (rooms
 * in manifest order, inside the final room count, then lock slots in room order) drops the sigil
 * for `word[i]`: bright when solved, cracked otherwise. Letters no station covers are preplaced,
 * cracked and fixed in their own slot. Null when there is no word or no station dropped a letter.
 * Pure: no randomness; the tray order is a view concern (`trayOrder`).
 */
export function createRecall(state: State): RecallState | null {
  const word = state.manifest.recallWord;
  if (word === undefined) return null;
  const played = state.rooms.slice(0, state.finalRoomCount ?? state.rooms.length);
  const stations = played.flatMap((room) => room.lockSlots).filter((slot) => SETTLED.has(slot.status));
  const dropped = Math.min(stations.length, word.length);
  if (dropped === 0) return null;
  const sigils: SigilState[] = [...word].map((letter, position) => {
    const station = position < dropped ? stations[position] : undefined;
    return station === undefined
      ? { sigilId: sigilIdAt(position), position, letter, origin: 'preplaced', slotId: null, brightness: 'cracked' }
      : {
          sigilId: sigilIdAt(position),
          position,
          letter,
          origin: 'station',
          slotId: station.slotId,
          brightness: station.status === 'solved' ? 'bright' : 'cracked',
        };
  });
  const slots = sigils.map((sigil) => (sigil.origin === 'preplaced' ? sigil.sigilId : null));
  return { word, status: 'pending', helpCount: 0, sigils, slots };
}

export function findSigil(recall: RecallState, sigilId: string): SigilState | undefined {
  return recall.sigils.find((sigil) => sigil.sigilId === sigilId);
}

/** The letter of the sigil in a slot, or null for an empty slot or an unknown ID. */
export function letterOf(recall: RecallState, sigilId: string | null): string | null {
  return sigilId === null ? null : findSigil(recall, sigilId)?.letter ?? null;
}

/** True when every slot is filled and the letters read from slot 0 are the word. */
export function spells(recall: RecallState, slots: readonly (string | null)[] = recall.slots): boolean {
  return slots.length === recall.word.length && slots.every((id, index) => letterOf(recall, id) === recall.word[index]);
}

/** The sigils in no slot, by position. */
export function recallTray(recall: RecallState): readonly SigilState[] {
  const placed = new Set(recall.slots.filter((id): id is string => id !== null));
  return recall.sigils.filter((sigil) => !placed.has(sigil.sigilId));
}
