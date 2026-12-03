import { describe, expect, it } from 'vitest';
import { buildManifest } from '../test-support/manifest-fixture';
import { SETTINGS } from '../test-support/run-settings';
import { initial } from './initial';
import { createRecall, letterOf, recallTray, spells } from './recall-sigils';
import { trayOrder } from './recall-tray';
import type { SlotStatus, State } from './state-types';

/** A state whose room stations (in Station_Order) have these statuses. */
function stateWith(word: string | undefined, statuses: readonly SlotStatus[], rooms = 2, perRoom = 3): State {
  const base = initial(buildManifest({ rooms, conceptsPerRoom: perRoom, ...(word === undefined ? {} : { recallWord: word }) }), SETTINGS);
  let i = 0;
  return {
    ...base,
    rooms: base.rooms.map((room) => ({
      ...room,
      lockSlots: room.lockSlots.map((slot) => ({ ...slot, status: statuses[i++] ?? 'open' })),
    })),
  };
}

describe('createRecall', () => {
  it('HEART with two solved stations and one skipped: two bright, one cracked, two preplaced', () => {
    const recall = createRecall(stateWith('HEART', ['solved', 'solved', 'settled']));
    expect(recall?.sigils.map((s) => [s.letter, s.origin, s.brightness, s.slotId])).toEqual([
      ['H', 'station', 'bright', 'room-1-slot-1'],
      ['E', 'station', 'bright', 'room-1-slot-2'],
      ['A', 'station', 'cracked', 'room-1-slot-3'],
      ['R', 'preplaced', 'cracked', null],
      ['T', 'preplaced', 'cracked', null],
    ]);
    expect(recall?.slots).toEqual([null, null, null, 'sigil-3', 'sigil-4']);
    expect(recall?.status).toBe('pending');
    expect(recall?.helpCount).toBe(0);
  });

  it('a challenged station gives a cracked sigil', () => {
    expect(createRecall(stateWith('HEART', ['challenged']))?.sigils[0]?.brightness).toBe('cracked');
  });

  it('keeps duplicate letters as separate sigils (PRESS, HTTPS)', () => {
    expect(createRecall(stateWith('PRESS', ['solved', 'solved', 'solved', 'solved', 'solved']))?.sigils.map((s) => s.letter).join('')).toBe('PRESS');
    expect(createRecall(stateWith('HTTPS', ['settled', 'solved']))?.sigils.map((s) => s.letter).join('')).toBe('HTTPS');
  });

  it('drops only word.length sigils when there are more stations than letters', () => {
    const recall = createRecall(stateWith('HEART', Array<SlotStatus>(6).fill('solved'), 2, 3));
    expect(recall?.sigils).toHaveLength(5);
    expect(recall?.sigils.every((s) => s.origin === 'station')).toBe(true);
    expect(recall?.slots.every((s) => s === null)).toBe(true);
  });

  it('gives null with no word, or with no settled station', () => {
    expect(createRecall(stateWith(undefined, ['solved']))).toBeNull();
    expect(createRecall(stateWith('HEART', []))).toBeNull();
  });

  it('only counts rooms inside the final room count', () => {
    const shortened = { ...stateWith('HEART', ['solved', 'solved', 'solved', 'solved'], 2, 2), finalRoomCount: 1 };
    expect(createRecall(shortened)?.sigils.filter((s) => s.origin === 'station')).toHaveLength(2);
  });

  it('reads the tray and the letters, and spells only a full, right slot row', () => {
    const recall = createRecall(stateWith('PRESS', ['solved', 'solved', 'solved']));
    if (recall === null) throw new Error('recall');
    expect(recallTray(recall).map((s) => s.sigilId)).toEqual(['sigil-0', 'sigil-1', 'sigil-2']);
    expect(letterOf(recall, 'sigil-4')).toBe('S');
    expect(letterOf(recall, null)).toBeNull();
    expect(spells(recall)).toBe(false);
    expect(spells(recall, ['sigil-0', 'sigil-1', 'sigil-2', 'sigil-4', 'sigil-3'])).toBe(true);
    expect(spells(recall, ['sigil-1', 'sigil-0', 'sigil-2', 'sigil-3', 'sigil-4'])).toBe(false);
  });
});

describe('trayOrder', () => {
  const ids = ['sigil-0', 'sigil-1', 'sigil-2', 'sigil-3', 'sigil-4'];
  it('is the same for the same run ID, and differs for another', () => {
    expect(trayOrder(ids, 'run-a')).toEqual(trayOrder(ids, 'run-a'));
    expect(trayOrder(ids, 'run-a')).not.toEqual(trayOrder(ids, 'run-b'));
  });
  it('is a permutation and never the ascending order', () => {
    for (const runId of ['r1', 'r2', 'r3', 'x', '', 'run-123']) {
      const order = trayOrder(ids, runId);
      expect([...order].sort()).toEqual(ids);
      expect(order).not.toEqual(ids);
      expect(trayOrder(ids.slice(0, 2), runId)).toEqual(['sigil-1', 'sigil-0']);
    }
    expect(trayOrder(['sigil-0'], 'r')).toEqual(['sigil-0']);
    expect(trayOrder([], 'r')).toEqual([]);
  });
});
