/**
 * The Crypt Keeper's lines: fixed captions for set moments, never generated and never voiced. Shown
 * as a short typed line in a stone strip and read through the polite live region. Every line is in
 * the brief's captions table (docs/briefs/final-steps-dec2.md).
 */
export const CRYPT_KEEPER_COPY = {
  enterFirstRoom: 'The first chamber. Every station is named on its tag. Every question is from your notes.',
  enterLaterRoom: 'Deeper now. The air remembers you.',
  enterLastRoom: 'Fewer scholars reached this room than the one before.',
  firstWrong: 'Something followed you. It will ask again.',
  laterWrong: 'Another one follows.',
  ghostBanished: "Banished. That one won't follow you again.",
  skip: 'Left for later. It will wait.',
  challenge: 'Question withdrawn. The crypt can be wrong too.',
  finalDoor: 'The final recall. Spell what this crypt was about.',
  seals: 'Every seal is something you were taught.',
  escape: 'Daylight. Take what you remembered with you.',
  autopsy: 'Here is what stayed with you, and what will come back.',
} as const;

export type CryptKeeperMoment = keyof typeof CRYPT_KEEPER_COPY;

/** The extra line on the first chapter card. */
export const FIRST_CHAPTER_TAG_LINE = 'Every station is named on its tag.';

/** Which entry line a room gets, by its 0-based index and the crypt's room count. */
export function roomEntryMoment(roomIndex: number, roomCount: number): CryptKeeperMoment {
  if (roomIndex <= 0) return 'enterFirstRoom';
  return roomIndex >= roomCount - 1 ? 'enterLastRoom' : 'enterLaterRoom';
}
