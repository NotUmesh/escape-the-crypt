import { describe, expect, it } from 'vitest';
import { FRONT_OF_HOUSE_COPY, SAMPLE_MANIFEST_IDS } from '@escape-the-crypt/core';
import { bookLabel } from './shelf-entry';

describe('a saved sample on the shelf', () => {
  it('is named by its own title as well as "Sample crypt", so two samples can be told apart', () => {
    const entry = { manifestId: SAMPLE_MANIFEST_IDS['human-heart'], runId: 'r', status: 'escaped', createdAt: 0, source: 'sample', roomCount: 2 } as const;
    expect(bookLabel(entry).title).toBe(`The human heart · ${FRONT_OF_HOUSE_COPY.book.sample}`);
  });
  it('keeps the plain label for a sample this build does not know, and for crypts from notes', () => {
    expect(bookLabel({ manifestId: 'gone', runId: null, status: 'left', createdAt: 0, source: 'sample', roomCount: 1 }).title).toBe(FRONT_OF_HOUSE_COPY.book.sample);
    expect(bookLabel({ manifestId: 'x', runId: null, status: 'left', createdAt: 0, source: 'generated', roomCount: 1 }).title).toBe(FRONT_OF_HOUSE_COPY.book.fromNotes);
  });
});
