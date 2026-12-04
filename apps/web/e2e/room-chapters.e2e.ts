import { expect, test } from '@playwright/test';
import { ROOM_CHAPTER_COPY as copy, ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { answerOpenPanel, continueButton, expectAnnounced, skipRooms, skipSealsToEscape } from './haunting-flows';
import { enterDoor, panelButton, startSample } from './sample-nav';

test('sample and room chapters are polite, dismissible, and leave the room controls usable', async ({ page }) => {
  await startSample(page, 'human-heart', 'click');
  const card = page.getByTestId('chapter-card');
  await expect(card).toContainText(copy.sample);
  await expectAnnounced(page, copy.sample);
  const lock = page.locator('.room-hotspot').first();
  await lock.focus();
  const dismiss = card.getByRole('button', { name: copy.dismiss });
  await dismiss.focus();
  await dismiss.press('Enter');
  await expect(lock).toBeFocused();
  await expect(card).toContainText(copy.room(0));
  await expect(card).toHaveCount(0, { timeout: 4500 });
  await lock.click();
  await answerOpenPanel(page, false);
  await expect(page.locator('.evidence-panel')).toBeVisible();
  await expect(card).toHaveCount(0);
  await continueButton(page).click();
  await expect(card).toContainText(copy.wrong);
  await expect(lock).toBeFocused();
  await card.getByRole('button', { name: copy.dismiss }).click();
  await page.locator('.room-hotspot[data-status="open"]').first().click();
  await answerOpenPanel(page, false);
  await continueButton(page).click();
  await expect(card).toHaveCount(0);
  await skipRooms(page, 'click');
  await enterDoor(page, 'click');
  await expect(card).toContainText(copy.final);
  await skipSealsToEscape(page, 'click');
  // The escaped heading is now in the escape view itself, not a chapter card.
  await expect(page.getByTestId('escape-view')).toContainText(copy.escaped);
});

for (const mode of ['motion', 'reduced motion', 'missing chains'] as const) {
  test(`sealed stations and door opening: ${mode}`, async ({ page }) => {
    const reduced = mode === 'reduced motion';
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.route('**/lock-bone-ordering-sealed.webp', (route) => route.abort());
    if (mode === 'missing chains') await page.route('**/door-chains.webp', (route) => route.abort());
    await startSample(page, 'human-heart', 'click');
    const room = page.locator('.room-screen');
    await expect(room).toHaveAccessibleDescription(/stations? (?:are|is) sealed/);
    const fallback = room.locator('[data-sealed-station="bone-ordering"]');
    await expect(fallback.locator('.art-sealed-padlock')).toBeVisible();
    await expect(fallback.getByRole('button')).toHaveCount(0);
    const artwork = room.locator('[data-sealed-station] img[data-file$="-sealed.webp"]').first();
    await expect(artwork).toBeVisible();
    await expect(artwork).toHaveCSS('opacity', '1');
    const chains = room.locator('[data-file="door-chains.webp"]');
    if (mode === 'missing chains') await expect(chains).toHaveCount(0);
    else await expect.poll(() => chains.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    const open = room.locator('.room-hotspot[data-status="open"]');
    while (await open.count() > 0) {
      await open.first().click();
      await panelButton(page, ROOM_PLAY_LABELS.skip).click();
    }
    if (mode === 'motion') {
      await expect(chains).toHaveClass(/art-layer--chains-drop/);
      await expect(room.locator('[data-file="door-open.webp"]')).toHaveCount(0);
      await expect(room.getByRole('button', { name: ROOM_PLAY_LABELS.nextRoom })).toHaveCount(0);
    }
    await expect(chains).toHaveCount(0);
    await expect(room.locator('[data-file="door-open.webp"]')).toBeVisible();
    await expect(room.locator('[data-file="light-door.webp"]')).toHaveCount(0);
    if (mode === 'missing chains') {
      await expect(room.locator('[data-file="door-open.webp"]')).toHaveClass(/art-layer--fade-in/);
    }
    await expect(room.getByRole('button', { name: ROOM_PLAY_LABELS.nextRoom })).toBeVisible();
  });
}
