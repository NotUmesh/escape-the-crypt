import { afterEach, describe, expect, it } from 'vitest';
import { saveTitle } from './crypt-titles';
import { FRONT_OF_HOUSE_COPY, SAMPLE_MANIFEST_IDS } from '@escape-the-crypt/core';
import { bookLabel } from './shelf-entry';

describe('a saved sample on the shelf', () => {
  it('is named by its own title as well as "Sample crypt", so two samples can be told apart', () => {
    const entry = { manifestId: SAMPLE_MANIFEST_IDS['human-heart'], runId: 'r', status: 'escaped', createdAt: 0, source: 'sample', roomCount: 2 } as const;
    expect(bookLabel(entry).title).toBe(`The human heart · ${FRONT_OF_HOUSE_COPY.book.sample}`);
  });
  it('keeps the plain label for a sample this build does not know', () => {
    expect(bookLabel({ manifestId: 'gone', runId: null, status: 'left', createdAt: 0, source: 'sample', roomCount: 1 }).title).toBe(FRONT_OF_HOUSE_COPY.book.sample);
  });
});

describe('a crypt from notes on the shelf', () => {
  afterEach(() => globalThis.localStorage.clear());
  const notes = (manifestId: string, createdAt: number) =>
    ({ manifestId, runId: null, status: 'left', createdAt, source: 'generated', roomCount: 1 }) as const;

  it('is numbered oldest first by default, skipping samples', () => {
    const sample = { manifestId: 's', runId: null, status: 'left', createdAt: 1, source: 'sample', roomCount: 1 } as const;
    const shelf = [notes('new', 30), sample, notes('old', 10)];
    expect(bookLabel(notes('old', 10), shelf).title).toBe(FRONT_OF_HOUSE_COPY.book.notesTitle(1));
    expect(bookLabel(notes('new', 30), shelf).title).toBe(FRONT_OF_HOUSE_COPY.book.notesTitle(2));
  });

  it('shows the title the learner saved, and the default again when it is cleared', () => {
    expect(saveTitle('x', '  Cell biology  ')).toBe(true);
    expect(bookLabel(notes('x', 0)).title).toBe('Cell biology');
    saveTitle('x', '');
    expect(bookLabel(notes('x', 0)).title).toBe(FRONT_OF_HOUSE_COPY.book.notesTitle(1));
  });
});
