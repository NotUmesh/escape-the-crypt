import { describe, expect, it } from 'vitest';
import type { LockType } from '@escape-the-crypt/core';
import { MIN_HIT_PX } from './hotspot-geometry';
import { fitBoxInside, layoutScene, partitionDrawnSlots } from './scene-layout';
import { realScene, slotOf } from '../../test-support/scene-fixtures';
import type { SceneFile } from './scene-types';

const ALL: readonly LockType[] = [
  'rune-cipher',
  'seance-board',
  'bone-ordering',
  'bound-threads',
  'cursed-object',
  'combination-dial',
];
const DESKTOP = { width: 1280, height: 720 };
const NARROW = { width: 1024, height: 880 };

describe('layoutScene on a desktop stage', () => {
  const scene = realScene();
  const layout = layoutScene(scene, ALL.map((t) => slotOf(t)), DESKTOP);

  it('emits buttons left to right (tab order)', () => {
    const xs = layout.locks.map((l) => l.hotspotCenterX);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(layout.locks).toHaveLength(6);
  });

  it('stacks the lock with the smaller depth on top', () => {
    const depths = layout.stacked.map((l) => l.depth);
    expect(depths).toEqual([...depths].sort((a, b) => b - a));
  });

  it('keeps every box at least 44 by 44 px and inside the stage', () => {
    for (const { box } of layout.locks) {
      expect(box.width).toBeGreaterThanOrEqual(MIN_HIT_PX);
      expect(box.height).toBeGreaterThanOrEqual(MIN_HIT_PX);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(DESKTOP.width);
    }
  });

  it('is not cropped and uses the desktop set', () => {
    expect(layout.cropped).toBe(false);
    expect(layout.directory).toBe('desktop');
    expect(layout.frame).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
  });
});

it('covers a non-native desktop ratio and projects the stock hotspot in the same frame', () => {
  const scene = realScene();
  const stage = { width: 1280, height: 800 };
  const layout = layoutScene(scene, [slotOf('rune-cipher')], stage, true);
  const { frame } = layout;
  expect(frame.height).toBe(stage.height);
  expect(frame.width / frame.height).toBeCloseTo(scene.desktop.size[0] / scene.desktop.size[1]);
  expect(frame.width).toBeGreaterThan(stage.width);
  expect(frame.x).toBeLessThanOrEqual(0);
  expect(frame.x + frame.width).toBeGreaterThanOrEqual(stage.width);
  const point = scene.desktop.locks['rune-cipher']?.hotspot[0];
  if (point === undefined) throw new Error('Missing stock rune hotspot');
  const actual = layout.locks[0]?.polygon[0];
  expect(actual?.x).toBeCloseTo(frame.x + point[0] * frame.width);
  expect(actual?.y).toBeCloseTo(frame.y + point[1] * frame.height);
});

describe('layoutScene on a narrow desktop stage', () => {
  const scene = realScene();
  const layout = layoutScene(scene, ALL.map((t) => slotOf(t)), NARROW, true);

  it('crops the desktop art', () => {
    expect(layout.cropped).toBe(true);
    expect(layout.directory).toBe('desktop');
  });

  it('maps the candle, ambient candles and ghost anchors through the same desktop art frame', () => {
    const map = ({ x, y }: { x: number; y: number }) => ({
      x: layout.frame.x + x * layout.frame.width, y: layout.frame.y + y * layout.frame.height,
    });
    const rune = layout.locks.find((l) => l.lockType === 'rune-cipher');
    expect(rune?.candle).toMatchObject(map(scene.desktop.locks['rune-cipher']!.candle));
    expect(layout.ambientCandles[0]).toMatchObject(map(scene.desktop.ambientCandles[0]!));
    expect(layout.ghostAnchors[0]).toEqual(map(scene.desktop.ghostAnchors[0]!));
  });

  it('keeps every box at least 44 by 44 px and fully inside the viewport', () => {
    for (const { box } of layout.locks) {
      expect(box.width).toBeGreaterThanOrEqual(MIN_HIT_PX);
      expect(box.height).toBeGreaterThanOrEqual(MIN_HIT_PX);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(NARROW.width);
      expect(box.y + box.height).toBeLessThanOrEqual(NARROW.height);
    }
  });

});

describe('partitionDrawnSlots', () => {
  const scene = realScene();
  it('draws only the types the room holds and keeps the first slot of a type', () => {
    const a = slotOf('rune-cipher', { slotId: 'a' });
    const b = slotOf('rune-cipher', { slotId: 'b' });
    const { drawn, undrawn } = partitionDrawnSlots(scene, [a, b]);
    expect(drawn.map((s) => s.slotId)).toEqual(['a']);
    expect(undrawn.map((s) => s.slotId)).toEqual(['b']);
  });

  it('leaves a slot without a scene entry to the plain list', () => {
    const sparse: SceneFile = { ...scene, desktop: { ...scene.desktop, locks: { 'rune-cipher': scene.desktop.locks['rune-cipher']! } } };
    const { drawn, undrawn } = partitionDrawnSlots(sparse, [slotOf('rune-cipher'), slotOf('seance-board')]);
    expect(drawn.map((s) => s.stationType)).toEqual(['rune-cipher']);
    expect(undrawn.map((s) => s.stationType)).toEqual(['seance-board']);
  });
});

describe('fitBoxInside', () => {
  it('moves a box in and never goes below 44 px', () => {
    expect(fitBoxInside({ x: -22, y: 10, width: 44, height: 50 }, NARROW)).toEqual({ x: 0, y: 10, width: 44, height: 50 });
    expect(fitBoxInside({ x: 1010, y: 10, width: 44, height: 50 }, NARROW)).toEqual({ x: 980, y: 10, width: 44, height: 50 });
    expect(fitBoxInside({ x: 0, y: 0, width: 1200, height: 50 }, NARROW).width).toBe(1024);
  });
});
