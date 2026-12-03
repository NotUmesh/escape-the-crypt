import { IDBKeyRange as FakeIDBKeyRange } from 'fake-indexeddb';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sealsActive } from '@escape-the-crypt/core';
import preRecall from './fixtures/pre-recall-export.json';
import { importCryptFromText } from './import-crypt';
import { freshDevice } from './import-test-support';
import { restoreRun } from './restore-run';

// final-recall-sigils task 6.2: an export written before the final recall (a human-heart -v2 run at
// the final door: no recallWord, no recall events) still imports and replays, with no puzzle.
beforeAll(() => {
  vi.stubGlobal('IDBKeyRange', FakeIDBKeyRange);
});

describe('an export from before the final recall', () => {
  const file = preRecall as { manifest: Record<string, unknown>; events: { kind: string }[] };

  it('has no word and no recall event', () => {
    expect('recallWord' in file.manifest).toBe(false);
    expect(file.events.some((e) => e.kind.startsWith('Recall'))).toBe(false);
    expect(file.events.some((e) => e.kind === 'FinalDoorEntered')).toBe(true);
  });

  it('imports, restores at the door with recall null, and the seals are active', async () => {
    const device = freshDevice();
    const imported = await importCryptFromText(device.deps, JSON.stringify(preRecall));
    if (!imported.ok) throw new Error(JSON.stringify(imported));
    expect(imported.value.manifestId).toBe('human-heart-sample-v2');
    const restored = await restoreRun({ factory: device.factory, notesStore: device.notes }, imported.value.runId);
    if (!restored.ok) throw new Error(JSON.stringify(restored));
    const { state } = restored.value.model;
    expect(state.atFinalDoor).toBe(true);
    expect(state.recall).toBeNull();
    expect(sealsActive(state)).toBe(true);
  });
});
