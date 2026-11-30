import { z } from '@escape-the-crypt/core';
import { SceneFileSchema } from '../crypt/scene-types';
import { polygonsOverlap } from './polygons';

const fraction = z.number().min(0).max(1);
const size = z.tuple([z.number().int().positive(), z.number().int().positive()]);
const polygon = z.array(z.tuple([fraction, fraction])).min(3);
const anchor = z.object({ x: fraction, y: fraction });
const placement = anchor.extend({ rotate: z.number() });
const scaledAnchor = anchor.extend({ scale: z.number().positive() });
const area = anchor.extend({ w: fraction.positive(), h: fraction.positive() })
  .refine(({ x, y, w, h }) => x + w <= 1 && y + h <= 1);

export const DESK_TOP_PROPS = ['notes-book', 'sample-chest', 'crypt-stack', 'import-letter'] as const;
const deskTopBlock = z.object({
  size,
  props: z.record(z.enum(DESK_TOP_PROPS), z.object({
    hotspot: polygon,
    tag: placement,
    depth: z.number().nonnegative(),
  })),
  candle: scaledAnchor,
  scrollArea: area,
  stackDrop: anchor,
  enterCrypt: anchor,
  sampleScrolls: z.array(placement).length(3).optional(),
  bookPages: z.object({ left: area, right: area }).optional(),
  letterPage: area.optional(),
});
const deskTop = z.object({
  version: z.literal(3),
  view: z.literal('top-down'),
  desktop: deskTopBlock,
});

const finalDoorBlock = z.object({
  size,
  seals: z.array(scaledAnchor).length(8),
  hauntLane: polygon,
});
const finalDoor = z.object({
  version: z.literal(1),
  desktop: finalDoorBlock,
});

const hud: [number, number][] = [[0.55, 0.15], [1, 0.15], [1, 1], [0.55, 1]];
const roomBlock = SceneFileSchema.shape.desktop.extend({ hauntLane: polygon.optional() })
  .refine(({ hauntLane, door, locks }) => hauntLane === undefined ||
    ![hud, door.hotspot, ...Object.values(locks).flatMap((lock) => lock === undefined ? [] : [lock.hotspot])]
      .some((obstacle) => polygonsOverlap(hauntLane, obstacle)), { path: ['hauntLane'] });
const room = z.object({
  room: SceneFileSchema.shape.room,
  version: z.literal(1),
  desktop: roomBlock,
});

export type DeskTopScene = z.infer<typeof deskTop>;
export type FinalDoorScene = z.infer<typeof finalDoor>;
export type RoomArtScene = z.infer<typeof room>;

const parse = <T>(schema: z.ZodType<T>, raw: unknown): T | null => schema.safeParse(raw).data ?? null;

export const parseDeskTopScene = (raw: unknown): DeskTopScene | null => parse(deskTop, raw);
export const parseFinalDoorScene = (raw: unknown): FinalDoorScene | null => parse(finalDoor, raw);
export const parseRoomArtScene = (raw: unknown): RoomArtScene | null => parse(room, raw);
