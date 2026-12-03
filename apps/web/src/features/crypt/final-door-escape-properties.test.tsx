import fc from 'fast-check';
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { RECALL_COPY } from '@escape-the-crypt/core';
import type { State } from '@escape-the-crypt/core';
import { DoorHarness, newProbe } from '../../test-support/door-harness';
import { useMount } from '../../test-support/flow-dom';
import { flushScene } from '../../test-support/scene-fixtures';
import { recallStateArb } from './recall-state-arbitrary';

/** In the Tab order: a native, enabled button, no negative tabindex, nothing hidden or inert around it. */
function reachable(button: HTMLButtonElement): boolean {
  return !button.disabled && button.tabIndex >= 0 && button.closest('[hidden], [inert], [aria-hidden="true"]') === null;
}
const seals = (root: ParentNode): HTMLButtonElement[] => Array.from(root.querySelectorAll<HTMLButtonElement>('.final-door__seal-button'));
const skipButton = (root: ParentNode): HTMLButtonElement | undefined =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent === RECALL_COPY.skip);

/** A browser activates a native button on Enter and on Space unless a handler prevents it; so does this. */
function press(button: HTMLButtonElement, key: 'Enter' | ' '): void {
  act(() => {
    const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    if (button.dispatchEvent(down)) button.click();
  });
}

describe('Property 6: The rendered final door always offers a way out', () => {
  const mount = useMount();

  let run = 0;
  async function render(state: State) {
    const probe = newProbe(state);
    run += 1;
    mount.render(<DoorHarness key={run} start={state} probe={probe} />);
    await flushScene();
    return probe;
  }

  /** **Validates: Requirements 1.3, 1.7, 9.2** */
  it('has active seals, or a reachable "Skip the recall" that wakes them by click, Enter or Space', async () => {
    let sawPending = 0;
    let sawResolved = 0;
    await fc.assert(
      fc.asyncProperty(recallStateArb, fc.constantFrom<'click' | 'Enter' | ' '>('click', 'Enter', ' '), async (state, how) => {
        const probe = await render(state);
        const root = mount.container;
        const recall = state.recall;
        if (recall === null || recall.status !== 'pending') {
          if (recall !== null) sawResolved += 1;
          expect(skipButton(root)).toBeUndefined();
          expect(seals(root).length).toBeGreaterThan(0);
          expect(seals(root).every(reachable)).toBe(true);
          return;
        }
        sawPending += 1;
        expect(seals(root)).toHaveLength(0);
        const skip = skipButton(root);
        if (skip === undefined) throw new Error('no Skip the recall while pending');
        expect(reachable(skip)).toBe(true);
        if (how === 'click') act(() => skip.click());
        else press(skip, how);
        expect(probe.state.recall?.status).toBe('skipped');
        await flushScene();
        expect(seals(root).length).toBeGreaterThan(0);
        expect(seals(root).every(reachable)).toBe(true);
      }),
      { numRuns: 40 },
    );
    expect(sawPending).toBeGreaterThan(0);
    expect(sawResolved).toBeGreaterThan(0);
  });

  it('with no puzzle (recall null) shows active seals and no card', async () => {
    const state = await new Promise<State>((resolve) => fc.assert(fc.property(recallStateArb, (s) => {
      resolve({ ...s, recall: null });
    }), { numRuns: 1 }));
    await render(state);
    expect(mount.container.querySelector('[data-testid="recall-card"]')).toBeNull();
    expect(seals(mount.container).length).toBeGreaterThan(0);
  });
});
