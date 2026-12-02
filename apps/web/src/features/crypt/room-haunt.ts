import type { ReturnSlotState, State } from '@escape-the-crypt/core';
import type { GhostItem } from './ghost-list';
import { returnSlotName } from './accessible-names';
import { HAUNT_COPY } from './haunt-copy';

export interface RoomHaunt {
  readonly title: (id: string) => string;
  readonly ghosts: readonly GhostItem[];
  readonly returns: readonly ReturnSlotState[];
  readonly spirits: readonly { readonly conceptId: string; readonly returnSlotId: string }[];
  readonly source: (conceptId: string) => ReturnSlotState['currentQuestionType'] | undefined;
  readonly activate: (slot: ReturnSlotState, opener: HTMLButtonElement) => void;
  readonly sweep?: string;
  readonly shimmer: boolean;
  readonly arriving: readonly ReturnSlotState[];
  readonly recalled: readonly { readonly returnSlotId: string }[];
}

export function visibleGhosts(ghosts: readonly GhostItem[]): readonly GhostItem[] {
  return [...ghosts.filter((ghost) => ghost.due), ...ghosts.filter((ghost) => !ghost.due)].slice(0, 5);
}

export function originStation(state: State, conceptId: string) {
  const room = state.manifest.rooms.find(({ roomId }) => roomId === state.currentRoomId);
  return room?.lockSlots.find((slot) => slot.conceptId === conceptId)?.stationType;
}

export function hauntReturnName(slot: ReturnSlotState, title?: (id: string) => string): string {
  return title !== undefined && slot.status === 'open' ? HAUNT_COPY.due(title(slot.conceptId))
    : returnSlotName(slot.label === 'review', slot.status);
}

export function focusAfterReturn(title: HTMLElement | null): void {
  const next = title?.closest('.room-screen')?.querySelector<HTMLElement>(
    '.room-screen__lock-button[data-status="open"], .room-screen__return-button[data-status="open"], .room-screen__exits button',
  );
  (next ?? title)?.focus();
}
