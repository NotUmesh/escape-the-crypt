import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { chunkDocument, makeNotesRecord } from '@escape-the-crypt/core';
import { createMemoryStore } from '../ingest/notes-store-memory';
import { SAMPLE_BUNDLE, SAMPLE_NOTES_TEXT } from '../../test-support/sample-bundle';
import { saveCrypt } from '../../state/storage/crypt-repository';
import { listShelf } from '../../state/storage/shelf-repository';
import { freshFailureText, loadFreshCrypt } from './fresh-crypt-entry';

const notesRecord = makeNotesRecord(chunkDocument({ sourceType: 'paste', text: SAMPLE_NOTES_TEXT, originalText: SAMPLE_NOTES_TEXT }));
const manifestId = SAMPLE_BUNDLE.manifest.manifestId;

async function savedCrypt() {
  const factory = new IDBFactory();
  const saved = await saveCrypt(factory, { bundle: SAMPLE_BUNDLE, source: 'generated', documentDigest: notesRecord.documentDigest });
  expect(saved.ok).toBe(true);
  return factory;
}

describe('a generated crypt saved before its first run', () => {
  it('is on the shelf with no run', async () => {
    const factory = await savedCrypt();
    const shelf = await listShelf(factory);
    expect(shelf.ok && shelf.value.map((entry) => [entry.manifestId, entry.runId, entry.source])).toEqual([[manifestId, null, 'generated']]);
  });

  it('loads with its citations rebuilt from the notes on this device', async () => {
    const factory = await savedCrypt();
    const notesStore = createMemoryStore();
    await notesStore.save(notesRecord);
    const loaded = await loadFreshCrypt({ factory, notesStore }, manifestId);
    if (!loaded.ok) throw new Error(`not loaded: ${loaded.kind}`);
    expect(loaded.value.manifest).toEqual(SAMPLE_BUNDLE.manifest);
    expect(loaded.value.source).toBe('notes');
    expect(loaded.value.documentDigest).toBe(notesRecord.documentDigest);
    expect(loaded.value.chunks.size).toBeGreaterThan(0);
  });

  it('says plainly when its notes are gone, without offering a run that does not exist', async () => {
    const factory = await savedCrypt();
    const loaded = await loadFreshCrypt({ factory, notesStore: createMemoryStore() }, manifestId);
    expect(loaded).toEqual({ ok: false, kind: 'notes-unavailable' });
    expect(freshFailureText('notes-unavailable')).not.toMatch(/start again/i);
  });
});
