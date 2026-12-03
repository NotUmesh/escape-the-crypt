import { describe, expect, it } from 'vitest';
import { evenSealPoints } from './seal-spacing';

const SCENE = [0.33, 0.46, 0.59, 0.72].flatMap((y) => [0.44, 0.56].map((x) => ({ x, y, scale: 0.42 })));

describe('evenSealPoints', () => {
  it('spaces five seals in two columns, rows evenly apart, the odd one centred', () => {
    const points = evenSealPoints(SCENE, 5);
    expect(points.map((p) => [p.x, Number(p.y.toFixed(3))])).toEqual([
      [0.44, 0.33], [0.56, 0.33], [0.44, 0.525], [0.56, 0.525], [0.5, 0.72],
    ]);
  });
  it('keeps the same gap between every pair of rows', () => {
    for (const count of [4, 6, 7, 8]) {
      const ys = [...new Set(evenSealPoints(SCENE, count).map((p) => p.y.toFixed(6)))].map(Number);
      const gaps = ys.slice(1).map((y, i) => y - (ys[i] ?? 0));
      for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0] ?? 0, 6);
    }
  });
  it('puts one to three seals in a centred column, and none for zero', () => {
    expect(evenSealPoints(SCENE, 1)).toEqual([{ x: 0.5, y: 0.525, scale: 0.42 }]);
    expect(evenSealPoints(SCENE, 3).every((p) => p.x === 0.5)).toBe(true);
    expect(evenSealPoints(SCENE, 0)).toEqual([]);
  });
});
