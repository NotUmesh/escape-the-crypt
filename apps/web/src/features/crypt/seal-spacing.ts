/** A seal point of the door scene, in 0 to 1 of the art. */
export interface ScenePoint {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/**
 * Spaces `count` seals evenly over the area the scene's seal points cover (Step 6: "the seals are
 * spaced evenly"). Two columns when there are four or more seals, one otherwise; rows are evenly
 * spaced from the top point to the bottom one, and a last row with a single seal is centred. Reading
 * order stays left to right, top to bottom. Pure.
 */
export function evenSealPoints(scene: readonly ScenePoint[], count: number): ScenePoint[] {
  if (count <= 0 || scene.length === 0) return [];
  const xs = scene.map((p) => p.x);
  const ys = scene.map((p) => p.y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(...scene.map((p) => p.scale));
  const columns = count >= 4 ? 2 : 1;
  const rows = Math.ceil(count / columns);
  const centre = (left + right) / 2;
  const step = rows <= 1 ? 0 : (bottom - top) / (rows - 1);
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, count - row * columns);
    const column = index % columns;
    const x = inRow === 1 ? centre : column === 0 ? left : right;
    return { x, y: rows === 1 ? (top + bottom) / 2 : top + row * step, scale };
  });
}
