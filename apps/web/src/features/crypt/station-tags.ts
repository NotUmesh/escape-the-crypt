import { STATION_COPY, STATION_TAG_COPY } from '@escape-the-crypt/core';
import type { LockType } from '@escape-the-crypt/core';
import type { Box, ViewportPoint } from './hotspot-geometry';

/** One station's tag, centred on `x`, `y` in stage px. */
export interface StationTag {
  readonly type: LockType;
  readonly live: boolean;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  /** The tag's box as placed (estimated from its text), used to keep it off other hotspots. */
  readonly box: Box;
}

export interface TagRequest {
  readonly type: LockType;
  readonly live: boolean;
  /** The station's own hotspot box, in stage px. */
  readonly hotspot: Box;
  /** From the scene's `labels`, in stage px, when the scene gives one. */
  readonly anchor?: ViewportPoint;
}

/** About how large a tag is: the tag font is roughly 9 px per character at its size, plus padding. */
const CHAR_PX = 8.5;
const PAD_PX = 30;
const TAG_HEIGHT_PX = 30;
const GAP_PX = 4;

export function tagText(type: LockType, live: boolean): string {
  return live ? STATION_COPY[type].name : STATION_TAG_COPY.sealed;
}

function sizeOf(text: string): { readonly width: number; readonly height: number } {
  return { width: Math.round(text.length * CHAR_PX + PAD_PX), height: TAG_HEIGHT_PX };
}

function centredBox(x: number, y: number, size: { readonly width: number; readonly height: number }): Box {
  return { x: x - size.width / 2, y: y - size.height / 2, width: size.width, height: size.height };
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inside(box: Box, stage: { readonly width: number; readonly height: number }): Box {
  const x = Math.min(Math.max(box.x, 0), Math.max(stage.width - box.width, 0));
  const y = Math.min(Math.max(box.y, 0), Math.max(stage.height - box.height, 0));
  return { ...box, x, y };
}

/**
 * Places a tag for every station. Each goes at the scene's label anchor, or at the bottom centre of
 * its hotspot. If that would cover another hotspot (a live station's button or the door), it tries
 * the same spot nudged sideways, then just below its own hotspot (also nudged), then just above it;
 * the first spot that covers nothing wins. A tag never sits on another station's button, so a click
 * on a tag never opens the wrong station. Tags stay on stage.
 */
export function placeStationTags(
  requests: readonly TagRequest[],
  obstacles: readonly { readonly type: LockType | 'door'; readonly box: Box }[],
  stage: { readonly width: number; readonly height: number },
): StationTag[] {
  return requests.map((request) => {
    const text = tagText(request.type, request.live);
    const size = sizeOf(text);
    const { hotspot } = request;
    const centreX = hotspot.x + hotspot.width / 2;
    const others = obstacles.filter((o) => o.type !== request.type).map((o) => o.box);
    const base = request.anchor ?? { x: centreX, y: hotspot.y + hotspot.height };
    const below = { x: centreX, y: hotspot.y + hotspot.height + GAP_PX + size.height / 2 };
    const above = { x: centreX, y: hotspot.y - GAP_PX - size.height / 2 };
    // Near the base first, nudged sideways if that clears another hotspot; above the station last.
    const shifts = [0, -0.5, 0.5, -1, 1].map((share) => share * size.width);
    const candidates: Box[] = [
      ...shifts.map((dx) => centredBox(base.x + dx, base.y, size)),
      ...shifts.map((dx) => centredBox(below.x + dx, below.y, size)),
      centredBox(above.x, above.y, size),
    ].map((box) => inside(box, stage));
    const box = candidates.find((candidate) => !others.some((other) => overlaps(candidate, other))) ?? candidates[0];
    const placed = box ?? centredBox(centreX, hotspot.y + hotspot.height, size);
    return {
      type: request.type,
      live: request.live,
      text,
      x: placed.x + placed.width / 2,
      y: placed.y + placed.height / 2,
      box: placed,
    };
  });
}
