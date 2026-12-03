import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildManifest } from '../test-support/manifest-fixture';
import { recallEventArb, recallWordArb } from '../test-support/recall-arbitraries';
import { playToDoor } from '../test-support/recall-door';
import type { StationMove } from '../test-support/recall-door';
import { SETTINGS } from '../test-support/run-settings';
import type { Event } from '../types';
import { apply } from './apply';
import { isEvent } from './event-guard';
import { initial } from './initial';
import type { CryptManifest } from './manifest-types';
import type { State } from './state-types';

const caseArb = fc.record({
  word: recallWordArb,
  rooms: fc.integer({ min: 1, max: 3 }),
  moves: fc.array(fc.constantFrom<StationMove>('right', 'wrong', 'skip', 'challenge'), { maxLength: 12 }),
  recallEvents: fc.array(recallEventArb, { maxLength: 30 }),
});

/** A whole log: play to the door, then recall events; only accepted events are kept, as the binding keeps them. */
function logOf(c: { word: string; rooms: number; moves: StationMove[]; recallEvents: Event[] }): { manifest: CryptManifest; log: Event[] } {
  const manifest = buildManifest({ rooms: c.rooms, conceptsPerRoom: 3, recallWord: c.word });
  const door = playToDoor(manifest, c.moves);
  let state = door.state;
  const log = [...door.events];
  for (const event of c.recallEvents) {
    const r = apply(state, event);
    if (!r.ok) continue;
    state = r.state;
    log.push(event);
  }
  return { manifest, log };
}

function fold(manifest: CryptManifest, log: readonly Event[]): State {
  return log.reduce((s, e) => {
    const r = apply(s, e);
    if (!r.ok) throw new Error(`${e.kind} rejected on replay: ${r.error.kind}`);
    return r.state;
  }, initial(manifest, SETTINGS));
}

const isPlain = (value: unknown): boolean => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isPlain);
  if (typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return (proto === Object.prototype || proto === null) && Object.values(value).every(isPlain);
};

describe('Property 3: Save and resume keep the puzzle state', () => {
  /** **Validates: Requirements 6.2, 6.13, 8.1, 8.2, 8.3, 8.4** */
  it('replays, survives leave and resume anywhere, and round-trips through JSON', () => {
    let sawRecall = false;
    fc.assert(
      fc.property(caseArb, fc.nat(), (c, cut) => {
        const { manifest, log } = logOf(c);
        const whole = fold(manifest, log);
        // (a) reduce over the log equals applying it one event at a time, saving after each.
        let saved: State = initial(manifest, SETTINGS);
        for (const event of log) {
          const r = apply(JSON.parse(JSON.stringify(saved)) as State, JSON.parse(JSON.stringify(event)) as Event);
          if (!r.ok) throw new Error('step replay');
          saved = r.state;
        }
        expect(saved.recall).toEqual(whole.recall);
        // (b) a leave and a resume anywhere after the start leave the recall as it was.
        const at = 1 + (cut % log.length);
        const withLeave = [...log.slice(0, at), { kind: 'RunLeft' } as Event, { kind: 'RunResumed' } as Event, ...log.slice(at)];
        expect(fold(manifest, withLeave).recall).toEqual(whole.recall);
        // (c) the state is plain JSON and its recall survives a round trip.
        expect(isPlain(whole)).toBe(true);
        expect((JSON.parse(JSON.stringify(whole)) as State).recall).toEqual(whole.recall);
        // (d) every event survives JSON and passes the guard.
        for (const event of log) {
          const copy: unknown = JSON.parse(JSON.stringify(event));
          expect(copy).toEqual(event);
          expect(isEvent(copy)).toBe(true);
        }
        sawRecall ||= whole.recall !== null && log.some((e) => e.kind.startsWith('Recall'));
      }),
      { numRuns: 150 },
    );
    expect(sawRecall).toBe(true);
  });
});
