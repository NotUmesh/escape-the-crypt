import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { RECALL_COPY, recallTrayOrder } from '@escape-the-crypt/core';
import type { State } from '@escape-the-crypt/core';
import { buildManifest } from '../../../../../packages/core/src/test-support/manifest-fixture';
import { playToDoor } from '../../../../../packages/core/src/test-support/recall-door';
import { DoorHarness, newProbe } from '../../test-support/door-harness';
import { useMount } from '../../test-support/flow-dom';
import { flushScene } from '../../test-support/scene-fixtures';

// final-recall-sigils task 7.5.2: every door state of the design table, keyboard-only play, no drag.
/** The accessible name: aria-label, else the text (a sigil button's name is its own text). */
const nameOf = (el: Element | undefined): string => el?.getAttribute('aria-label') ?? el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const door = (): State => playToDoor(buildManifest({ rooms: 1, conceptsPerRoom: 3, recallWord: 'HEART', alternates: false }), ['wrong']).state;
const key = (target: Element, k: string): void => {
  act(() => {
    const down = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    if (target.dispatchEvent(down) && (k === 'Enter' || k === ' ')) (target as HTMLButtonElement).click();
  });
};

describe('the final recall card', () => {
  const mount = useMount();
  const card = () => mount.container.querySelector('[data-testid="recall-card"]');
  const tray = () => Array.from(mount.container.querySelectorAll<HTMLButtonElement>('[data-testid="recall-tray-sigil"]'));
  const slots = () => Array.from(mount.container.querySelectorAll<HTMLElement>('[data-testid="recall-slot"]'));
  const button = (text: string) => Array.from(mount.container.querySelectorAll('button')).find((b) => b.textContent === text);
  const seals = () => mount.container.querySelectorAll('.final-door__seal-button');

  async function show(state: State = door()) {
    const probe = newProbe(state);
    mount.render(<DoorHarness start={state} probe={probe} runId="run-9" />);
    await flushScene();
    return probe;
  }

  it('pending: title, slots, the tray in run order, help and skip; seals visible but inactive; focus on the first sigil', async () => {
    const probe = await show();
    expect(card()?.getAttribute('aria-labelledby')).toBe('recall-card-title');
    expect(mount.container.querySelector('#recall-card-title')?.textContent).toBe(RECALL_COPY.title);
    expect(slots().map(nameOf)).toEqual([
      'Slot 1 of 5, empty', 'Slot 2 of 5, empty', 'Slot 3 of 5, empty', 'Sigil R, cracked, fixed in slot 4 of 5', 'Sigil T, cracked, fixed in slot 5 of 5',
    ]);
    expect(tray().map((b) => b.dataset['sigil'])).toEqual(probe.state.recall === null ? [] : recallTrayOrder(probe.state.recall, 'run-9'));
    expect(nameOf(tray().find((b) => b.dataset['sigil'] === 'sigil-0'))).toBe('Sigil H, cracked, from the Rune Tablet, in the tray');
    expect(button(RECALL_COPY.help)).toBeDefined();
    expect(button(RECALL_COPY.skip)).toBeDefined();
    expect(seals()).toHaveLength(0);
    expect(mount.container.querySelectorAll('[data-inactive="true"]').length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(tray()[0]);
  });

  it('places by keyboard only: arrows move, Enter picks and places, Escape cancels a pick', async () => {
    const probe = await show();
    const first = tray()[0] as HTMLButtonElement;
    key(first, 'ArrowRight');
    expect(document.activeElement).toBe(tray()[1]);
    key(document.activeElement as Element, 'Enter');
    expect(tray()[1]?.getAttribute('aria-pressed')).toBe('true');
    expect(tray()[1]?.textContent).toContain(RECALL_COPY.picked);
    key(card() as Element, 'Escape');
    expect(tray()[1]?.getAttribute('aria-pressed')).toBe('false');
    expect(probe.announced).toContain(RECALL_COPY.announce.cancelled);
    const picked = tray()[1] as HTMLButtonElement;
    const letter = nameOf(picked).slice(6, 7);
    key(picked, ' ');
    expect(slots()[0]?.textContent).toContain(RECALL_COPY.placeHere);
    key(slots()[0] as Element, 'Enter');
    expect(probe.events.at(-1)).toEqual({ kind: 'RecallSigilPlaced', sigilId: picked.dataset['sigil'], slotIndex: 0 });
    expect(probe.announced).toContain(RECALL_COPY.announce.placed(letter, 1));
    expect(nameOf(slots()[0])).toBe(`Slot 1 of 5, holds sigil ${letter}, cracked`);
    expect(tray()).toHaveLength(2);
    // A filled movable slot offers Return to tray.
    const back = mount.container.querySelector<HTMLButtonElement>('.recall-card__return');
    expect(back?.textContent).toBe(RECALL_COPY.returnToTray);
    act(() => back?.click());
    expect(probe.events.at(-1)).toEqual({ kind: 'RecallSigilReturned', slotIndex: 0 });
    expect(tray()).toHaveLength(3);
  });

  it('solved by help: flares, keeps the word shown with Continue, seals awake; Continue closes it onto the first seal', async () => {
    const probe = await show();
    for (let i = 0; i < 3; i += 1) act(() => button(RECALL_COPY.help)?.click());
    expect(probe.state.recall?.status).toBe('solved');
    expect(card()?.getAttribute('data-status')).toBe('solved');
    expect(mount.container.querySelector('.recall-card__slots')?.getAttribute('data-flare')).toBe('true');
    expect(card()?.textContent).toContain(RECALL_COPY.solvedLine('HEART'));
    expect(button(RECALL_COPY.skip)).toBeUndefined();
    expect(document.activeElement?.textContent).toBe(RECALL_COPY.continueToSeals);
    expect(seals().length).toBeGreaterThan(0);
    expect(probe.announced).toContain(RECALL_COPY.announce.helped(1));
    act(() => button(RECALL_COPY.continueToSeals)?.click());
    await flushScene();
    expect(card()).toBeNull();
    expect(document.activeElement).toBe(seals()[0]);
  });

  it('skipped: the card closes with no flare, the seals wake and take focus', async () => {
    const probe = await show();
    act(() => button(RECALL_COPY.skip)?.click());
    await flushScene();
    expect(probe.state.recall?.status).toBe('skipped');
    expect(probe.announced).toContain(RECALL_COPY.announce.skipped);
    expect(card()).toBeNull();
    expect(seals().length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(seals()[0]);
  });

  it('shows no card and active seals when there is no puzzle', async () => {
    await show({ ...door(), recall: null });
    expect(card()).toBeNull();
    expect(seals().length).toBeGreaterThan(0);
  });

  it('binds no drag, in the rendered card or in its source', async () => {
    await show();
    const nodes = [card(), ...Array.from(card()?.querySelectorAll('*') ?? [])];
    for (const node of nodes) expect(node?.getAttribute('draggable')).not.toBe('true');
    for (const file of ['recall-card.tsx', 'recall-tray.tsx', 'recall-slot-row.tsx', 'recall-sigil.tsx', 'recall-controls.tsx']) {
      const source = readFileSync(join(process.cwd(), 'src', 'features', 'crypt', file), 'utf8');
      expect(source).not.toMatch(/onDrag|draggable|dragstart|onPointerMove|onPointerDown/);
    }
  });
});
