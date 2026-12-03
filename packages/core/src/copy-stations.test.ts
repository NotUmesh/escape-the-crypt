import { describe, expect, it } from 'vitest';
import { BANNED_COPY_PHRASES } from './copy';
import {
  BRING_NOTES_COPY,
  EXAMPLE_NOTES,
  LETTER_COPY,
  STATIONS_GUIDE_COPY,
  STATION_COPY,
  STATION_TAG_COPY,
  STATION_ORDER,
  sampleCardLine,
  sampleScrollTag,
} from './copy-stations';
import { LOCK_TYPES } from './types';

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value !== null && typeof value === 'object') for (const v of Object.values(value)) strings(v, out);
  return out;
}

describe('station copy', () => {
  it('names every lock type once, in the order of the brief', () => {
    expect([...STATION_ORDER].sort()).toEqual([...LOCK_TYPES].sort());
    expect(STATION_ORDER.map((type) => STATION_COPY[type].name)).toEqual([
      'The Rune Tablet',
      'The S\u00e9ance Board',
      'The Ossuary Shelf',
      'The Binding Loom',
      'The Cursed Reliquary',
      'The Vault Dial',
    ]);
  });

  it('writes the sample card and the scroll tag as the brief shows them', () => {
    expect(sampleCardLine('The human heart', 'Short', 2, 6)).toBe('The human heart \u00b7 Short \u00b7 2 rooms, 6 locks');
    expect(sampleCardLine('Crypt from your notes', null, 1, 1)).toBe('Crypt from your notes \u00b7 1 room, 1 lock');
    expect(sampleScrollTag('The human heart', 'Short')).toBe('The human heart \u00b7 Short');
  });

  it('keeps the example notes near 200 words', () => {
    const words = EXAMPLE_NOTES.split(/\s+/).length;
    expect(words).toBeGreaterThan(170);
    expect(words).toBeLessThan(230);
  });

  it('uses none of the words the product does not claim', () => {
    const all = [
      ...strings(STATION_COPY), ...strings(STATIONS_GUIDE_COPY), ...strings(LETTER_COPY),
      ...strings(BRING_NOTES_COPY), ...strings(STATION_TAG_COPY), EXAMPLE_NOTES,
    ];
    for (const text of all) {
      const lower = text.toLowerCase();
      expect(BANNED_COPY_PHRASES.filter((phrase) => lower.includes(phrase.toLowerCase())), text).toEqual([]);
    }
  });
});
