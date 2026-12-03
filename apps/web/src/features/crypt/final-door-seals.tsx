import type { ReactNode } from 'react';
import { FINAL_DOOR_STATUS_LABELS } from '@escape-the-crypt/core';
import type { selectFinalDoor } from '@escape-the-crypt/core';
import { sealName } from './accessible-names';
import { HAUNT_COPY } from './haunt-copy';
import { SealBanished, SealGhost } from './seal-haunt';
import type { SealHaunt } from './seal-haunt';
import { SealGraphic } from './seal-graphic';
import type { PlacedSeal } from './seal-layout';
type SealSlot = ReturnType<typeof selectFinalDoor>['slots'][number];
export interface SealListProps {
  readonly slots: readonly SealSlot[];
  /** Seals are controls only while the run is in progress (and the final recall, if any, is done). */
  readonly playing: boolean;
  /** One point per slot, inside the door hotspot. Null draws the plain list (the scene failed). */
  readonly points: readonly PlacedSeal[] | null;
  readonly directory?: string;
  readonly offset?: number;
  /** Seals a ghost has taken over, by slot ID. */
  readonly haunts?: ReadonlyMap<string, SealHaunt>;
  /** Return seals answered right, by slot ID; a title marks one banished just now. */
  readonly spirits?: ReadonlyMap<string, string | undefined>;
  readonly onFocus?: () => void;
  readonly onOpen: (slotId: string, opener: HTMLButtonElement) => void;
}
/** One seal per Final_Door_Slot, in slot order, each with a text label and a name that states its status. */
export function SealList({ slots, playing, points, directory, offset = 0, haunts, spirits, onFocus, onOpen }: SealListProps): ReactNode {
  return (
    <ul
      className={`final-door__seals${points === null ? '' : ' final-door__seals--placed'}`}
      data-testid="final-door-seals"
      onFocus={onFocus}
    >
      {slots.map((slot, index) => {
        const haunt = haunts?.get(slot.slotId);
        const status = sealName(offset + index + 1, slot.status);
        const name = haunt === undefined ? status : `${status}. ${HAUNT_COPY.due(haunt.title)}`;
        const broken = slot.status !== 'open';
        const point = points?.[index];
        const graphic = directory === undefined ? <SealGraphic broken={broken} className="final-door__drawn-seal" />
          : <img alt="" draggable={false} src={`${directory}/seal-${broken ? 'broken' : 'intact'}.webp`} />;
        const size = point?.size === undefined ? undefined : { width: point.size, height: point.size };
        return (
          <li
            key={slot.slotId}
            className={`final-door__seal${point === undefined ? '' : ' final-door__seal--placed'}${point?.labelAbove === true ? ' final-door__seal--above' : ''}`}
            data-status={slot.status}
            data-haunted={haunt === undefined ? undefined : 'true'}
            style={point === undefined ? undefined : { left: point.x, top: point.y }}
          >
            {slot.status === 'open' && playing ? (
              <button
                type="button"
                className={`final-door__seal-button${point === undefined ? ' costume-seal' : ''}`}
                aria-label={name}
                style={size}
                onClick={(event) => onOpen(slot.slotId, event.currentTarget)}
              >
                {graphic}
              </button>
            ) : (
              <span role="img" aria-label={name} style={size} data-inactive={slot.status === 'open' ? 'true' : undefined}>
                {graphic}
              </span>
            )}
            {haunt === undefined ? null : <SealGhost haunt={haunt} />}
            {spirits?.has(slot.slotId) === true
              ? <SealBanished title={spirits.get(slot.slotId)} fresh={spirits.get(slot.slotId) !== undefined} /> : null}
            <span className="final-door__seal-label">{FINAL_DOOR_STATUS_LABELS[slot.status]}
              {haunt === undefined ? null : <span className="final-door__seal-haunted">{HAUNT_COPY.due(haunt.title)}</span>}</span>
          </li>
        );
      })}
    </ul>
  );
}
