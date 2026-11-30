import { afterEach, describe, expect, it, vi } from 'vitest';
import { startTitleStorm } from './title-storm';

afterEach(() => vi.useRealTimers());

describe('title storm', () => {
  it('starts on randomized 10–20s intervals, with near thunder for a figure and far thunder otherwise', () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const play = vi.fn();
    const samples = [0, 0.32, 0, 0.9999, 0.34, 0.9999];
    const stop = startTitleStorm(show, play, () => samples.shift() ?? 0);

    vi.advanceTimersByTime(9_999);
    expect(show).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenLastCalledWith({ figure: true });
    vi.advanceTimersByTime(900);
    expect(play.mock.calls).toEqual([['figure-swell']]);
    vi.advanceTimersByTime(100);
    expect(play).toHaveBeenLastCalledWith('thunder-near');
    vi.advanceTimersByTime(2_000);
    expect(show).toHaveBeenLastCalledWith(null);

    vi.advanceTimersByTime(16_998);
    expect(show).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenLastCalledWith({ figure: false });
    vi.advanceTimersByTime(2_598);
    expect(play).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1);
    expect(play).toHaveBeenLastCalledWith('thunder-far');
    stop();
  });

  it('cancels the next strike and pending cues when the intro stops', () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const play = vi.fn();
    const stop = startTitleStorm(show, play, () => 0);
    vi.advanceTimersByTime(10_000);
    stop();
    vi.advanceTimersByTime(40_000);
    expect(show.mock.calls).toEqual([[{ figure: true }]]);
    expect(play).not.toHaveBeenCalled();
  });
});
