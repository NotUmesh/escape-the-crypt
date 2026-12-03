import fc from 'fast-check';
import { IDBFactory, IDBKeyRange as FakeIDBKeyRange } from 'fake-indexeddb';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { apply } from '@escape-the-crypt/core';
import type { Event, State } from '@escape-the-crypt/core';
import { buildCryptForSample } from '../../features/crypt/sample-sources';
import { createMemoryStore } from '../../features/ingest/notes-store-memory';
import { saveCrypt } from './crypt-repository';
import { importCryptFromText } from './import-crypt';
import { exportTextOf, freshDevice } from './import-test-support';
import { playAccepted } from './persistence-arbitraries';
import type { AcceptedRun } from './persistence-arbitraries';
import { restoreRun } from './restore-run';
import { appendEvent, createRun } from './run-repository';

// final-recall-sigils task 6.3: Property 3 part (e), through the persistence layer over an in-memory
// IndexedDB, and an export then import keeping the recall events in order.
const SETTINGS = { length: 'short', difficulty: 'apprentice', hintAllowance: 3 } as const;

beforeAll(() => {
  vi.stubGlobal('IDBKeyRange', FakeIDBKeyRange);
});

const built = buildCryptForSample('human-heart')();
if (!built.ok) throw new Error('sample');
const sample = built.value;

/** The human-heart -v3 sample played to the door by skipping, then the given recall events (accepted ones kept). */
function runAtDoor(recallEvents: readonly Event[]): AcceptedRun | null {
  // The skip choice, repeated, walks every room and enters the door (found for this sample).
  let run: AcceptedRun | null = null;
  for (let n = 1; n < 40 && run === null; n += 1) {
    const tried = playAccepted(sample.manifest, SETTINGS, Array<number>(n).fill(1));
    if (tried.state.atFinalDoor && tried.state.status !== 'escaped') run = tried;
  }
  if (run === null) return null;
  let state: State = run.state;
  const events = [...run.events];
  for (const event of recallEvents) {
    const r = apply(state, event);
    if (!r.ok) continue;
    state = r.state;
    events.push(event);
  }
  return { ...run, events, state };
}

const recallEventArb: fc.Arbitrary<Event> = fc.oneof(
  fc.tuple(fc.nat(5), fc.nat(5)).map(([s, i]): Event => ({ kind: 'RecallSigilPlaced', sigilId: `sigil-${s}`, slotIndex: i })),
  fc.nat(5).map((slotIndex): Event => ({ kind: 'RecallSigilReturned', slotIndex })),
  fc.constant<Event>({ kind: 'RecallHelpUsed' }),
  fc.constant<Event>({ kind: 'RecallSkipped' }),
);

describe('Property 3 (e): save and resume keep the puzzle state', () => {
  it('finds a door state with a recall for the sample', () => {
    const run = runAtDoor([]);
    expect(run?.state.recall?.word).toBe('HEART');
  });

  /** **Validates: Requirements 8.1, 8.2, 8.6** */
  it('a run written and restored gives the same recall; export then import keeps the recall events in order', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(recallEventArb, { maxLength: 12 }), async (recallEvents) => {
        const run = runAtDoor(recallEvents);
        if (run === null) throw new Error('no door state');
        const factory = new IDBFactory();
        const bundle = { manifest: sample.manifest, content: sample.content };
        expect((await saveCrypt(factory, { bundle, source: 'sample' })).ok).toBe(true);
        expect((await createRun(factory, { runId: 'run-1', manifestId: sample.manifest.manifestId, settings: SETTINGS, createdAt: 1 })).ok).toBe(true);
        for (const event of run.events) expect((await appendEvent(factory, 'run-1', event)).ok).toBe(true);
        const restored = await restoreRun({ factory, notesStore: createMemoryStore() }, 'run-1');
        if (!restored.ok) throw new Error(JSON.stringify(restored));
        expect(restored.value.model.state.recall).toEqual(run.state.recall);

        const text = exportTextOf({
          run,
          chunks: [...sample.chunks.values()],
          source: 'sample',
          crypt: { schemaVersion: 1, manifestId: sample.manifest.manifestId, manifest: sample.manifest, content: sample.content, source: 'sample' },
        });
        const device = freshDevice();
        const imported = await importCryptFromText(device.deps, text);
        if (!imported.ok) throw new Error(JSON.stringify(imported));
        const back = await restoreRun({ factory: device.factory, notesStore: device.notes }, imported.value.runId);
        if (!back.ok) throw new Error(JSON.stringify(back));
        const recallOnly = (events: readonly Event[]) => events.filter((e) => e.kind.startsWith('Recall'));
        expect(recallOnly(back.value.events)).toEqual(recallOnly(run.events));
        expect(back.value.model.state.recall).toEqual(run.state.recall);
      }),
      { numRuns: 15 },
    );
  });
});
