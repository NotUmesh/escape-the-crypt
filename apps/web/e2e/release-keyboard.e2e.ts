import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  AUTOPSY_SCROLL_COPY, ENTER_CRYPT_LABEL, FRONT_OF_HOUSE_COPY, IMPORT_COPY, LETTER_COPY, ROOM_SHELL_COPY, SAMPLE_CRYPT_LABEL,
  STATIONS_GUIDE_COPY,
} from '@escape-the-crypt/core';
import { openAutopsy, skipDoorToEscape, skipRooms } from './haunting-flows';
import { button, press } from './sample-nav';

for (const viewport of [{ width: 1024, height: 640 }, { width: 512, height: 320 }]) {
  test(`title to saved scroll by keyboard at ${viewport.width}x${viewport.height} CSS pixels`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const sound = button(page, ROOM_SHELL_COPY.sound);
    await press(page, sound, 'keyboard');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await press(page, button(page, ENTER_CRYPT_LABEL), 'keyboard');

    const letter = page.locator('[data-prop="import-letter"]');
    await press(page, button(page, LETTER_COPY.unreadTag), 'keyboard');
    const dialog = page.getByRole('dialog', { name: LETTER_COPY.heading });
    await expect(dialog.getByRole('heading', { name: STATIONS_GUIDE_COPY.heading })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(letter).toBeFocused();

    await press(page, button(page, FRONT_OF_HOUSE_COPY.hub.samplesTitle), 'keyboard');
    await press(page, button(page, `${ENTER_CRYPT_LABEL}: The human heart ${SAMPLE_CRYPT_LABEL}`), 'keyboard');
    await press(page, button(page, STATIONS_GUIDE_COPY.begin), 'keyboard');
    await expect(page.locator('.room-screen__lock-button').first()).toBeVisible();
    await press(page, button(page, ROOM_SHELL_COPY.menu), 'keyboard');
    const menuSound = button(page, `${ROOM_SHELL_COPY.sound}: ${ROOM_SHELL_COPY.off}`);
    await expect(menuSound).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Escape');

    await skipRooms(page, 'keyboard');
    await skipDoorToEscape(page, 'keyboard');
    await openAutopsy(page, 'keyboard');
    const body = page.locator('.autopsy-scroll__body');
    await expect(body).toBeFocused();
    await press(page, button(page, AUTOPSY_SCROLL_COPY.roll), 'keyboard');
    await expect(page.locator('[data-prop="crypt-stack"]')).toBeFocused();
  });
}

test('axe: the letter and the import sheet on the small desk have no violations', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await press(page, button(page, ENTER_CRYPT_LABEL), 'keyboard');
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  await press(page, button(page, LETTER_COPY.unreadTag), 'keyboard');
  await expect(page.getByRole('dialog', { name: LETTER_COPY.heading })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await press(page, button(page, ROOM_SHELL_COPY.menu), 'keyboard');
  await press(page, button(page, IMPORT_COPY.button), 'keyboard');
  const dialog = page.getByRole('dialog', { name: IMPORT_COPY.button });
  await expect(dialog.getByRole('button', { name: IMPORT_COPY.chooseFile })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
});
