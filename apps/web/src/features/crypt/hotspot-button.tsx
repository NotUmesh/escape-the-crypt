import type { CSSProperties, ReactNode } from 'react';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { lockName } from './accessible-names';
import { SealGraphic } from './seal-graphic';
import type { DrawnLock } from './scene-layout';
import type { StationTag } from './station-tags';

export interface HotspotButtonProps {
  readonly lock: DrawnLock;
  /** Stack position: higher is on top, so the lock with the smaller depth wins (Requirement 10.4). */
  readonly zIndex: number;
  /** The station's parchment tag. Keyboard focus shows its ring on the tag. */
  readonly tag?: StationTag;
  /** Order of the entry glint (0 first), or undefined for none. */
  readonly glint?: number;
  readonly onActivate: (opener: HTMLButtonElement) => void;
  readonly onHoverChange: (hovered: boolean) => void;
  readonly onFocusChange: (focused: boolean) => void;
}

/** Spacing of the entry glints, one station after another. */
export const GLINT_STAGGER_MS = 220;

/**
 * One native button over a lock's hotspot (Requirements 10.1, 10.2). Its name is the same
 * `lockName` the plain list uses, which starts with the station's name. Hover and focus only change
 * the picture, never what the button does. No outline is traced around the object: keyboard focus
 * shows the standard ring on the station's tag, which follows the button.
 */
export function HotspotButton({ lock, zIndex, tag, glint, onActivate, onHoverChange, onFocusChange }: HotspotButtonProps): ReactNode {
  const { slot, box } = lock;
  const name = lockName(slot.stationType, slot.status);
  return (
    <>
      <button
        type="button"
        className="room-screen__lock-button room-hotspot"
        data-status={slot.status}
        data-lock={slot.stationType}
        data-glint={glint === undefined ? undefined : 'true'}
        data-result={slot.judgedResult ?? undefined}
        aria-label={name}
        style={{
          left: box.x, top: box.y, width: box.width, height: box.height, zIndex,
          ...(glint === undefined ? {} : { '--glint-delay': `${glint * GLINT_STAGGER_MS}ms` }),
        } as CSSProperties}
        onClick={(event) => onActivate(event.currentTarget)}
        onPointerEnter={() => onHoverChange(true)}
        onPointerLeave={() => onHoverChange(false)}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
      >
        {/* Skipped: a broken seal. Wrong: no seal; its cold tint and the ghost say so. */}
        {slot.status === 'settled' && slot.judgedResult !== 'wrong' ? <SealGraphic broken className="room-screen__broken-seal" /> : null}
      </button>
      {tag === undefined ? null : (
        <span className="station-tag" data-testid="station-tag" data-station={tag.type} data-live="true"
          aria-hidden="true" style={{ left: tag.x, top: tag.y, zIndex, fontSize: tag.fontSize }}>
          {tag.text}
        </span>
      )}
      {slot.status === 'challenged' ? (
        <span
          className="room-screen__challenged room-hotspot__note"
          style={{ left: box.x, top: box.y + box.height, maxWidth: Math.max(box.width, 120), zIndex }}
        >
          {ROOM_PLAY_LABELS.challengedLabel}
        </span>
      ) : null}
    </>
  );
}
