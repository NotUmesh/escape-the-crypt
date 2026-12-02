import { describe, expect, it } from 'vitest';
import { useMount } from '../../test-support/flow-dom';
import { SampleShelf, SAMPLE_SCROLL_SLOTS } from './sample-shelf';
import { playableSamples } from './sample-list';

const scrolls = [{ x: 0.5, y: 0.33, rotate: -4 }, { x: 0.49, y: 0.52, rotate: 3 }, { x: 0.51, y: 0.71, rotate: -2 }];

describe('SampleShelf on the illustrated chest', () => {
  const mount = useMount();

  it('shows one tag per scroll and keeps "Sample crypt" in the name only', () => {
    mount.render(<SampleShelf samples={playableSamples()} onPlay={() => undefined} scrolls={scrolls} />);
    const buttons = [...mount.container.querySelectorAll('button')];
    expect(buttons.map((b) => b.querySelector('.sample-shelf__tag')?.textContent)).toEqual([
      'The human heart · Short', 'How HTTPS keeps a connection private · Standard', 'The printing press · Long',
    ]);
    expect(mount.container.querySelectorAll('.sample-shelf__label')).toHaveLength(0);
    for (const button of buttons) {
      const visible = [...button.children].filter((child) => !child.classList.contains('sample-shelf__hidden'));
      expect(visible.map((child) => child.className)).toEqual(['sample-shelf__tag']);
      expect(button.querySelector('.sample-shelf__hidden')?.textContent).toMatch(/^Enter the crypt: .+ Sample crypt$/);
    }
  });

  it('places each scroll in its fixed slot and keeps the scene rotation', () => {
    mount.render(<SampleShelf samples={playableSamples()} onPlay={() => undefined} scrolls={scrolls} />);
    const items = [...mount.container.querySelectorAll('li')];
    expect(items.map((li) => [li.style.left, li.style.top])).toEqual(SAMPLE_SCROLL_SLOTS.map(({ x, y }) => [`${x * 100}%`, `${y * 100}%`]));
    expect(items[0]?.style.rotate).toBe('-4deg');
  });
});