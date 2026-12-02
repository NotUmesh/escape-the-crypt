import { expect, it } from 'vitest';
import { hauntPaths } from './haunt-lane';
import { visibleGhosts } from './room-haunt';

it('keeps drifting hitboxes inside a concave lane rather than spanning its empty notch', () => {
  const lane = [
    { x: 0, y: 0 }, { x: 360, y: 0 }, { x: 360, y: 240 }, { x: 260, y: 240 },
    { x: 260, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 240 }, { x: 0, y: 240 },
  ];
  const radius = 30;
  const paths = hauntPaths(lane, radius, 360, 240);
  expect(paths.some(({ start }) => start.y > 130)).toBe(true);
  for (const { start, end } of paths) {
    expect(start.x - radius).toBeGreaterThanOrEqual(0);
    expect(end.x + radius).toBeLessThanOrEqual(360);
    if (start.y + radius > 100) expect(end.x + radius <= 100 || start.x - radius >= 260).toBe(true);
  }
});

it('gives due ghosts the five drawing slots before decorative drifters', () => {
  const ghosts = Array.from({ length: 7 }, (_, index) =>
    ({ conceptId: String(index), returnNumber: 1 as const, due: index >= 5 }));
  expect(visibleGhosts(ghosts).map(({ conceptId }) => conceptId)).toEqual(['5', '6', '0', '1', '2']);
});
