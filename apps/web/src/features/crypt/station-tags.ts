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
  /** The tag's box as placed (estimated from its text), used to keep it off other hotspots and tags. */
  readonly box: Box;
  /** Type size in px: it grows with the room, like the letter spread. */
  readonly fontSize: number;
}
export interface TagRequest {
  readonly type: LockType;
  readonly live: boolean;
  /** The station's own hotspot box, in stage px. */
  readonly hotspot: Box;
  /** From the scene's `labels`, in stage px, when the scene gives one. */
  readonly anchor?: ViewportPoint;
}
/** Every tag stays at least this far inside the room. */
export const TAG_MARGIN_PX = 24;
/** The tag type at a 1280 px wide room; it scales with the room width, from 1x up to 1.6x. */
const BASE_FONT_PX = 15.2;
const GAP_PX = 4;
export function tagText(type: LockType, live: boolean): string {
  return live ? STATION_COPY[type].name : STATION_TAG_COPY.sealed;
}
/** The tag type size for a room this wide. */
export function tagFontSize(stageWidth: number): number {
  return Math.round(BASE_FONT_PX * Math.min(1.6, Math.max(1, stageWidth / 1280)) * 10) / 10;
}
/** About how large a tag is: a generous 0.58 em per character, padding 0.6 em a side, 1.3 lines plus padding. */
function sizeOf(text: string, font: number): { readonly width: number; readonly height: number } {
  return { width: Math.round(text.length * font * 0.58 + font * 1.2 + 4), height: Math.round(font * 1.6 + 4) };
}
/**
 * Where the Crypt Keeper's caption strip sits (crypt-keeper.css): bottom centre, up to 44rem wide,
 * one line of 18 px type. No tag may sit under it.
 */
export function captionZone(stage: { readonly width: number; readonly height: number }): Box {
  const width = Math.min(704, stage.width - 32) + 16;
  const bottom = Math.min(32, Math.max(12, stage.height * 0.03));
  const height = 18 * 1.45 * 2 + 18 + 8; // room for a wrapped second line
  return { x: (stage.width - width) / 2, y: stage.height - bottom - height, width, height: height + bottom };
}
function centredBox(x: number, y: number, size: { readonly width: number; readonly height: number }): Box {
  return { x: x - size.width / 2, y: y - size.height / 2, width: size.width, height: size.height };
}
function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}
function inside(box: Box, stage: { readonly width: number; readonly height: number }): Box {
  const m = TAG_MARGIN_PX;
  const x = Math.min(Math.max(box.x, m), Math.max(stage.width - m - box.width, m));
  const y = Math.min(Math.max(box.y, m), Math.max(stage.height - m - box.height, m));
  return { ...box, x, y };
}
/** Candidate places near a point: the point, nudged sideways, then rings further out. */
function around(x: number, y: number, size: { readonly width: number; readonly height: number }, rings: number): Box[] {
  const out: Box[] = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const dy = ring * (size.height + GAP_PX);
    for (const share of [0, -0.5, 0.5, -1, 1]) {
      const dx = share * size.width;
      out.push(centredBox(x + dx, y + dy, size));
      if (ring > 0) out.push(centredBox(x + dx, y - dy, size));
    }
  }
  return out;
}
/**
 * Places a tag for every station. Each goes at the scene's label anchor, or at the bottom centre of
 * its hotspot, then is nudged sideways, below and above until it covers no other station's button
 * or the door. Every tag stays at least 24 px inside the room, never sits under the caption strip
 * and never overlaps another tag; those three rules win when no spot clears every hotspot.
 */
export function placeStationTags(
  requests: readonly TagRequest[],
  obstacles: readonly { readonly type: LockType | 'door'; readonly box: Box }[],
  stage: { readonly width: number; readonly height: number },
): StationTag[] {
  const font = tagFontSize(stage.width);
  const caption = captionZone(stage);
  const placedBoxes: Box[] = [];
  return requests.map((request) => {
    const text = tagText(request.type, request.live);
    const size = sizeOf(text, font);
    const { hotspot } = request;
    const centreX = hotspot.x + hotspot.width / 2;
    const others = obstacles.filter((o) => o.type !== request.type).map((o) => o.box);
    const base = request.anchor ?? { x: centreX, y: hotspot.y + hotspot.height };
    const below = { x: centreX, y: hotspot.y + hotspot.height + GAP_PX + size.height / 2 };
    const above = { x: centreX, y: hotspot.y - GAP_PX - size.height / 2 };
    const candidates: Box[] = [
      ...around(base.x, base.y, size, 0),
      ...around(below.x, below.y, size, 0),
      ...around(above.x, above.y, size, 0),
      ...around(base.x, base.y, size, 8),
    ].map((box) => inside(box, stage));
    const allowed = (box: Box): boolean => !overlaps(box, caption) && !placedBoxes.some((tag) => overlaps(box, tag));
    const placed =
      candidates.find((box) => allowed(box) && !others.some((other) => overlaps(box, other))) ??
      candidates.find(allowed) ??
      scan(stage, size, allowed) ??
      candidates[0] ??
      centredBox(centreX, hotspot.y + hotspot.height, size);
    placedBoxes.push(placed);
    return { type: request.type, live: request.live, text, x: placed.x + placed.width / 2, y: placed.y + placed.height / 2, box: placed, fontSize: font };
  });
}
/** Last resort: the first free spot anywhere in the room, row by row. */
function scan(stage: { readonly width: number; readonly height: number }, size: { readonly width: number; readonly height: number },
  allowed: (box: Box) => boolean): Box | undefined {
  const m = TAG_MARGIN_PX;
  for (let y = m; y + size.height <= stage.height - m; y += size.height / 2) {
    for (let x = m; x + size.width <= stage.width - m; x += size.width / 4) {
      const box = { x, y, width: size.width, height: size.height };
      if (allowed(box)) return box;
    }
  }
  return undefined;
}
