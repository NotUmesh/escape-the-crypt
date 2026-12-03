import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ENTER_CRYPT_LABEL, FINAL_DOOR_BUTTON_TEXT, FRONT_OF_HOUSE_COPY, IMPORT_COPY, RECALL_COPY, ROOM_PLAY_LABELS, ROOM_SHELL_COPY } from '@escape-the-crypt/core';
import { passGuide, skipDescent, skipEndgameClip } from './crypt-helpers';
import { gotoDesk } from './desk-nav';
import { skipRooms } from './haunting-flows';
import { tabTo } from './keyboard-answers';
import { panelButton, press, startSample } from './sample-nav';

// final-recall-sigils task 8.3 and the axe part of 8.1: the human-heart sample (word HEART) played
// to its door by skipping, so the four station sigils H, E, A, R are cracked and T is fixed.
const card = (page: Page) => page.getByTestId('recall-card');
const traySigils = (page: Page) => card(page).getByTestId('recall-tray-sigil');
const slotFaces = (page: Page) => card(page).getByTestId('recall-slot');
const seals = (page: Page) => page.locator('.final-door__seal-button');

async function toTheDoor(page: Page): Promise<void> {
  await startSample(page, 'human-heart', 'click');
  await skipRooms(page, 'click');
  await page.getByRole('button', { name: FINAL_DOOR_BUTTON_TEXT, exact: true }).click();
  await skipEndgameClip(page);
  await expect(card(page)).toBeVisible();
}
async function focusedLabel(page: Page): Promise<string> {
  return page.evaluate(() => (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').replace(/\s+/g, ' ').trim());
}
/** Keyboard only: reach the tray, arrow to the sigil with `letter`, Enter; reach the slot row, arrow to `slot`, Enter. */
async function placeByKeyboard(page: Page, letter: string, slot: number): Promise<void> {
  await tabTo(page, card(page).locator('[data-testid="recall-tray-sigil"][tabindex="0"]'));
  await page.keyboard.press('Home');
  for (let i = 0; i < 8 && !(await focusedLabel(page)).startsWith(`Sigil ${letter}`); i += 1) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(card(page).locator('[aria-pressed="true"]')).toHaveCount(1);
  await tabTo(page, card(page).locator('[data-testid="recall-slot"][tabindex="0"]'));
  await page.keyboard.press('Home');
  for (let i = 0; i < slot; i += 1) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(slotFaces(page).nth(slot)).toHaveAccessibleName(new RegExp(`^Slot ${slot + 1} of 5, holds sigil ${letter}( ?, cracked)?$`));
}
/** Skips every seal by keyboard until the escape view, then opens the Autopsy and returns its recall line. */
async function escapeAndRead(page: Page): Promise<string> {
  for (let i = 0; i < 12 && (await seals(page).count()) > 0; i += 1) {
    await press(page, seals(page).first(), 'keyboard');
    await press(page, panelButton(page, ROOM_PLAY_LABELS.skip), 'keyboard');
    await expect(page.getByTestId('panel-slot').locator('.question-panel')).toHaveCount(0);
  }
  await skipEndgameClip(page);
  await page.getByRole('button', { name: ROOM_PLAY_LABELS.openAutopsy, exact: true }).click();
  return (await page.getByTestId('autopsy-recall').innerText()).trim();
}

test.describe('the final recall at the door', () => {
  test.use({ viewport: { width: 1024, height: 640 } });

  test('arranged by keyboard only: the seals wake, then the escape, and the Autopsy says arranged', async ({ page }) => {
    test.setTimeout(90_000);
    await toTheDoor(page);
    await expect(seals(page)).toHaveCount(0);
    await expect(traySigils(page).first()).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    await placeByKeyboard(page, 'H', 0);
    await placeByKeyboard(page, 'E', 1);
    await placeByKeyboard(page, 'A', 2);
    await placeByKeyboard(page, 'R', 3);
    await expect(card(page)).toHaveAttribute('data-status', 'solved');
    await expect(page.getByRole('button', { name: RECALL_COPY.continueToSeals })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(card(page)).toHaveCount(0);
    await expect(seals(page).first()).toBeFocused();
    expect(await escapeAndRead(page)).toBe('Final recall: HEART (arranged)');
  });

  test('"Place one sigil" until solved: placed with help', async ({ page }) => {
    test.setTimeout(90_000);
    await toTheDoor(page);
    for (let i = 0; i < 4; i += 1) await card(page).getByRole('button', { name: RECALL_COPY.help }).click();
    await expect(card(page)).toHaveAttribute('data-status', 'solved');
    await page.getByRole('button', { name: RECALL_COPY.continueToSeals }).click();
    expect(await escapeAndRead(page)).toBe('Final recall: HEART (placed with help)');
  });

  test('"Skip the recall": the seals wake at once and the escape follows', async ({ page }) => {
    test.setTimeout(90_000);
    await toTheDoor(page);
    await card(page).getByRole('button', { name: RECALL_COPY.skip }).click();
    await expect(card(page)).toHaveCount(0);
    await expect(seals(page).first()).toBeFocused();
    expect(await escapeAndRead(page)).toBe('Final recall: HEART (skipped)');
  });

  test('a reload mid-puzzle brings back the same arrangement and tray order', async ({ page }) => {
    test.setTimeout(90_000);
    await toTheDoor(page);
    await traySigils(page).nth(1).click();
    await slotFaces(page).nth(2).click();
    const before = { slots: await slotFaces(page).evaluateAll((els) => els.map((el) => el.textContent)),
      tray: await traySigils(page).evaluateAll((els) => els.map((el) => el.getAttribute('data-sigil'))) };
    await page.waitForTimeout(500);
    await page.goto('/');
    await page.getByRole('button', { name: ENTER_CRYPT_LABEL, exact: true }).click();
    await skipDescent(page);
    await expect(card(page)).toBeVisible();
    expect(await slotFaces(page).evaluateAll((els) => els.map((el) => el.textContent))).toEqual(before.slots);
    expect(await traySigils(page).evaluateAll((els) => els.map((el) => el.getAttribute('data-sigil')))).toEqual(before.tray);
  });

  test('a book exported before the final recall plays its door with no card', async ({ page }) => {
    await gotoDesk(page);
    await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
    await page.getByRole('button', { name: IMPORT_COPY.button, exact: true }).click();
    const fixture = fileURLToPath(new URL('../src/state/storage/fixtures/pre-recall-export.json', import.meta.url));
    await page.getByTestId('import-file').setInputFiles(fixture);
    await expect(page.getByTestId('import-status')).toHaveText(IMPORT_COPY.done.active);
    const dialog = page.getByRole('dialog');
    if (await dialog.count()) await dialog.getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle, exact: true }).click();
    else await page.getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle, exact: true }).click();
    await page.getByRole('button', { name: 'Continue your crypt', exact: true }).click();
    await passGuide(page);
    await skipEndgameClip(page);
    await expect(seals(page).first()).toBeVisible();
    await expect(card(page)).toHaveCount(0);
  });

  test('axe finds nothing on the card pending, with a sigil picked, solved, and skipped', async ({ page }) => {
    test.setTimeout(90_000);
    const check = async (): Promise<void> => {
      const result = await new AxeBuilder({ page }).include('[data-testid="final-door"]').analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    };
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await toTheDoor(page);
    await check();
    await traySigils(page).first().click();
    await check();
    for (let i = 0; i < 4; i += 1) await card(page).getByRole('button', { name: RECALL_COPY.help }).click();
    await expect(card(page)).toHaveAttribute('data-status', 'solved');
    await check();
    // Skipped, on a fresh run of the sample.
    await toTheDoor(page);
    await card(page).getByRole('button', { name: RECALL_COPY.skip }).click();
    await expect(card(page)).toHaveCount(0);
    await check();
  });
});
