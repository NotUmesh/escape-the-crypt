import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LETTER_COPY, STATIONS_GUIDE_COPY, STATION_COPY, STATION_ORDER } from '@escape-the-crypt/core';
import { useMount } from '../../test-support/flow-dom';
import { LetterSpread } from './letter-spread';
import { StationsGuide } from './stations-guide';

describe('StationsGuide', () => {
  const mount = useMount();

  it('shows the six stations with their names, what they ask and their lore, in every mode', () => {
    for (const mode of ['letter', 'menu', 'before-descent'] as const) {
      mount.render(<StationsGuide mode={mode} />);
      const items = Array.from(mount.container.querySelectorAll('li[data-station]'));
      expect(items.map((item) => item.querySelector('h3')?.textContent)).toEqual(STATION_ORDER.map((type) => STATION_COPY[type].name));
      expect(items[0]?.textContent).toContain(STATION_COPY['rune-cipher'].asks);
      expect(items[0]?.textContent).toContain(STATION_COPY['rune-cipher'].lore);
    }
  });

  it('dims the stations a crypt does not use, in words as well as looks, only before a descent', () => {
    mount.render(<StationsGuide mode="before-descent" usedTypes={['rune-cipher', 'seance-board']} cardLine="Card" />);
    expect(mount.container.querySelectorAll('.stations-guide__station--dim')).toHaveLength(4);
    expect(mount.container.querySelectorAll('.stations-guide__sealed')).toHaveLength(4);
    mount.render(<StationsGuide mode="menu" usedTypes={['rune-cipher']} />);
    expect(mount.container.querySelectorAll('.stations-guide__station--dim')).toHaveLength(0);
  });

  it('puts focus on the heading, except in the letter, which has its own title', () => {
    mount.render(<StationsGuide mode="menu" />);
    expect(document.activeElement).toBe(mount.container.querySelector('h2'));
    mount.render(null);
    (document.activeElement as HTMLElement | null)?.blur();
    mount.render(<StationsGuide mode="letter" />);
    expect(document.activeElement).not.toBe(mount.container.querySelector('h2'));
  });

  it('has Begin and the tick only before a descent, and saves the tick', () => {
    localStorage.clear();
    const begin = vi.fn();
    mount.render(<StationsGuide mode="before-descent" onBegin={begin} />);
    expect(mount.container.querySelector('h2')?.textContent).toBe(STATIONS_GUIDE_COPY.beforeDescent);
    const tick = mount.container.querySelector<HTMLInputElement>('.stations-guide__tick input');
    expect(tick?.parentElement?.textContent).toBe(STATIONS_GUIDE_COPY.skipTick);
    act(() => tick?.click());
    expect(localStorage.getItem('escape-the-crypt:skip-stations-guide')).toBe('1');
    act(() => [...mount.container.querySelectorAll('button')].find((b) => b.textContent === STATIONS_GUIDE_COPY.begin)?.click());
    expect(begin).toHaveBeenCalledTimes(1);
    mount.render(<StationsGuide mode="menu" />);
    expect(mount.container.querySelector('.stations-guide__tick')).toBeNull();
    localStorage.clear();
  });

  it('draws a stand-in when a station picture is missing', () => {
    mount.render(<StationsGuide mode="menu" />);
    const image = mount.container.querySelector('img');
    act(() => { image?.dispatchEvent(new Event('error')); });
    expect(mount.container.querySelector('.stations-guide__art--drawn')).not.toBeNull();
  });
});

describe('LetterSpread', () => {
  const mount = useMount();

  it('has the note, three lore lines, three how-it-works lines and the guide, and folds', () => {
    const fold = vi.fn();
    mount.render(<LetterSpread onFold={fold} />);
    const text = mount.container.textContent ?? '';
    for (const line of [...LETTER_COPY.lore, ...LETTER_COPY.how, LETTER_COPY.note]) expect(text).toContain(line);
    expect(mount.container.querySelectorAll('[data-station]')).toHaveLength(6);
    expect(document.activeElement?.textContent).toBe(LETTER_COPY.heading);
    act(() => [...mount.container.querySelectorAll('button')].find((b) => b.textContent === LETTER_COPY.fold)?.click());
    expect(fold).toHaveBeenCalledTimes(1);
  });

  it('folds on Escape', () => {
    const fold = vi.fn();
    mount.render(<LetterSpread onFold={fold} />);
    act(() => { mount.container.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true })); });
    expect(fold).toHaveBeenCalledTimes(1);
  });
});