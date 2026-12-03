import type { LockType, ReturnSlotState } from '@escape-the-crypt/core';
import { hauntPaths } from './haunt-lane';
import type { Box, ViewportPoint as Point } from './hotspot-geometry';
import type { SceneLayout } from './scene-layout';
import type { Viewport } from './crop-mapping';

/** A ghost drifting in the haunt lane: about twice its old 44 px. */
export const DRIFT_SIZE = 88;
/** A ghost whose question is due and that settles at a ghost anchor: large. */
export const SETTLED_SIZE = 150;

export interface ReturnPlacement {
  readonly point: Point;
  /** The sealed station the ghost takes over, or undefined when it settles at an anchor. */
  readonly possessed?: { readonly type: LockType; readonly box: Box };
}

export function clampPoint(point: Point, stage: Viewport, margin: number): Point {
  return {
    x: Math.max(margin, Math.min(point.x, stage.width - margin)),
    y: Math.max(margin, Math.min(point.y, stage.height - margin)),
  };
}

function nearest(points: readonly Point[], from: Point): Point {
  return points.reduce((best, point) =>
    Math.hypot(point.x - from.x, point.y - from.y) < Math.hypot(best.x - from.x, best.y - from.y) ? point : best,
  points[0] ?? from);
}

/** Where the haunt lane's paths run, for drifting ghosts. */
export function lanePaths(layout: SceneLayout, stage: Viewport) {
  return hauntPaths(layout.hauntLane, Math.hypot(DRIFT_SIZE, DRIFT_SIZE) / 2, stage.width, stage.height);
}

/**
 * Where each due return goes. It takes over a sealed station of its question's type, once each;
 * otherwise it settles large at the free ghost anchor nearest the lane, never over a live station.
 * Pure, so the station tags can show "Haunted: …" on the same station the ghost takes.
 */
export function placeReturns(
  returns: readonly ReturnSlotState[],
  layout: SceneLayout,
  stage: Viewport,
): ReadonlyMap<string, ReturnPlacement> {
  const radius = SETTLED_SIZE / 2;
  const paths = lanePaths(layout, stage);
  const anchors = layout.ghostAnchors.map((p) => clampPoint(p, stage, radius));
  const home = paths[0]?.start ?? anchors[0] ?? clampPoint({ x: stage.width / 2, y: radius }, stage, radius);
  const taken = new Set<LockType>();
  const occupied: Point[] = [];
  const free = (p: Point): boolean => occupied.every(({ x, y }) => Math.abs(x - p.x) >= SETTLED_SIZE || Math.abs(y - p.y) >= SETTLED_SIZE)
    && layout.locks.every(({ box }) => p.x + radius <= box.x || p.x - radius >= box.x + box.width
      || p.y + radius <= box.y || p.y - radius >= box.y + box.height);
  const candidates = [...paths.map(({ start }) => start), ...[0.2, 0.5, 0.8].flatMap((ratio) =>
    [radius, stage.height - radius].map((y) => clampPoint({ x: stage.width * ratio, y }, stage, radius)))];
  return new Map(returns.filter(({ status }) => status === 'open').map((slot) => {
    const sealed = layout.sealed.find(({ type }) => type === slot.currentQuestionType && !taken.has(type));
    if (sealed !== undefined) {
      taken.add(sealed.type);
      const point = { x: sealed.box.x + sealed.box.width / 2, y: sealed.box.y + sealed.box.height / 2 };
      return [slot.slotId, { point, possessed: { type: sealed.type, box: sealed.box } }] as const;
    }
    const point = nearest(anchors.filter(free), nearest(candidates.filter(free), home));
    occupied.push(point);
    return [slot.slotId, { point }] as const;
  }));
}

/** Which sealed stations a waiting ghost has taken, with the concept it carries. */
export function hauntedStations(returns: readonly ReturnSlotState[], layout: SceneLayout, stage: Viewport): ReadonlyMap<LockType, string> {
  const placed = placeReturns(returns, layout, stage);
  const haunted = new Map<LockType, string>();
  for (const slot of returns) {
    const type = placed.get(slot.slotId)?.possessed?.type;
    if (type !== undefined) haunted.set(type, slot.conceptId);
  }
  return haunted;
}
