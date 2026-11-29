import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { useMount } from '../../test-support/flow-dom';
import { DigScreen } from './dig-screen';

vi.mock('../motion-art', () => ({
  motionSources: () => ['stairs-loop.webm'],
  hasMotionPoster: () => true,
}));

describe('generation with shipped stairs media', () => {
  const mount = useMount();
  const video = () => mount.container.querySelector('video');
  const poster = () => mount.container.querySelector('img');
  const button = (label: string) => Array.from(mount.container.querySelectorAll('button'))
    .find((element) => element.textContent === label);

  afterEach(() => vi.unstubAllGlobals());

  function render(reduced: boolean): void {
    vi.stubGlobal('matchMedia', () => ({
      matches: reduced,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    mount.render(<DigScreen state={{ status: 'polling', key: 'k', jobId: 'job-1' }} notes={{ pieces: 2, words: 40 }}
      announce={() => undefined} onCancel={() => undefined} />);
  }

  it('uses the poster without mounting the clip under reduced motion', () => {
    render(true);
    expect(poster()?.getAttribute('src')).toMatch(/\/stairs-loop-poster\.webp$/);
    expect(video()).toBeNull();
    expect(button(FRONT_OF_HOUSE_COPY.motion.stop)).toBeUndefined();
  });

  it('keeps the poster when motion is stopped or fails', () => {
    render(false);
    expect(video()?.loop).toBe(true);
    act(() => button(FRONT_OF_HOUSE_COPY.motion.stop)?.click());
    expect(video()).toBeNull();
    expect(poster()).not.toBeNull();
    act(() => button(FRONT_OF_HOUSE_COPY.motion.play)?.click());
    expect(video()).not.toBeNull();
    act(() => video()?.dispatchEvent(new Event('error')));
    expect(video()).toBeNull();
    expect(poster()).not.toBeNull();
    expect(button(FRONT_OF_HOUSE_COPY.motion.stop)).toBeUndefined();
  });
});
