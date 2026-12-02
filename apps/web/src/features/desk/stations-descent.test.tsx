import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BRING_NOTES_COPY, STATIONS_GUIDE_COPY, buildHumanHeartSampleCrypt } from '@escape-the-crypt/core';
import type { HumanHeartQuestionsFile, SampleCryptResult } from '@escape-the-crypt/core';
import { createMemoryStore } from '../ingest/notes-store-memory';
import { useRoomBinding } from '../../state/room-binding';
import { clickButton, typeNotes, useMount } from '../../test-support/flow-dom';
import { SKIP_GUIDE_KEY } from '../guide/guide-prefs';
import { FrontOfHouse } from './front-of-house';

const SAMPLES = join(process.cwd(), '..', '..', 'samples');
function build(): SampleCryptResult {
  const notes = readFileSync(join(SAMPLES, 'human-heart.txt'), 'utf8');
  const file = JSON.parse(readFileSync(join(SAMPLES, 'questions', 'human-heart.json'), 'utf8')) as HumanHeartQuestionsFile;
  const built = buildHumanHeartSampleCrypt(notes, file);
  if (!built.ok) throw new Error('sample crypt failed: ' + built.error.kind);
  return built.value;
}
const CRYPT = build();
const useBinding = (): ReturnType<typeof useRoomBinding> => useRoomBinding(() => ({ ok: true, value: CRYPT }));
function stubReducedMotion(reduced: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reduced : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
const flush = async (): Promise<void> => { await act(async () => { await Promise.resolve(); }); };

describe('FrontOfHouse: the stations guide before a descent', () => {
  const mount = useMount();
  beforeEach(() => stubReducedMotion(false));
  afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });
  async function openGuide(): Promise<void> {
    mount.render(<FrontOfHouse route="ingest" store={createMemoryStore()} useBinding={useBinding} />);
    typeNotes(mount.container, 'Active recall means producing an answer from memory instead of re-reading the notes. Spaced repetition schedules each review just before the learner would forget the item.');
    await clickButton(mount.container, 'Confirm notes');
    await clickButton(mount.container, BRING_NOTES_COPY.trySample);
  }
  it('opens on its heading with the card line, the stations of this crypt bright and the others dim', async () => {
    await openGuide();
    const guide = mount.container.querySelector('[data-testid="stations-guide"]');
    expect(guide?.querySelector('h2')?.textContent).toBe(STATIONS_GUIDE_COPY.beforeDescent);
    expect(document.activeElement).toBe(guide?.querySelector('h2'));
    expect(guide?.querySelector('.stations-guide__card')?.textContent).toMatch(/ · Short · \d+ rooms?, \d+ locks$/);
    expect(guide?.querySelectorAll('li[data-station]')).toHaveLength(6);
    expect(mount.container.querySelector('.room-screen')).toBeNull();
  });
  it('Begin starts the descent, and the tick skips the guide next time', async () => {
    stubReducedMotion(true);
    await openGuide();
    const tick = mount.container.querySelector<HTMLInputElement>('.stations-guide__tick input');
    act(() => tick?.click());
    expect(localStorage.getItem(SKIP_GUIDE_KEY)).toBe('1');
    await clickButton(mount.container, STATIONS_GUIDE_COPY.begin);
    await flush();
    expect(mount.container.querySelector('.room-screen')).not.toBeNull();
  });
  it('is skipped when the tick is already set', async () => {
    stubReducedMotion(true);
    localStorage.setItem(SKIP_GUIDE_KEY, '1');
    await openGuide();
    await flush();
    expect(mount.container.querySelector('[data-testid="stations-guide"]')).toBeNull();
    expect(mount.container.querySelector('.room-screen')).not.toBeNull();
  });
});
