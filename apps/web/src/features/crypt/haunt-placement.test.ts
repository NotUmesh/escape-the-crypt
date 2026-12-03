import { describe, expect, it } from 'vitest';
import type { LockType, ReturnSlotState } from '@escape-the-crypt/core';
import { DRIFT_SIZE, SETTLED_SIZE, hauntedStations, placeReturns } from './haunt-placement';
import type { SceneLayout } from './scene-layout';

const STAGE = { width: 1280, height: 720 };

const layout = (sealed: readonly LockType[], live: { x: number; y: number; width: number; height: number }[] = []): SceneLayout =>
  ({
    locks: live.map((box) => ({ box })),
    sealed: sealed.map((type, index) => ({
      type,
      depth: 1,
      anchor: { x: 200 + index * 300, y: 500 },
      box: { x: 100 + index * 300, y: 400, width: 200, height: 160 },
    })),
    ghostAnchors: [{ x: 1100, y: 150 }, { x: 640, y: 120 }],
    hauntLane: [],
  }) as unknown as SceneLayout;

const ret = (slotId: string, type: LockType, status: ReturnSlotState['status'] = 'open'): ReturnSlotState => ({
  slotId,
  conceptId: `concept-${slotId}`,
  returnNumber: 1,
  currentQuestionId: `q-${slotId}`,
  currentQuestionType: type,
  label: null,
  status,
  candleLit: false,
  appliedHint: null,
  evidencePanelOpen: false,
});

describe('haunt placement', () => {
  it('a settled ghost is larger than a drifting one, which is twice the old 44 px', () => {
    expect(DRIFT_SIZE).toBe(88);
    expect(SETTLED_SIZE).toBeGreaterThan(DRIFT_SIZE);
  });

  it('takes over the sealed station of its question type, centred on its box', () => {
    const placed = placeReturns([ret('r1', 'bone-ordering')], layout(['rune-cipher', 'bone-ordering']), STAGE);
    expect(placed.get('r1')).toEqual({
      point: { x: 500, y: 480 },
      possessed: { type: 'bone-ordering', box: { x: 400, y: 400, width: 200, height: 160 } },
    });
  });

  it('takes each sealed station once; the next ghost of that type settles at an anchor', () => {
    const placed = placeReturns([ret('r1', 'rune-cipher'), ret('r2', 'rune-cipher')], layout(['rune-cipher']), STAGE);
    expect(placed.get('r1')?.possessed?.type).toBe('rune-cipher');
    expect(placed.get('r2')?.possessed).toBeUndefined();
    expect([{ x: 1100, y: 150 }, { x: 640, y: 120 }]).toContainEqual(placed.get('r2')?.point);
  });

  it('places only open returns', () => {
    const placed = placeReturns([ret('r1', 'rune-cipher', 'solved')], layout(['rune-cipher']), STAGE);
    expect(placed.size).toBe(0);
  });

  it('never settles a ghost over a live station', () => {
    const live = [{ x: 1000, y: 50, width: 200, height: 200 }];
    const placed = placeReturns([ret('r1', 'seance-board')], layout([], live), STAGE);
    const point = placed.get('r1')?.point;
    expect(point).toEqual({ x: 640, y: 120 });
  });

  it('names the haunted stations with the concept each ghost carries', () => {
    const map = hauntedStations([ret('r1', 'bone-ordering'), ret('r2', 'seance-board')], layout(['bone-ordering']), STAGE);
    expect([...map]).toEqual([['bone-ordering', 'concept-r1']]);
  });
});
