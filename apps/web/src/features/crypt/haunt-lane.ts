import type { ViewportPoint as Point } from './hotspot-geometry';

function distanceToEdge(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const span = dx * dx + dy * dy;
  const t = span === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / span));
  return Math.hypot(point.x - from.x - t * dx, point.y - from.y - t * dy);
}

function safePoint(point: Point, lane: readonly Point[], clearance: number): boolean {
  let inside = false;
  for (let i = 0, j = lane.length - 1; i < lane.length; j = i++) {
    const a = lane[i];
    const b = lane[j];
    if (a === undefined || b === undefined || distanceToEdge(point, a, b) < clearance) return false;
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

export interface HauntPath {
  readonly start: Point;
  readonly end: Point;
}

/** Horizontal runs inside even a concave lane. Extra half-step clearance covers the segment between samples. */
export function hauntPaths(lane: readonly Point[], radius: number, width: number, height: number): readonly HauntPath[] {
  if (lane.length < 3) return [];
  const step = Math.max(4, radius / 3);
  const clearance = radius + step / 2;
  const paths: HauntPath[] = [];
  for (let y = radius; y <= height - radius; y += step * 2) {
    let start: Point | undefined;
    let end: Point | undefined;
    for (let x = radius; x <= width - radius; x += step) {
      const point = { x, y };
      if (safePoint(point, lane, clearance)) {
        start ??= point;
        end = point;
      } else if (start !== undefined && end !== undefined) {
        paths.push({ start, end });
        start = undefined;
        end = undefined;
      }
    }
    if (start !== undefined && end !== undefined) paths.push({ start, end });
  }
  return paths.sort((a, b) => (b.end.x - b.start.x) - (a.end.x - a.start.x));
}
