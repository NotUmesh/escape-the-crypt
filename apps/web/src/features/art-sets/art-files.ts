import type { LockType } from '@escape-the-crypt/core';
import { DESK_TOP_PROPS } from './scene-parsers';
import type { DeskTopScene, RoomArtScene } from './scene-parsers';

const desktopFiles = (names: readonly string[]): string[] =>
  ['background.webp', 'background@2x.webp', ...names].map((name) => `desktop/${name}`);

export const deskTopFiles = ({ desktop }: DeskTopScene): string[] => desktopFiles([
  ...DESK_TOP_PROPS.flatMap((id) => [`prop-${id}.webp`, `prop-${id}-shadow.webp`]),
  ...(desktop.bookPages === undefined ? [] : ['book-open.webp']),
  ...(desktop.sampleScrolls === undefined ? [] : ['chest-open.webp', 'scroll-sample.webp']),
  ...(desktop.letterPage === undefined ? [] : ['letter-open.webp']),
]);

export const finalDoorFiles = (): string[] => desktopFiles([
  'seal-intact.webp', 'seal-broken.webp',
]);

export function roomFiles({ desktop }: RoomArtScene): string[] {
  const names = ['foreground.webp', 'door-closed.webp', 'door-open.webp', 'light-door.webp'];
  for (const lock of Object.keys(desktop.locks)) {
    names.push(`light-${lock}.webp`, ...['', '-hover', '-solved', '-solved-hover'].map((state) => `lock-${lock}${state}.webp`));
  }
  return desktopFiles(names);
}

export type RoomArtSetName = `rooms/${'burial-chamber' | 'library-of-bones' | 'sunken-chapel' | 'crypt-hall'}`;

// These optional layers are probed independently: neither is required by scene.json.
export const sealedLockUrl = (room: RoomArtSetName, lock: LockType): string =>
  `/art/${room}/desktop/lock-${lock}-sealed.webp`;
export const doorChainsUrl = (room: RoomArtSetName): string =>
  `/art/${room}/desktop/door-chains.webp`;
