import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FRONT_OF_HOUSE_COPY, GENERATION_COPY, STATIONS_GUIDE_COPY } from '@escape-the-crypt/core';
import type { GenerationState } from '../generate/generation-flow';
import { SAMPLE_BUNDLE } from '../../test-support/sample-bundle';
import { useMount } from '../../test-support/flow-dom';
import { SKIP_GUIDE_KEY } from '../guide/guide-prefs';
import { digCountValues, locksPlacedIn } from './dig-counts';
import { DigScreen } from './dig-screen';

const NOTES = { pieces: 6, words: 412 };
const copy = FRONT_OF_HOUSE_COPY.dig;
const rowsText = (root: ParentNode): string[] =>
  Array.from(root.querySelectorAll('[data-testid="dig-counts"] li')).map((li) => li.textContent ?? '');

describe('dig counts', () => {
  it('shows a number only once its count arrives, and never rejectedByChecks', () => {
    expect(digCountValues(undefined, null)).toEqual({
      conceptsFound: null, questionsDrafted: null, rejectedNotInNotes: null, setAsideByReview: null, locksPlaced: null,
    });
    expect(digCountValues({ conceptsFound: 7, rejectedByChecks: 5, rejectedNotInNotes: 3 }, null)).toEqual({
      conceptsFound: 7, questionsDrafted: null, rejectedNotInNotes: 3, setAsideByReview: null, locksPlaced: null,
    });
    expect(digCountValues({ conceptsFound: 1.5, questionsDrafted: -1 }, null)).toMatchObject({ conceptsFound: null, questionsDrafted: null });
  });

  it('takes Locks placed from the finished crypt: its room lock slots', () => {
    const slots = SAMPLE_BUNDLE.manifest.rooms.reduce((sum, room) => sum + room.lockSlots.length, 0);
    expect(locksPlacedIn(SAMPLE_BUNDLE.manifest)).toBe(slots);
    expect(digCountValues({}, SAMPLE_BUNDLE.manifest).locksPlaced).toBe(slots);
  });
});

describe('DigScreen with the stations guide', () => {
  const mount = useMount();
  const render = (state: GenerationState, onDescend = vi.fn(), onCancel = vi.fn()): void =>
    mount.render(<DigScreen state={state} onCancel={onCancel} onDescend={onDescend} notes={NOTES} announce={() => undefined} now={() => 0} />);

  it('lists the five labels before any count arrives (an older worker), with no numbers', () => {
    render({ status: 'polling', key: 'k', jobId: 'j' });
    expect(rowsText(mount.container)).toEqual([
      copy.counts.conceptsFound, copy.counts.questionsDrafted, copy.counts.rejectedNotInNotes,
      copy.counts.setAsideByReview, copy.counts.locksPlaced,
    ]);
  });

  it('shows each count as it arrives, exactly as labelled', () => {
    render({ status: 'polling', key: 'k', jobId: 'j', counts: { conceptsFound: 7, questionsDrafted: 14, rejectedByChecks: 4, rejectedNotInNotes: 3 } });
    expect(rowsText(mount.container)).toEqual([
      'Concepts found 7', 'Questions drafted 14', 'Rejected: answer not in your notes 3', 'Set aside by blind review', 'Locks placed',
    ]);
  });

  it('keeps the guide during the wait even with the tick set; Begin waits until the crypt is ready', () => {
    localStorage.setItem(SKIP_GUIDE_KEY, '1');
    const onDescend = vi.fn();
    render({ status: 'polling', key: 'k', jobId: 'j' }, onDescend);
    const guide = mount.container.querySelector('[data-testid="stations-guide"]');
    expect(guide).not.toBeNull();
    expect(guide?.textContent).toContain(copy.waiting);
    const begin = Array.from(guide?.querySelectorAll('button') ?? []).find((b) => b.textContent === STATIONS_GUIDE_COPY.begin);
    expect(begin?.getAttribute('aria-disabled')).toBe('true');
    act(() => begin?.click());
    expect(onDescend).not.toHaveBeenCalled();
    // Focus stays on the progress sentence, not the guide heading.
    expect(document.activeElement?.textContent).toBe(GENERATION_COPY.progress);
    localStorage.clear();
  });

  it('turns Begin into Descend when the crypt is ready, with its locks counted, and Cancel still works', () => {
    const onDescend = vi.fn();
    const onCancel = vi.fn();
    render({ status: 'ready', bundle: SAMPLE_BUNDLE, counts: { conceptsFound: 2, questionsDrafted: 4, rejectedByChecks: 0, rejectedNotInNotes: 0, setAsideByReview: 1 } }, onDescend, onCancel);
    const slots = locksPlacedIn(SAMPLE_BUNDLE.manifest);
    expect(rowsText(mount.container).at(-1)).toBe(`Locks placed ${slots}`);
    const descend = Array.from(mount.container.querySelectorAll('button')).find((b) => b.textContent === copy.descend);
    expect(descend).toBeDefined();
    expect(document.activeElement).toBe(descend);
    expect(mount.container.querySelector('.stations-guide__card')?.textContent).toMatch(/rooms?, \d+ locks?$/);
    act(() => descend?.click());
    expect(onDescend).toHaveBeenCalledTimes(1);
    const cancel = Array.from(mount.container.querySelectorAll('button')).find((b) => b.textContent === GENERATION_COPY.cancel);
    act(() => cancel?.click());
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
