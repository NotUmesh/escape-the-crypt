import type { LockSlotState, LockType } from '@escape-the-crypt/core';
import { cropFrame, hotspotUnionBounds, mapCropPoint } from './crop-mapping';
import type { Bounds, CropFrame, ScenePoint, Viewport } from './crop-mapping';
import { MIN_HIT_PX, hotspotBox, stackOrder, tabOrder } from './hotspot-geometry';
import type { Box, ViewportPoint } from './hotspot-geometry';
import type { SceneFile } from './scene-types';
import { placeStationTags } from './station-tags';
import type { StationTag } from './station-tags';

export type ArtDirectory = 'desktop';

export interface DrawnLock {
  readonly slot: LockSlotState;
  readonly lockType: LockType;
  readonly depth: number;
  /** Hotspot polygon in stage px. */
  readonly polygon: readonly ViewportPoint[];
  /** The button box in stage px: at least 44 by 44 and inside the stage. */
  readonly box: Box;
  readonly hotspotCenterX: number;
  readonly candle: { readonly x: number; readonly y: number; readonly scale: number };
}

export interface SceneLayout {
  /** True when the stage uses cover framing rather than the scene's aspect ratio. */
  readonly cropped: boolean;
  readonly directory: ArtDirectory;
  /** Where every full-frame art layer is drawn, in stage px. */
  readonly frame: CropFrame;
  /** Drawn locks in tab order (left to right). */
  readonly locks: readonly DrawnLock[];
  /** The same locks, bottom of the stack first (Requirement 10.4). */
  readonly stacked: readonly DrawnLock[];
  readonly sealed: readonly {
    readonly type: LockType;
    readonly depth: number;
    readonly anchor: ViewportPoint;
    /** The sealed station's hotspot box: a ghost that takes it over makes it clickable. */
    readonly box: Box;
  }[];
  readonly ambientCandles: readonly { readonly x: number; readonly y: number; readonly scale: number }[];
  readonly ghostAnchors: readonly ViewportPoint[];
  readonly hauntLane: readonly ViewportPoint[];
  readonly door: { readonly polygon: readonly ViewportPoint[]; readonly box: Box };
  /** A parchment tag for every station, live and sealed, placed off every other hotspot. */
  readonly tags: readonly StationTag[];
  /** Where the archway figure may stand: its feet in stage px, and its scale. */
  readonly figureSpots: readonly { readonly x: number; readonly y: number; readonly scale: number }[];
}

export function sealedSceneStations(scene: SceneFile, slots: readonly LockSlotState[]) {
  const live = new Set(slots.map((slot) => slot.stationType));
  return (Object.keys(scene.desktop.locks) as LockType[]).flatMap((type) => {
    const entry = scene.desktop.locks[type];
    return entry === undefined || live.has(type) ? [] : [{ type, entry }];
  });
}

/** The slots that have a scene entry (first of each type), and the rest, which keep a plain button. */
export function partitionDrawnSlots(
  scene: SceneFile,
  slots: readonly LockSlotState[],
): { readonly drawn: readonly LockSlotState[]; readonly undrawn: readonly LockSlotState[] } {
  const seen = new Set<LockType>();
  const drawn: LockSlotState[] = [];
  const undrawn: LockSlotState[] = [];
  for (const slot of slots) {
    const inDesktop = scene.desktop.locks[slot.stationType];
    if (inDesktop === undefined || seen.has(slot.stationType)) {
      undrawn.push(slot);
      continue;
    }
    seen.add(slot.stationType);
    drawn.push(slot);
  }
  return { drawn, undrawn };
}

function toPoints(polygon: readonly (readonly [number, number])[]): ScenePoint[] {
  return polygon.map(([x, y]) => ({ x, y }));
}

