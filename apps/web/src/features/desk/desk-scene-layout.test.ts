import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DESK_ART_SIZE,
  DESK_BOOK_POINT,
  DESK_CANDLE_POINT,
  coverPoint,
} from './desk-scene-layout';

const PUBLIC = join(process.cwd(), 'public');

describe('coverPoint', () => {
  it('is the identity scaled when the box has the source aspect', () => {
    const p = coverPoint({ x: 960, y: 540 }, DESK_ART_SIZE, { width: 960, height: 540 });
    expect(p.x).toBeCloseTo(480);
    expect(p.y).toBeCloseTo(270);
  });

  it('crops the sides of a wide image in a tall box, centred', () => {
    // 1920x1080 in a 540x1080 box: scale 1, drawn 1920 wide, offset -690.
    const p = coverPoint({ x: 960, y: 540 }, DESK_ART_SIZE, { width: 540, height: 1080 });
    expect(p.x).toBeCloseTo(270);
    expect(p.y).toBeCloseTo(540);
  });

  it('crops the top and bottom in a shallower box, centred', () => {
    const p = coverPoint({ x: 960, y: 400 }, DESK_ART_SIZE, { width: 1920, height: 720 });
    expect(p.y).toBeCloseTo(220);
  });

  it('returns the origin for an empty box instead of NaN', () => {
    expect(coverPoint({ x: 1, y: 1 }, DESK_ART_SIZE, { width: 0, height: 0 })).toEqual({ x: 0, y: 0 });
  });
});

describe('desk constants', () => {
  it('keeps every point inside its art set', () => {
    for (const point of [DESK_CANDLE_POINT, DESK_BOOK_POINT]) {
      expect(point.x).toBeGreaterThan(0);
      expect(point.x).toBeLessThan(DESK_ART_SIZE.width);
      expect(point.y).toBeGreaterThan(0);
      expect(point.y).toBeLessThan(DESK_ART_SIZE.height);
    }
  });

  it('points at art files that exist', () => {
    const files = [
      'desk/desktop/background.webp',
      'desk/desktop/background@2x.webp',
      'desk/desktop/candle.webp',
      'desk/desktop/foreground.webp',
      'desk/books/book-1.webp',
      'desk/books/book-2.webp',
      'desk/books/book-3.webp',
      'desk/books/book-4.webp',
    ];
    for (const file of files) expect(existsSync(join(PUBLIC, 'art', file)), file).toBe(true);
  });
});
