import { describe, expect, it } from 'vitest';
import { STATION_COPY, STATION_TAG_COPY } from '@escape-the-crypt/core';
import type { Box } from './hotspot-geometry';
import { placeStationTags } from './station-tags';

const STAGE = { width: 1280, height: 720 };
const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('station tags', () => {
  it('names a live station and says a sealed one is sealed', () => {
    const [live, sealed] = placeStationTags([
      { type: 'rune-cipher', live: true, hotspot: { x: 100, y: 100, width: 100, height: 100 } },
      { type: 'combination-dial', live: false, hotspot: { x: 600, y: 100, width: 100, height: 100 } },
    ], [], STAGE);
    expect(live?.text).toBe(STATION_COPY['rune-cipher'].name);
    expect(sealed?.text).toBe(STATION_TAG_COPY.sealed);
  });

  it('sits at the scene anchor, or else at the bottom centre of the hotspot', () => {
    const [anchored, plain] = placeStationTags([
      { type: 'rune-cipher', live: true, hotspot: { x: 100, y: 100, width: 100, height: 100 }, anchor: { x: 150, y: 260 } },
      { type: 'seance-board', live: true, hotspot: { x: 600, y: 100, width: 100, height: 100 } },
    ], [], STAGE);
    expect([anchored?.x, anchored?.y]).toEqual([150, 260]);
    expect([plain?.x, plain?.y]).toEqual([650, 200]);
  });

  it('moves off another station\'s button and off the door, and stays on stage', () => {
    const rune = { x: 142, y: 281, width: 174, height: 245 };
    const seance = { x: 203, y: 423, width: 359, height: 268 };
    const door = { x: 540, y: 100, width: 160, height: 280 };
    const tags = placeStationTags([
      { type: 'rune-cipher', live: true, hotspot: rune, anchor: { x: 178, y: 537 } },
      { type: 'seance-board', live: true, hotspot: seance, anchor: { x: 383, y: 701 } },
      { type: 'bone-ordering', live: false, hotspot: { x: 560, y: 300, width: 80, height: 60 } },
    ], [{ type: 'rune-cipher', box: rune }, { type: 'seance-board', box: seance }, { type: 'door', box: door }], STAGE);
    const runeTag = tags[0];
    if (runeTag === undefined) throw new Error('no tag');
    expect(overlaps(runeTag.box, seance)).toBe(false);
    expect(runeTag.box.y).toBeGreaterThan(rune.y + rune.height / 2);
    for (const tag of tags) {
      expect(overlaps(tag.box, door), tag.type).toBe(false);
      expect(tag.box.x).toBeGreaterThanOrEqual(0);
      expect(tag.box.y + tag.box.height).toBeLessThanOrEqual(STAGE.height);
    }
  });
});
