import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { ROOM_CHAPTER_COPY, ROOM_PLAY_LABELS, ROOM_SHELL_COPY } from '@escape-the-crypt/core';
import { answerOpenPanel, continueButton, skipRooms } from './haunting-flows';
import { answerSlot, buildSampleCrypt, correctAnswerFor, enterCrypt, roomOneSlots, skipEndgameClip } from './crypt-helpers';
import { enterDoor } from './sample-nav';

async function expectUncovered(target: Locator): Promise<void> {
  await target.scrollIntoViewIfNeeded();
  await expect.poll(() => target.evaluate((button) => {
    const box = button.getBoundingClientRect();
    return [[0.5, 0.5], [0.2, 0.2], [0.8, 0.8]].every(([x = 0, y = 0]) =>
      button.contains(document.elementFromPoint(box.left + x * box.width, box.top + y * box.height)));
  })).toBe(true);
}

for (const viewport of [{ width: 1280, height: 720 }, { width: 1024, height: 640 }, { width: 512, height: 320 }]) {
  test(`right seal column uses the art coordinates and remains clickable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    // 512x320 is the CSS layout viewport of a 1024x640 content area at 200%; not native browser zoom.
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterCrypt(page);
    await skipRooms(page, 'click');
    await enterDoor(page, 'click');
    const door = page.getByTestId('final-door');
    const art = door.locator('[data-door-set="dedicated"]');
    const buttons = art.locator('.final-door__seal-button');
    const secondSeal = buttons.nth(1);
    const fourthSeal = buttons.nth(3);
    for (const seal of [secondSeal, fourthSeal]) {
      await expect(seal).toBeVisible();
      const geometry = await seal.evaluate((button) => {
        const box = button.getBoundingClientRect();
        const stage = button.closest('[data-door-set]')!.getBoundingClientRect();
        return { x: (box.left + box.width / 2 - stage.left) / stage.width, width: box.width, height: box.height };
      });
      expect(geometry.x).toBeCloseTo(0.56, 3);
      expect(geometry.width).toBeGreaterThanOrEqual(44 - 0.0001);
      expect(geometry.height).toBeGreaterThanOrEqual(44 - 0.0001);
      await expectUncovered(seal);
    }
    await expect(door.getByText('5 seals remain', { exact: true })).toBeVisible();
    // Each due ghost has taken over its seal (Step 6): it hovers in front, and nothing pulses under reduced motion.
    await expect(art.getByTestId('seal-ghost')).toHaveCount(2);
    await expect(art.locator('.final-door__seal[data-haunted="true"] .final-door__seal-button').first()).toHaveCSS('animation-name', 'none');
    // The door's own Menu, in its header (a seal's close-up has its own, as in the rooms).
    const menu = door.locator('.play-stage__hud').getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true });
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expectUncovered(fourthSeal);
    await expectUncovered(secondSeal);
    await secondSeal.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('panel-slot').locator('.question-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(secondSeal).toBeFocused();
    await menu.click();
    await menu.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await secondSeal.click();
    await expect(page.getByTestId('panel-slot').locator('.question-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(secondSeal).toBeFocused();
  });
}

test('intact seals break on answer, skip and challenge; the escape clip and chapter follow the last seal', async ({ page }) => {
  await enterCrypt(page);
  const crypt = buildSampleCrypt();
  for (const slot of roomOneSlots(crypt)) {
    await answerSlot(page, slot, correctAnswerFor(crypt, slot.primaryQuestion));
    await continueButton(page).click();
  }
  await enterDoor(page, 'click');
  const door = page.getByTestId('final-door');
  const art = door.locator('[data-door-set="dedicated"]');
  const chapter = page.getByTestId('chapter-card').filter({ hasText: ROOM_CHAPTER_COPY.final });
  await expect(chapter.getByText(ROOM_CHAPTER_COPY.scratches)).toBeVisible();
  await expect(page.getByTestId('descent-gate')).toHaveCount(0);
  const seals = art.locator('.final-door__seal');
  await expect(seals).toHaveCount(3);
  const open = door.locator('.final-door__seal-button').first();
  await expect(seals.nth(0).locator('img')).toHaveAttribute('src', /seal-intact\.webp$/);
  await open.click();
  await answerOpenPanel(page, true);
  await expect(seals.nth(0)).toHaveAttribute('data-status', 'solved');
  await expect(seals.nth(0).locator('img')).toHaveAttribute('src', /seal-broken\.webp$/);
  await continueButton(page).click();
  await open.click();
  await page.getByRole('button', { name: ROOM_PLAY_LABELS.skip, exact: true }).click();
  await expect(seals.nth(1)).toHaveAttribute('data-status', 'settled');
  await expect(seals.nth(1).locator('img')).toHaveAttribute('src', /seal-broken\.webp$/);
  await expect(door.getByText('1 seal remains', { exact: true })).toBeVisible();
  await expect(page.getByTestId('escape-view')).toHaveCount(0);
  await expect(page.locator('[data-file="door-open.webp"]')).toHaveCount(0);
  await open.click();
  await page.getByRole('button', { name: ROOM_PLAY_LABELS.challenge, exact: true }).click();
  const clip = page.getByTestId('descent-gate');
  await expect(clip.locator('source').first()).toHaveAttribute('src', /escape\.webm$/);
  await skipEndgameClip(page);
  // The escaped heading is now in the escape view itself, not a chapter card.
  await expect(page.getByTestId('escape-view').getByText(ROOM_CHAPTER_COPY.escaped, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: ROOM_PLAY_LABELS.openAutopsy }).click();
  await expect(page.getByTestId('autopsy-view')).toBeVisible();
});

test('an incomplete final-door set keeps the last room door closed with drawn wax seals', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/art/final-door/desktop/seal-broken.webp', (route) => route.abort());
  await enterCrypt(page);
  await skipRooms(page, 'click');
  await enterDoor(page, 'click');
  const door = page.getByTestId('final-door');
  await expect(door.locator('img[data-layer="door"]')).toHaveAttribute('data-file', 'door-closed.webp');
  const open = door.locator('.final-door__seal-button').first();
  await expect(open.locator('svg')).toHaveAttribute('data-broken', 'false');
  await open.click();
  await page.getByRole('button', { name: ROOM_PLAY_LABELS.skip, exact: true }).click();
  await expect(door.locator('.final-door__seal[data-status="settled"] svg')).toHaveAttribute('data-broken', 'true');
});
