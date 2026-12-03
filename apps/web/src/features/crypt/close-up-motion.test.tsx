import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMount } from '../../test-support/flow-dom';
import { MovingParts } from './close-up-motion';
import type { CloseUpMove } from './close-up-motion';
import type { LockType } from '@escape-the-crypt/core';

const SEANCE = { options: [{ x: 0.2, y: 0.2 }, { x: 0.4, y: 0.2 }], rest: { x: 0.3, y: 0.4 } };
const DIAL = { pivot: { x: 0.3, y: 0.45 }, stepDegrees: 36 };

function stubScene(body: unknown, ok = true): void {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })));
}

describe('MovingParts', () => {
  const mount = useMount();
  afterEach(() => vi.unstubAllGlobals());

  async function show(lockType: LockType, move: CloseUpMove | null): Promise<void> {
    await act(async () => {
      mount.render(<MovingParts lockType={lockType} move={move} className="lock-overlay__art" />);
    });
  }
  const loadAll = async (): Promise<void> => {
    await act(async () => {
      for (const img of mount.container.querySelectorAll('img')) img.dispatchEvent(new Event('load'));
    });
  };
  const part = (name: string) => mount.container.querySelector<HTMLImageElement>(`[data-part="${name}"]`);

  it('slides the planchette toward the chosen option, from its rest point', async () => {
    stubScene(SEANCE);
    await show('seance-board', { kind: 'planchette', option: 1 });
    await loadAll();
    expect(part('board')?.dataset.visible).toBe('true');
    expect(part('planchette')?.dataset.option).toBe('1');
    expect(part('planchette')?.style.translate).toBe('10% -20%');
    await show('seance-board', null);
    expect(part('planchette')?.dataset.option).toBe('rest');
  });

  it('turns the dial face one step per turn about its pivot', async () => {
    stubScene(DIAL);
    await show('combination-dial', { kind: 'dial', turns: -2 });
    await loadAll();
    expect(part('dial')?.dataset.turns).toBe('-2');
    expect(part('dial')?.style.rotate).toBe('-72deg');
  });

  it('stays hidden until both layers load, and draws nothing without a valid scene', async () => {
    stubScene(SEANCE);
    await show('seance-board', null);
    expect(part('planchette')?.dataset.visible).toBe('false');
    await act(async () => part('planchette')?.dispatchEvent(new Event('error')));
    await act(async () => part('board')?.dispatchEvent(new Event('load')));
    expect(part('planchette')?.dataset.visible).toBe('false');
    stubScene({ options: 'nope' });
    await show('combination-dial', { kind: 'dial', turns: 1 });
    expect(mount.container.querySelectorAll('img')).toHaveLength(0);
  });

  it('draws nothing for a lock type without moving parts', async () => {
    stubScene(SEANCE);
    await show('rune-cipher', null);
    expect(mount.container.querySelectorAll('img')).toHaveLength(0);
  });
});
