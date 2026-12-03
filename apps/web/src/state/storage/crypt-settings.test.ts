import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { runSettingsFor } from '@escape-the-crypt/core';
import { SAMPLE_BUNDLE } from '../../test-support/sample-bundle';
import { loadCrypt, saveCrypt } from './crypt-repository';

const manifestId = SAMPLE_BUNDLE.manifest.manifestId;

describe('the chosen length and difficulty on a crypt record', () => {
  it('are kept as optional fields and read back', async () => {
    const factory = new IDBFactory();
    expect((await saveCrypt(factory, { bundle: SAMPLE_BUNDLE, source: 'generated', documentDigest: 'd', settings: runSettingsFor('standard', 'lich') })).ok).toBe(true);
    const loaded = await loadCrypt(factory, manifestId);
    expect(loaded.ok && [loaded.value.length, loaded.value.difficulty, loaded.value.schemaVersion]).toEqual(['standard', 'lich', 1]);
  });

  it('are absent on an older record, which still loads', async () => {
    const factory = new IDBFactory();
    expect((await saveCrypt(factory, { bundle: SAMPLE_BUNDLE, source: 'generated', documentDigest: 'd' })).ok).toBe(true);
    const loaded = await loadCrypt(factory, manifestId);
    expect(loaded.ok && 'difficulty' in loaded.value).toBe(false);
  });

  it('do not make a second save of the same crypt a conflict, and the first record is kept', async () => {
    const factory = new IDBFactory();
    expect((await saveCrypt(factory, { bundle: SAMPLE_BUNDLE, source: 'generated', documentDigest: 'd' })).ok).toBe(true);
    expect((await saveCrypt(factory, { bundle: SAMPLE_BUNDLE, source: 'generated', documentDigest: 'd', settings: runSettingsFor('short', 'lich') })).ok).toBe(true);
    const loaded = await loadCrypt(factory, manifestId);
    expect(loaded.ok && loaded.value.difficulty).toBeUndefined();
    // A different crypt under the same ID is still refused.
    const other = await saveCrypt(factory, { bundle: SAMPLE_BUNDLE, source: 'sample' });
    expect(other).toEqual({ ok: false, error: { kind: 'manifest-conflict' } });
  });
});