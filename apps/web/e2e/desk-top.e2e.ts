import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { AUTOPSY_SCROLL_COPY, FRONT_OF_HOUSE_COPY, LETTER_COPY, ROOM_PLAY_LABELS, ROOM_SHELL_COPY } from '@escape-the-crypt/core';
import { gotoDesk } from './desk-nav';
import { openAutopsy, skipRooms, skipSealsToEscape } from './haunting-flows';
import { tabTo } from './keyboard-answers';
import { enterDoor, startSample } from './sample-nav';

test('a missing illustrated chest leaves the top-down desk and the parchment sample buttons', async ({ page }) => {
  await page.route('**/art/desk-top/desktop/chest-open.webp', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await gotoDesk(page);
  await page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
  const shelf = page.getByTestId('sample-shelf');
  await expect(shelf).not.toHaveClass(/sample-shelf--illustrated/);
  await expect(shelf.getByRole('button')).toHaveCount(3);
});

test('the letter opens as a spread with the note and the guide, and Escape folds it and returns focus', async ({ page }) => {
  await gotoDesk(page);
  const letter = page.getByTestId('desk-top').getByRole('button', { name: LETTER_COPY.unreadTag });
  await tabTo(page, letter);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: LETTER_COPY.heading });
  await dialog.getByTestId('stations-guide').waitFor();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-prop="import-letter"]')).toBeFocused();
});

test('a finished saved book reopens the existing Autopsy without replaying', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startSample(page, 'human-heart', 'click');
  await skipRooms(page, 'click');
  await enterDoor(page, 'click');
  await skipSealsToEscape(page, 'click');
  await openAutopsy(page, 'click');
  await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
  await page.getByRole('button', { name: ROOM_SHELL_COPY.returnToDesk }).click();
  await expect(page.locator('[data-prop="crypt-stack"]')).toBeFocused();
  await page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle }).click();
  await expect(page.getByTestId('book-stack').locator('img')).toHaveAttribute('src', /scroll-rolled\.webp$/);
  const card = page.getByTestId('book-card');
  await card.getByRole('button', { name: AUTOPSY_SCROLL_COPY.tied }).click();
  // It opens as the full-window Autopsy, the same view the end of a crypt shows.
  await expect(page.locator('.autopsy-desk--live')).toBeVisible();
  await expect(card.getByRole('heading', { name: ROOM_PLAY_LABELS.autopsyHeading })).toBeVisible();
  await expect(card.getByRole('button', { name: ROOM_PLAY_LABELS.playAgain })).toBeVisible();
  await expect(card.getByTestId('book-export')).toBeVisible();
  await expect(page.getByTestId('descent-gate')).toHaveCount(0);
  await card.getByRole('button', { name: ROOM_PLAY_LABELS.playAgain }).click();
  await expect(page.locator('.room-screen__lock-button[data-status="open"]').first()).toBeVisible();
});
