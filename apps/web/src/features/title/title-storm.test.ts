import { afterEach, describe, expect, it, vi } from 'vitest';
import { startTitleStorm, STORM_EVENT_MS } from './title-storm';
import type { TitleStormEvent } from './title-storm';

afterEach(() => vi.useRealTimers());

function run(random: () => number, ms: number): { shown: (TitleStormEvent | null)[]; cues: string[] } {
  vi.useFakeTimers();
  const shown: (TitleStormEvent | null)[] = [];
  const cues: string[] = [];
  const stop = startTitleStorm((event) => shown.push(event), (cue) => cues.push(cue), random);
  vi.advanceTimersByTime(ms);
  stop();
  return { shown, cues };
}

describe('title storm', () => {
  it('strikes at 1.5 s with the figure, then thunder-near and the swell', () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const play = vi.fn();
    const stop = startTitleStorm(show, play, () => 0);
    vi.advanceTimersByTime(1_499);
    expect(show).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenLastCalledWith({ figure: true, kind: 'full' });
    vi.advanceTimersByTime(399);
    expect(play).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(play.mock.calls).toEqual([['thunder-near']]);
    vi.advanceTimersByTime(500);
    expect(play.mock.calls).toEqual([['thunder-near'], ['figure-swell']]);
    vi.advanceTimersByTime(STORM_EVENT_MS.full - 900);
    expect(show).toHaveBeenLastCalledWith(null);
    stop();
  });

  it('then waits 5-8 s between events and alternates full and short', () => {
    const early = run(() => 0, 1_500 + 4_999);
    expect(early.shown.filter((event) => event !== null)).toHaveLength(1);
    const late = run(() => 0.9999, 1_500 + 8_000 * 3);
    const events = late.shown.filter((event) => event !== null);
    expect(events.map((event) => event.kind)).toEqual(['full', 'short', 'full', 'short']);
    const exact = run(() => 0, 1_500 + 5_000);
    expect(exact.shown.filter((event) => event !== null)).toHaveLength(2);
  });

  it('uses far thunder without a figure, and never goes more than 2 events without one', () => {
    // 0.9999 never rolls a figure by chance, so only the guarantees show it.
    const { shown, cues } = run(() => 0.9999, 1_500 + 8_000 * 9);
    const events = shown.filter((event) => event !== null);
    expect(events.map((event) => event.figure)).toEqual(
      [true, false, false, true, false, false, true, false, false, true],
    );
    expect(cues.filter((cue) => cue === 'thunder-far').length).toBeGreaterThan(0);
    expect(cues.filter((cue) => cue === 'figure-swell')).toHaveLength(3);
  });

  it('shows the figure on about half the events with a fair random source', () => {
    let seed = 7;
    const random = (): number => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    const events = run(random, 8_000 * 200).shown.filter((event) => event !== null);
    const share = events.filter((event) => event.figure).length / events.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.7);
    let quiet = 0;
    for (const event of events) {
      quiet = event.figure ? 0 : quiet + 1;
      expect(quiet).toBeLessThanOrEqual(2);
    }
  });

  it('cancels the next strike and pending cues when the intro stops', () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const play = vi.fn();
    const stop = startTitleStorm(show, play, () => 0);
    vi.advanceTimersByTime(1_500);
    stop();
    vi.advanceTimersByTime(40_000);
    expect(show.mock.calls).toEqual([[{ figure: true, kind: 'full' }]]);
    expect(play).not.toHaveBeenCalled();
  });
});

