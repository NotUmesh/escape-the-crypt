import { expect, test } from '@playwright/test';
import { FRONT_OF_HOUSE_COPY, GENERATION_COPY, ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { passGuide, skipDescent } from './crypt-helpers';
import { gotoDesk } from './desk-nav';
import { installFakeWorker, SAMPLE_NOTES } from './fake-worker';
import { buildSample, button, skipLock, startSample } from './sample-nav';

// Step 4: the door clips between rooms, Delete in Your crypts, and the chosen difficulty kept on a
// crypt that was saved before its first run.
const https = buildSample('https');

async function skipRoom(page: import('@playwright/test').Page, index: number): Promise<void> {
  for (const slot of https.manifest.rooms[index]?.lockSlots ?? []) await skipLock(page, slot, 'click');
  await button(page, ROOM_PLAY_LABELS.nextRoom).click();
}

test('the door into each room plays its clip, picked by destination, and focus lands on the new room', async ({ page }) => {
  test.setTimeout(60_000);
  await startSample(page, 'https', 'click');
  await skipRoom(page, 0);
  const gate = page.getByTestId('descent-gate');
  await expect(gate.locator('video source').first()).toHaveAttribute('src', /room-to-room-library\.webm$/);
  await gate.locator('video').dispatchEvent('ended');
  await expect(gate).toHaveCount(0);
  await expect(page.locator('#room-screen-title')).toHaveText('Library of bones');
  await expect(page.locator('#room-screen-title')).toBeFocused();
  await skipRoom(page, 1);
  await expect(gate.locator('video source').first()).toHaveAttribute('src', /room-to-room-chapel\.webm$/);
  await page.keyboard.press('Escape');
  await expect(gate).toHaveCount(0);
  await expect(page.locator('#room-screen-title')).toHaveText('Sunken chapel');
});

test('a door clip that fails falls back to a short fade', async ({ page }) => {
  await page.route(/\/art\/motion\/room-to-room-library\.(webm|mp4)$/, (route) => route.abort());
  await startSample(page, 'https', 'click');
  await skipRoom(page, 0);
  await page.getByTestId('descent-fade').waitFor({ timeout: 5_000 });
  await expect(page.getByTestId('descent-fade')).toHaveCount(0, { timeout: 3_000 });
  await expect(page.locator('#room-screen-title')).toHaveText('Library of bones');
});

test('under reduced motion the door is a fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startSample(page, 'https', 'click');
  await skipRoom(page, 0);
  await expect(page.getByTestId('descent-gate')).toHaveCount(0);
  await expect(page.locator('#room-screen-title')).toHaveText('Library of bones', { timeout: 5_000 });
});

test('Delete in Your crypts asks first, can be kept, and removes the crypt; focus goes to the heading', async ({ page }) => {
  await startSample(page, 'human-heart', 'click');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Return to desk' }).click();
  await page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle }).click();
  const card = page.getByTestId('book-card');
  const remove = card.getByRole('button', { name: FRONT_OF_HOUSE_COPY.book.delete, exact: true });
  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(card.getByText(FRONT_OF_HOUSE_COPY.book.deleteConfirm)).toBeFocused();
  await card.getByRole('button', { name: FRONT_OF_HOUSE_COPY.book.deleteKeep }).click();
  await expect(remove).toBeFocused();
  await page.keyboard.press('Enter');
  await card.getByRole('button', { name: FRONT_OF_HOUSE_COPY.book.deleteYes, exact: true }).click();
  await expect(page.getByTestId('shelf-empty')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle })).toBeFocused();
  await expect(page.getByTestId('shell-announcer')).toHaveText(FRONT_OF_HOUSE_COPY.book.deleted);
});

test('a ready crypt keeps the chosen difficulty: after a reload it starts with Lich (no hints)', async ({ page }) => {
  test.setTimeout(60_000);
  await installFakeWorker(page, [{ status: 'running' }, { status: 'completed' }]);
  await page.goto('/ingest');
  await page.locator('.ingest-paste textarea').fill(SAMPLE_NOTES);
  await page.getByRole('button', { name: 'Confirm notes' }).click();
  await page.getByRole('radio', { name: /^Lich/ }).check();
  await page.getByRole('button', { name: GENERATION_COPY.generateButton }).click();
  await page.getByTestId('dig-screen').getByRole('button', { name: FRONT_OF_HOUSE_COPY.dig.descend, exact: true }).waitFor({ timeout: 30_000 });
  await page.reload();
  await gotoDesk(page);
  await page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle }).click();
  await page.getByTestId('book-card').getByRole('button', { name: 'Continue your crypt', exact: true }).click();
  await passGuide(page);
  await skipDescent(page);
  await page.locator('.room-screen__lock-button').first().waitFor();
  await expect(page.locator('.room-screen__hints')).toHaveCount(0);
});
