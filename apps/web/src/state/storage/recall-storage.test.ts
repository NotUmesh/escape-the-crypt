import { describe, expect, it } from 'vitest';
import type { Event } from '@escape-the-crypt/core';
import { SAMPLE_BUNDLE } from '../../test-support/sample-bundle';
import { eventGuard } from './event-guard';
import { parseCryptRecord, parseEventRow } from './records';

// final-recall-sigils task 6.1: the storage boundary takes the optional word and the four events,
// with no schemaVersion change, and refuses a malformed recall row like any malformed event.
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const record = (manifest: object) => clone({
  schemaVersion: 1,
  manifestId: SAMPLE_BUNDLE.manifest.manifestId,
  manifest,
  content: SAMPLE_BUNDLE.content,
  source: 'sample',
});
const row = (event: unknown) => clone({ schemaVersion: 1, runId: 'run-1', seq: 4, event });

describe('crypt records and the recall word', () => {
  it('reads a record without the word, as before', () => {
    const parsed = parseCryptRecord(record(SAMPLE_BUNDLE.manifest));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect('recallWord' in parsed.value.manifest).toBe(false);
  });
  it('reads a record with the word and keeps it, at schemaVersion 1', () => {
    const parsed = parseCryptRecord(record({ ...SAMPLE_BUNDLE.manifest, recallWord: 'HEART' }));
    expect(parsed.ok && parsed.value.manifest.recallWord).toBe('HEART');
    expect(parsed.ok && parsed.value.schemaVersion).toBe(1);
  });
  it('refuses a record with a malformed word', () => {
    for (const recallWord of ['heart', 'HE', 'HEART!', null]) {
      expect(parseCryptRecord(record({ ...SAMPLE_BUNDLE.manifest, recallWord })).ok).toBe(false);
    }
  });
});

describe('event rows of the recall', () => {
  const good: readonly Event[] = [
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-2', slotIndex: 0 },
    { kind: 'RecallSigilReturned', slotIndex: 1 },
    { kind: 'RecallHelpUsed' },
    { kind: 'RecallSkipped' },
  ];
  it.each(good.map((e) => [e.kind, e] as const))('stores and reads %s', (_kind, event) => {
    expect(parseEventRow(row(event), eventGuard)).toEqual({ ok: true, value: { schemaVersion: 1, runId: 'run-1', seq: 4, event } });
  });
  it.each([
    { kind: 'RecallSigilPlaced', slotIndex: 0 },
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: -1 },
    { kind: 'RecallSigilPlaced', sigilId: 'sigil-0', slotIndex: 0.5 },
    { kind: 'RecallSigilReturned', slotIndex: '1' },
    { kind: 'RecallSigilReturned' },
  ])('refuses %o like any malformed event', (event) => {
    expect(parseEventRow(row(event), eventGuard)).toEqual({ ok: false, error: { kind: 'record-unreadable' } });
  });
});
