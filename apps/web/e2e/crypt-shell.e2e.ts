import { expect, test } from '@playwright/test';
import { FRONT_OF_HOUSE_COPY, ROOM_PLAY_LABELS, ROOM_SHELL_COPY } from '@escape-the-crypt/core';
import { answerSlot, buildSampleCrypt, correctAnswerFor, enterCrypt, passGuide, roomOneSlots } from './crypt-helpers';

test('the run Menu saves and returns from a close-up; Continue restores the same progress', async ({ page }) => {
  const crypt = buildSampleCrypt();
  const [first, second] = roomOneSlots(crypt);
  if (first === undefined || second === undefined) throw new Error('sample must have two locks');
  // Routed before the guide loads the same picture, so no cached copy hides the missing art.
  await page.route(`**/art/locks/${second.stationType}/closed.webp`, (route) => route.abort());
  await enterCrypt(page);
  const hud = page.locator('.play-stage__hud');
  await expect(hud.getByText('Room 1/1', { exact: true })).toBeVisible();
  await expect(hud.getByText('0/2 locks', { exact: true })).toBeVisible();
  await expect(hud.getByText('0 concepts returning', { exact: true })).toBeVisible();
  await expect(hud.locator('.room-screen__hints [data-lit="true"]')).toHaveCount(3);
  await answerSlot(page, first, correctAnswerFor(crypt, first.primaryQuestion));
  await page.getByRole('button', { name: ROOM_PLAY_LABELS.continue, exact: true }).click();
  await expect(hud.getByText('1/2 locks', { exact: true })).toBeVisible();
  await page.locator('.room-screen__lock-button[data-status="open"]').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.lock-closeup__poster')).toBeVisible();
  const menu = dialog.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true });
  await menu.click();
  const sound = dialog.getByRole('button', { name: /^Sound: / });
  const wasEnabled = (await sound.getAttribute('aria-pressed')) === 'true';
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', String(!wasEnabled));
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(dialog).toBeVisible();
  await menu.click();
  await expect(dialog.getByText(ROOM_SHELL_COPY.save.saved)).toBeVisible();
  await dialog.getByRole('button', { name: ROOM_SHELL_COPY.returnToDesk }).click();
  // Return to desk from /ingest is a full page load; wait for it before using the desk.
  await page.waitForURL((url) => url.pathname === '/');
  await page.getByTestId('desk-top').waitFor();
  await page.getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle }).click();
  await page.getByRole('button', { name: 'Continue your crypt', exact: true }).click();
  await passGuide(page);
  await expect(hud.getByText('1/2 locks', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 640, height: 360 });
  expect((await page.locator('.play-stage').boundingBox())?.width).toBeGreaterThanOrEqual(1024);
  await hud.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
  await expect(hud.getByRole('button', { name: /^Sound: / })).toHaveAttribute('aria-pressed', String(!wasEnabled));
});
