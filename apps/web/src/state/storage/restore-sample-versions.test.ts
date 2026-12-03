import { IDBFactory, IDBKeyRange as FakeIDBKeyRange } from 'fake-indexeddb';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  LEGACY_SAMPLE_MANIFEST_IDS,
  SAMPLE_IDS,
  SAMPLE_MANIFEST_IDS,
  getSampleBuilderForManifestId,
  sampleIdForManifestId,
} from '@escape-the-crypt/core';
import { buildCryptForSample, buildCryptForSampleManifest } from '../../features/crypt/sample-sources';
import { createMemoryStore } from '../../features/ingest/notes-store-memory';
import { saveCrypt } from './crypt-repository';
import { startEventsFor } from './persistence-arbitraries';
import { restoreRun } from './restore-run';
import { appendEvent, createRun } from './run-repository';

// final-recall-sigils task 5.1: what starting a sample does with a crypt record already stored under
// its manifest ID, and the three IDs each sample now resolves.
const SETTINGS = { length: 'short', difficulty: 'apprentice', hintAllowance: 3 } as const;
const WORDS = { 'human-heart': 'HEART', https: 'HTTPS', 'printing-press': 'PRESS' } as const;

beforeAll(() => {
  vi.stubGlobal('IDBKeyRange', FakeIDBKeyRange);
});

function build(manifestId: string) {
  const built = buildCryptForSampleManifest(manifestId)?.();
  if (built?.ok !== true) throw new Error(`sample ${manifestId} did not build`);
  return built.value;
}

describe('a word-less crypt record stored under the sample ID', () => {
  it.each(SAMPLE_IDS)('%s: the same ID with the word would be refused as a conflict, so the word gets a new ID', async (id) => {
    const factory = new IDBFactory();
    const v2 = build(LEGACY_SAMPLE_MANIFEST_IDS[id][1] as string);
    expect(v2.manifest.recallWord).toBeUndefined();
    expect((await saveCrypt(factory, { bundle: { manifest: v2.manifest, content: v2.content }, source: 'sample' })).ok).toBe(true);
    // The finding: saving is not a reuse. A different crypt under a stored ID is refused, which would stop the run saving.
    const withWord = { ...v2.manifest, recallWord: WORDS[id] };
    expect(await saveCrypt(factory, { bundle: { manifest: withWord, content: v2.content }, source: 'sample' }))
      .toEqual({ ok: false, error: { kind: 'manifest-conflict' } });
    // Starting the sample now builds the -v3 crypt, which saves beside the stored one and has the word.
    const started = buildCryptForSample(id)();
    if (!started.ok) throw new Error('sample did not build');
    expect(started.value.manifest.manifestId).toBe(SAMPLE_MANIFEST_IDS[id]);
    expect(started.value.manifest.recallWord).toBe(WORDS[id]);
    const bundle = { manifest: started.value.manifest, content: started.value.content };
    expect((await saveCrypt(factory, { bundle, source: 'sample' })).ok).toBe(true);
  });
});

describe.each(SAMPLE_IDS)('the three %s sample IDs', (id) => {
  const ids = [...LEGACY_SAMPLE_MANIFEST_IDS[id], SAMPLE_MANIFEST_IDS[id]];

  it('resolve to the sample and to the build that made them', () => {
    expect(ids).toEqual([`${id}-sample`, `${id}-sample-v2`, `${id}-sample-v3`]);
    for (const manifestId of ids) {
      expect(sampleIdForManifestId(manifestId)).toBe(id);
      expect(getSampleBuilderForManifestId(manifestId)).not.toBeNull();
      expect(build(manifestId).manifest.manifestId).toBe(manifestId);
    }
    expect(build(ids[0] as string).manifest.recallWord).toBeUndefined();
    expect(build(ids[1] as string).manifest.recallWord).toBeUndefined();
    expect(build(ids[2] as string).manifest.recallWord).toBe(WORDS[id]);
  });

  it.each([0, 1, 2])('a run saved under ID %i restores against its stored manifest', async (index) => {
    const manifestId = ids[index] as string;
    const built = build(manifestId);
    const factory = new IDBFactory();
    expect((await saveCrypt(factory, { bundle: { manifest: built.manifest, content: built.content }, source: 'sample' })).ok).toBe(true);
    expect((await createRun(factory, { runId: 'run-1', manifestId, settings: SETTINGS, createdAt: 1 })).ok).toBe(true);
    for (const event of startEventsFor(built.manifest)) expect((await appendEvent(factory, 'run-1', event)).ok).toBe(true);
    const restored = await restoreRun({ factory, notesStore: createMemoryStore() }, 'run-1');
    if (!restored.ok) throw new Error(JSON.stringify(restored));
    expect(restored.value.crypt.manifestId).toBe(manifestId);
    expect(restored.value.crypt.manifest.recallWord).toBe(index === 2 ? WORDS[id] : undefined);
    expect(restored.value.model.state.recall).toBeNull();
  });
});
