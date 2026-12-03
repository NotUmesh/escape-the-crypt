import { describe, expect, it } from 'vitest';
import { BANNED_COPY_PHRASES } from './copy';
import { CRYPT_KEEPER_COPY, FIRST_CHAPTER_TAG_LINE, roomEntryMoment } from './copy-crypt-keeper';

describe('Crypt Keeper copy', () => {
  it('holds every line of the brief\'s captions table, word for word', () => {
    expect(Object.values(CRYPT_KEEPER_COPY)).toEqual([
      'The first chamber. Every station is named on its tag. Every question is from your notes.',
      'Deeper now. The air remembers you.',
      'Fewer scholars reached this room than the one before.',
      'Something followed you. It will ask again.',
      'Another one follows.',
      "Banished. That one won't follow you again.",
      'Left for later. It will wait.',
      'Question withdrawn. The crypt can be wrong too.',
      'The final recall. Spell what this crypt was about.',
      'Every seal is something you were taught.',
      'Daylight. Take what you remembered with you.',
      'Here is what stayed with you, and what will come back.',
    ]);
    expect(FIRST_CHAPTER_TAG_LINE).toBe('Every station is named on its tag.');
  });

  it('picks the first, a later or the last room line', () => {
    expect(roomEntryMoment(0, 3)).toBe('enterFirstRoom');
    expect(roomEntryMoment(1, 3)).toBe('enterLaterRoom');
    expect(roomEntryMoment(2, 3)).toBe('enterLastRoom');
    expect(roomEntryMoment(1, 2)).toBe('enterLastRoom');
    expect(roomEntryMoment(0, 1)).toBe('enterFirstRoom');
  });

  it('uses none of the words the product does not claim', () => {
    for (const line of [...Object.values(CRYPT_KEEPER_COPY), FIRST_CHAPTER_TAG_LINE]) {
      const lower = line.toLowerCase();
      expect(BANNED_COPY_PHRASES.filter((phrase) => lower.includes(phrase.toLowerCase())), line).toEqual([]);
    }
  });
});
