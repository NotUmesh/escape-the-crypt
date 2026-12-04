import { expect, test } from '@playwright/test';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { answerOpenPanel, continueButton, openFirstLock, skipDoorToEscape, skipRooms } from './haunting-flows';
import { startSample } from './sample-nav';

test('only accepted play events and their scenes request the listed audio cues', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const requested: string[] = [];
  const cues = ['amb-title', 'amb-crypt', 'amb-final-door', 'amb-dawn', 'lock-open', 'candle-catch', 'skip'];
  await page.route('**/audio/manifest.json', (route) =>
    route.fulfill({ json: { version: 1, cues: Object.fromEntries(cues.map((cue) => [cue, {}])) } }),
  );
  await page.route('**/audio/*.*', async (route) => {
    if (route.request().url().endsWith('/manifest.json')) { await route.fallback(); return; }
    expect(route.request().method()).toBe('GET');
    const file = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    requested.push(file.split('.')[0] ?? '');
    await route.abort();
  });
  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();
  // Before any press only the title's own ambience may load, and only where the browser already allows
  // sound (Firefox's test build does; Chromium waits for the press).
  expect(requested.filter((cue) => cue !== 'amb-title')).toEqual([]);
  await startSample(page, 'human-heart', 'click');
  await expect.poll(() => requested.includes('amb-crypt')).toBe(true);
  expect(requested).not.toContain('lock-open');
  await openFirstLock(page);
  await expect.poll(() => requested.includes('lock-open')).toBe(true);
  expect(requested).not.toContain('candle-catch');
  await answerOpenPanel(page, true);
  await expect.poll(() => requested.includes('candle-catch')).toBe(true);
  await continueButton(page).click();
  await skipRooms(page, 'click');
  await skipDoorToEscape(page, 'click');
  await expect.poll(() => requested).toEqual(expect.arrayContaining(['amb-final-door', 'amb-dawn', 'skip']));
  await expect(page.getByRole('button', { name: ROOM_PLAY_LABELS.openAutopsy })).toBeVisible();
  expect(requested.every((cue) => cues.includes(cue))).toBe(true);
});
