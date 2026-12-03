import { describe, expect, it } from 'vitest';
import { STATION_COPY, STATION_TAG_COPY } from '@escape-the-crypt/core';
import type { Box } from './hotspot-geometry';
import { TAG_MARGIN_PX, captionZone, placeStationTags, tagFontSize } from './station-tags';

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
  it('never lets two tags overlap, even when two sealed stations share a spot', () => {
    const door = { x: 560, y: 200, width: 200, height: 260 };
    const tags = placeStationTags([
      { type: 'bone-ordering', live: false, hotspot: { x: 560, y: 340, width: 90, height: 60 }, anchor: { x: 605, y: 398 } },
      { type: 'bound-threads', live: false, hotspot: { x: 670, y: 340, width: 90, height: 60 }, anchor: { x: 716, y: 398 } },
      { type: 'cursed-object', live: false, hotspot: { x: 600, y: 340, width: 90, height: 60 }, anchor: { x: 650, y: 398 } },
    ], [{ type: 'door', box: door }], STAGE);
    for (const [i, a] of tags.entries()) for (const b of tags.slice(i + 1)) expect(overlaps(a.box, b.box), `${a.type}/${b.type}`).toBe(false);
  });

  it('keeps every tag 24 px inside the room and out of the caption strip', () => {
    const tags = placeStationTags([
      { type: 'seance-board', live: true, hotspot: { x: 520, y: 600, width: 240, height: 110 }, anchor: { x: 640, y: 710 } },
      { type: 'rune-cipher', live: true, hotspot: { x: 0, y: 0, width: 60, height: 60 }, anchor: { x: 2, y: 2 } },
    ], [], STAGE);
    const caption = captionZone(STAGE);
    for (const tag of tags) {
      expect(tag.box.x).toBeGreaterThanOrEqual(TAG_MARGIN_PX);
      expect(tag.box.y).toBeGreaterThanOrEqual(TAG_MARGIN_PX);
      expect(tag.box.x + tag.box.width).toBeLessThanOrEqual(STAGE.width - TAG_MARGIN_PX);
      expect(tag.box.y + tag.box.height).toBeLessThanOrEqual(STAGE.height - TAG_MARGIN_PX);
      expect(overlaps(tag.box, caption), tag.type).toBe(false);
    }
  });

  it('scales the tag type with the room, from 1x at 1280 px up to 1.6x', () => {
    expect(tagFontSize(1024)).toBe(15.2);
    expect(tagFontSize(1280)).toBe(15.2);
    expect(tagFontSize(1920)).toBeCloseTo(22.8, 1);
    expect(tagFontSize(3840)).toBeCloseTo(24.3, 1);
    const [big] = placeStationTags([{ type: 'rune-cipher', live: true, hotspot: { x: 100, y: 100, width: 100, height: 100 } }], [], { width: 1920, height: 1080 });
    const [small] = placeStationTags([{ type: 'rune-cipher', live: true, hotspot: { x: 100, y: 100, width: 100, height: 100 } }], [], STAGE);
    expect(big?.fontSize).toBeGreaterThan(small?.fontSize ?? 0);
    expect(big?.box.width).toBeGreaterThan(small?.box.width ?? 0);
  });
});