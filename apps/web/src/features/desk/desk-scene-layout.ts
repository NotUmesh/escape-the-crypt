export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const DESK_ART_SIZE: Size = { width: 1920, height: 1080 };

/**
 * Where the base of the desk candle's flame sits, in source px. Measured from the
 * alpha of `candle.webp`: the candle body's box, with the flame base about a third of the way
 * down it. The flame is drawn in code, so a few px of error is only cosmetic.
 */
export const DESK_CANDLE_POINT: Point = { x: 1377, y: 648 };

/** Where the open book sits (source px), the origin of the push-in on "Bring your notes". */
export const DESK_BOOK_POINT: Point = { x: 990, y: 690 };

/** The scale `object-fit: cover` gives a source image in a box. 0 for an empty box. */
export function coverScale(source: Size, box: Size): number {
  if (source.width <= 0 || source.height <= 0 || box.width <= 0 || box.height <= 0) return 0;
  return Math.max(box.width / source.width, box.height / source.height);
}

/**
 * Maps a point of a source image drawn with `object-fit: cover` into the box it fills.
 * The art is centered in both axes.
 */
export function coverPoint(point: Point, source: Size, box: Size): Point {
  const scale = coverScale(source, box);
  if (scale === 0) return { x: 0, y: 0 };
  const drawnWidth = source.width * scale;
  const drawnHeight = source.height * scale;
  const offsetX = (box.width - drawnWidth) / 2;
  const offsetY = (box.height - drawnHeight) / 2;
  return { x: offsetX + point.x * scale, y: offsetY + point.y * scale };
}
