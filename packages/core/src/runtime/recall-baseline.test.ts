import { describe, expect, it } from 'vitest';
import pinned from '../test-support/recall-baseline-states.json';
import { baselineLogs, replayBaseline, withoutRecall } from '../test-support/recall-baseline-logs';
import type { Event } from '../types';

/**
 * Task 1.1 of final-recall-sigils: five logs and the states the reducer gave for them before the
 * final recall existed. The pinned states never change; only the added `recall` field is stripped.
 */
interface PinnedLog {
  readonly name: string;
  readonly manifestId: string;
  readonly events: readonly Event[];
  readonly state: Record<string, unknown>;
}

describe('pre-change baseline', () => {
  const logs = baselineLogs();
  const records = pinned as unknown as readonly PinnedLog[];

  it('pins five logs, one of them escaped', () => {
    expect(records).toHaveLength(5);
    expect(records.filter((r) => r.state['status'] === 'escaped').length).toBeGreaterThanOrEqual(1);
  });

  it.each(records.map((r, i) => [r.name, i] as const))('%s replays to the pinned state', (_name, index) => {
    const record = records[index] as PinnedLog;
    const log = logs[index];
    if (log === undefined) throw new Error('missing baseline log');
    expect(log.manifest.manifestId).toBe(record.manifestId);
    const state = replayBaseline({ ...log, events: record.events });
    expect(withoutRecall(JSON.parse(JSON.stringify(state)) as object)).toEqual(withoutRecall(record.state));
  });
});
