import { expect, test } from '@playwright/test';
import { ROOM_CHAPTER_COPY, ROOM_PLAY_LABELS, ROOM_SHELL_COPY } from '@escape-the-crypt/core';
import { correctAnswerFor, submitAnswer, passRoomDoor } from './crypt-helpers';
import { answerOpenPanel, continueButton, expectAnnounced } from './haunting-flows';
import { buildSample, startSample } from './sample-nav';

test('a ghost follows the player and its return uses the same evidence panel', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/art/ghosts/ghost-*.webp', (route) => route.abort());
  await startSample(page, 'human-heart', 'click');
  const room = page.locator('.room-screen');
  const open = room.locator('.room-screen__lock-button[data-status="open"]');
  await open.first().click();
  await answerOpenPanel(page, false);
  await continueButton(page).click();

  const chapter = page.getByTestId('chapter-card').filter({ hasText: ROOM_CHAPTER_COPY.wrong });
  await chapter.getByRole('button', { name: ROOM_CHAPTER_COPY.dismiss }).click();
  const ghost = room.getByRole('button', { name: /returns later/ });
  const ghostName = await ghost.getAttribute('aria-label');
  if (ghostName === null) throw new Error('the ghost has no concept name');
  const concept = ghostName.replace(/, returns later$/, '');
  await expect(ghost.locator('svg')).toBeVisible();
  await ghost.focus();
  await expect(ghost.locator('.haunt-tag')).toHaveCSS('opacity', '1');
  await room.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
  await expect(room.getByRole('list', { name: 'Returning concepts' })).toContainText(concept);
  await page.keyboard.press('Escape');

  await open.first().click();
  await answerOpenPanel(page, true);
  await continueButton(page).click();
  await room.getByRole('button', { name: ROOM_PLAY_LABELS.nextRoom }).click();
  await passRoomDoor(page);
  await expect(room.getByRole('button', { name: ghostName })).toBeVisible();
  const crypt = buildSample('human-heart');
  const secondRoom = crypt.manifest.rooms[1];
  if (secondRoom === undefined) throw new Error('the sample needs a second room for the delayed return');
  for (const slot of secondRoom.lockSlots) {
    await open.first().click();
    await submitAnswer(page, correctAnswerFor(crypt, slot.primaryQuestion));
    await continueButton(page).click();
  }
  const returning = room.getByRole('button', { name: `Haunted: ${concept}` });
  await expect(returning).toBeVisible();
  await returning.click({ timeout: 5000 });
  await answerOpenPanel(page, true);
  await continueButton(page).click();
  await expect(returning).toHaveCount(0);
  await expect(room.getByRole('img', { name: 'Recalled on retry' })).toBeVisible();
  await expectAnnounced(page, `${concept} has returned.`, 40_000);
});