/** Moves a box inside the stage and shrinks it to the stage, but never below 44 by 44 (Requirements 10.2, 11.6). */
export function fitBoxInside(box: Box, stage: Viewport): Box {
  const width = Math.max(MIN_HIT_PX, Math.min(box.width, stage.width));
  const height = Math.max(MIN_HIT_PX, Math.min(box.height, stage.height));
  const x = Math.min(Math.max(box.x, 0), Math.max(stage.width - width, 0));
  const y = Math.min(Math.max(box.y, 0), Math.max(stage.height - height, 0));
  return { x, y, width, height };
}
/**
 * Every coordinate in the scene, in stage px, through the one Crop_Mapping (Requirement 11.3).
 * The full-bleed room keeps the playable area in view; the final door keeps its original framing.
 */
export function layoutScene(
  scene: SceneFile,
  drawnSlots: readonly LockSlotState[],
  stage: Viewport,
  fullBleed = false,
): SceneLayout {
  const block = scene.desktop;
  const sceneSize: Viewport = { width: block.size[0], height: block.size[1] };
  const entries = drawnSlots.flatMap((slot) => {
    const entry = block.locks[slot.stationType];
    return entry === undefined ? [] : [{ slot, entry }];
  });
  const doorPoints = toPoints(block.door.hotspot);
  const lockPoints = entries.map(({ entry }) => toPoints(entry.hotspot));
  const bounds: Bounds = hotspotUnionBounds(fullBleed ? [...lockPoints, doorPoints] : []);
  const frame = cropFrame(sceneSize, bounds, stage);
  const visible = (p: ScenePoint): ViewportPoint => mapCropPoint(p, sceneSize, bounds, stage);
  // Clip artwork and contours at the stage edge, but keep the native button targets reachable.
  const map = fullBleed
    ? ({ x, y }: ScenePoint): ViewportPoint => ({ x: frame.x + x * frame.width, y: frame.y + y * frame.height })
    : visible;
  const drawn: DrawnLock[] = entries.map(({ slot, entry }) => {
    const polygon = toPoints(entry.hotspot).map(map);
    const boxPoints = fullBleed ? toPoints(entry.hotspot).map(visible) : polygon;
    const xs = boxPoints.map((p) => p.x);
    return {
      slot,
      lockType: slot.stationType,
      depth: entry.depth,
      polygon,
      box: fitBoxInside(hotspotBox(boxPoints), stage),
      hotspotCenterX: (Math.min(...xs) + Math.max(...xs)) / 2,
      candle: { ...map(entry.candle), scale: entry.candle.scale },
    };
  });
  const doorPolygon = doorPoints.map(visible);
  const doorBox = fitBoxInside(hotspotBox(doorPolygon), stage);
  const sealed = sealedSceneStations(scene, drawnSlots);
  const labelAt = (type: LockType): ViewportPoint | undefined => {
    const anchor = block.labels?.[type];
    return anchor === undefined ? undefined : map(anchor);
  };
  const tags = placeStationTags(
    [
      ...drawn.map((lock) => ({ type: lock.lockType, live: true, hotspot: lock.box, anchor: labelAt(lock.lockType) })),
      ...sealed.map(({ type, entry }) => ({
        type, live: false, hotspot: hotspotBox(toPoints(entry.hotspot).map(visible)), anchor: labelAt(type),
      })),
    ],
    [...drawn.map((lock) => ({ type: lock.lockType, box: lock.box })), { type: 'door' as const, box: doorBox }],
    stage,
  );
  return {
    cropped: fullBleed,
    directory: 'desktop',
    frame,
    locks: tabOrder(drawn),
    stacked: stackOrder(drawn),
    sealed: sealed.map(({ type, entry }) =>
      ({ type, depth: entry.depth, anchor: map(entry.candle), box: fitBoxInside(hotspotBox(toPoints(entry.hotspot).map(visible)), stage) })),
    ambientCandles: block.ambientCandles.map((c) => ({ ...map(c), scale: c.scale })),
    ghostAnchors: block.ghostAnchors.map(map),
    hauntLane: (block.hauntLane ?? []).map(([x, y]) => map({ x, y })),
    door: { polygon: doorPolygon, box: doorBox },
    tags,
    figureSpots: (block.figureSpots ?? []).map((spot) => ({ ...map(spot), scale: spot.scale })),
  };
}
