import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { frameStyle } from './art-image';
import type { CropFrame } from './crop-mapping';
import type { LockType } from '@escape-the-crypt/core';
import type { StationTag } from './station-tags';
import './room-atmosphere.css';

/**
 * An optional full-frame layer of the room (asset contract v2.4 section 15): `dressing-back` between
 * the background and the stations, `dressing-front` in front of them. A missing file draws nothing
 * and logs nothing, because the layer is optional. Never interactive.
 */
export function DressingLayer({ artRoom, frame, which }: {
  readonly artRoom: string;
  readonly frame: CropFrame;
  readonly which: 'back' | 'front';
}): ReactNode {
  const [missing, setMissing] = useState(false);
  if (missing) return null;
  const base = `/art/rooms/${artRoom}/desktop/dressing-${which}`;
  return (
    <img alt="" draggable={false} className={`art-layer art-layer--dressing art-layer--dressing-${which}`}
      data-layer={`dressing-${which}`} src={`${base}.webp`}
      srcSet={which === 'back' ? `${base}.webp 1x, ${base}@2x.webp 2x` : undefined}
      style={frameStyle(frame)} onError={() => setMissing(true)} />
  );
}

/** A slow drift of mist between the dressing and the stations. Code-drawn; static under reduced motion. */
export function MistLayer({ frame }: { readonly frame: CropFrame }): ReactNode {
  return <div className="art-stage__mist" data-testid="room-mist" aria-hidden="true" style={frameStyle(frame)} />;
}

/** The figure is 400 by 900 px in the 1920 by 1080 frame at scale 1 (asset contract section 15). */
const FIGURE_SHARE = { width: 400 / 1920, height: 900 / 1080 } as const;
export const FIGURE_MIN_MS = 40_000;
export const FIGURE_MAX_MS = 90_000;
export const FIGURE_SHOW_MS = 500;

/**
 * Now and then (every 40 to 90 s) the hooded figure stands in one of the room's dark archways for
 * half a second. Never while a question is open: a glimpse that comes due then is skipped. Off under
 * reduced motion, and off when the room names no spot or the picture is missing.
 */
export function ArchwayFigure({ spots, frame, paused, reducedMotion, random = Math.random }: {
  readonly spots: readonly { readonly x: number; readonly y: number; readonly scale: number }[];
  readonly frame: CropFrame;
  readonly paused: boolean;
  readonly reducedMotion: boolean;
  readonly random?: () => number;
}): ReactNode {
  const [shown, setShown] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const active = !reducedMotion && !missing && spots.length > 0;
  useEffect(() => {
    if (!active) return undefined;
    let hide: ReturnType<typeof setTimeout> | undefined;
    let next: ReturnType<typeof setTimeout>;
    const schedule = (): void => {
      next = setTimeout(() => {
        if (!pausedRef.current) {
          setShown(Math.floor(random() * spots.length) % spots.length);
          hide = setTimeout(() => setShown(null), FIGURE_SHOW_MS);
        }
        schedule();
      }, FIGURE_MIN_MS + random() * (FIGURE_MAX_MS - FIGURE_MIN_MS));
    };
    schedule();
    return () => {
      clearTimeout(next);
      clearTimeout(hide);
      setShown(null);
    };
  }, [active, random, spots.length]);
  useEffect(() => {
    if (paused) setShown(null);
  }, [paused]);
  const spot = shown === null ? undefined : spots[shown];
  if (!active) return null;
  const height = frame.height * FIGURE_SHARE.height * (spot?.scale ?? 1);
  const width = frame.width * FIGURE_SHARE.width * (spot?.scale ?? 1);
  return (
    <img alt="" draggable={false} className="art-stage__figure" data-testid="archway-figure"
      data-shown={spot === undefined ? 'false' : 'true'} src="/art/ghosts/figure.webp"
      srcSet="/art/ghosts/figure.webp 1x, /art/ghosts/figure@2x.webp 2x"
      style={spot === undefined ? { left: 0, top: 0, width, height } : { left: spot.x - width / 2, top: spot.y - height, width, height }}
      onError={() => setMissing(true)} />
  );
}

/**
 * The tags of sealed stations: dim, "Sealed in this crypt", no control of their own. A sealed station
 * a waiting ghost has taken over reads "Haunted: …" instead (the ghost is the control).
 */
export function SealedTags({ tags, haunted }: {
  readonly tags: readonly StationTag[];
  readonly haunted?: ReadonlyMap<LockType, string>;
}): ReactNode {
  return tags.filter((tag) => !tag.live).map((tag) => {
    const concept = haunted?.get(tag.type);
    return (
      <span key={tag.type} className={`station-tag ${concept === undefined ? 'station-tag--sealed' : 'station-tag--haunted'}`}
        data-testid="station-tag" data-station={tag.type} data-live="false" data-haunted={concept === undefined ? undefined : 'true'}
        aria-hidden="true" style={{ left: tag.x, top: tag.y, fontSize: tag.fontSize }}>
        {concept === undefined ? tag.text : concept}
      </span>
    );
  });
}
