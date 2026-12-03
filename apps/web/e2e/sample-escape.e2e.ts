import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ROOM_PLAY_LABELS, ROOM_SHELL_COPY, SAMPLE_IDS } from '@escape-the-crypt/core';
import { openLockName, skipEndgameClip, passRoomDoor } from './crypt-helpers';
import { answerByKeyboard, tabTo } from './keyboard-answers';
import { button, buildSample, enterDoor, skipLock, startSample } from './sample-nav';

// Every sample, played from the shelf to the Autopsy with the keyboard only, answering every question
// correctly. The answers come from the manifest the same builder produces for the app.

async function continueEvidence(page: Page): Promise<void> {
  await expect(page.locator('.evidence-panel__result[data-result="correct"]')).toBeVisible();
  await expect(page.locator('.evidence-panel__excerpt blockquote').first()).not.toBeEmpty();
  await tabTo(page, button(page, ROOM_PLAY_LABELS.continue));
  await page.keyboard.press('Enter');
}

for (const id of SAMPLE_IDS) {
  test(`keyboard only: ${id} from the shelf to the Autopsy`, async ({ page }) => {
    test.setTimeout(300_000);
    const crypt = buildSample(id);
    const roomCount = { 'human-heart': 2, https: 3, 'printing-press': 4 }[id];
    if (id === 'human-heart') await page.setViewportSize({ width: 1024, height: 640 });

    await startSample(page, id, 'keyboard');
    await expect(page.locator('.room-screen__entrance-hint')).toHaveText(ROOM_PLAY_LABELS.chooseLock);

    // The rooms, in order. After the last, the final door.
    for (const [index, room] of crypt.manifest.rooms.entries()) {
      await expect(page.locator('.room-screen__position')).toHaveText(`Room ${index + 1}/${roomCount}`);
      await expect(page.getByTestId('art-stage').locator('.room-screen__lock-button')).toHaveCount(2);
      if (index === 3) {
        await expect(page.locator('#room-screen-title')).toHaveText('Burial chamber');
        await expect(page.getByTestId('art-stage').locator('img[src*="/burial-chamber/"][src$="/background.webp"]')).toBeVisible();
      }
      for (const slot of room.lockSlots) {
        const lock = button(page, openLockName(slot.stationType));
        await tabTo(page, lock);
        await page.keyboard.press('Enter');
        await answerByKeyboard(page, slot.primaryQuestion, crypt.content);
        await continueEvidence(page);
        await expect(page.locator('.evidence-panel')).toHaveCount(0);
      }
      if (index < crypt.manifest.rooms.length - 1) {
        const nextRoom = button(page, ROOM_PLAY_LABELS.nextRoom);
        await expect(nextRoom).toHaveClass(/costume-seal/);
        await expect(page.getByTestId('art-stage').getByRole('button', { name: ROOM_PLAY_LABELS.nextRoom, exact: true })).toBeVisible();
        await tabTo(page, nextRoom);
        await page.keyboard.press('Enter');
        await passRoomDoor(page);
        const next = crypt.manifest.rooms[index + 1]?.lockSlots[0];
        if (next === undefined) throw new Error('next room has no lock');
        await expect(button(page, openLockName(next.stationType))).toBeVisible();
        await expect(page.locator('#room-screen-title')).toBeFocused();
        await expect.poll(() => page.getByTestId('art-stage').evaluate(
          (stage) => getComputedStyle(stage, '::after').animationName,
        )).toBe('room-reveal');
      }
    }
    await enterDoor(page, 'keyboard');
    const door = crypt.manifest.finalDoor.slots;
    await expect(page.locator('.final-door__seal')).toHaveCount(door.length);
    if (id === 'human-heart') {
      expect((await page.getByTestId('final-door').boundingBox())?.width).toBeGreaterThanOrEqual(1024);
      await expect(page.getByTestId('final-door').getByText(ROOM_SHELL_COPY.doorLocked)).toBeVisible();
    }
    for (const [index, slot] of door.entries()) {
      await tabTo(page, page.locator('.final-door__seal-button').first());
      await page.keyboard.press('Enter');
      await answerByKeyboard(page, slot.question, crypt.content);
      await expect(page.locator('.evidence-panel__citation').first()).toBeVisible();
      if (index === door.length - 1) await expect(page.getByTestId('escape-view')).toHaveCount(0);
      await continueEvidence(page);
    }

    // The escape view, then the Autopsy.
    await expect(page.getByTestId('escape-view')).toBeVisible();
    await skipEndgameClip(page);
    if (id === 'human-heart') {
      expect((await page.getByTestId('escape-view').boundingBox())?.width).toBeGreaterThanOrEqual(1024);
      await expect(page.getByTestId('escape-view').getByRole('button', { name: ROOM_SHELL_COPY.menu })).toBeVisible();
    }
    await tabTo(page, button(page, ROOM_PLAY_LABELS.openAutopsy));
    await page.keyboard.press('Enter');
    await page.getByTestId('autopsy-view').waitFor();
    await expect(page.locator('.autopsy-entry').first()).toBeVisible();
    if (id === 'human-heart') {
      await tabTo(page, button(page, ROOM_PLAY_LABELS.playAgain));
      await page.keyboard.press('Enter');
      await expect(page.locator('.room-screen__position')).toHaveText('Room 1/2');
      await button(page, ROOM_SHELL_COPY.menu).click();
      await expect(page.getByText(ROOM_SHELL_COPY.save.saved, { exact: true })).toBeVisible();
      await expect(page.getByTestId('save-banner')).toBeEmpty();
    }
  });
}

test('with reduced motion the next room has no reveal animation and its locks are usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const crypt = buildSample('https');
  await startSample(page, 'https', 'click');
  const [first, second] = crypt.manifest.rooms;
  const next = second?.lockSlots[0];
  if (first === undefined || next === undefined) throw new Error('sample must have two rooms with locks');
  for (const slot of first.lockSlots) await skipLock(page, slot, 'click');
  await button(page, ROOM_PLAY_LABELS.nextRoom).click();
  await passRoomDoor(page);
  await expect(page.locator('#room-screen-title')).toBeFocused();
  const lock = button(page, openLockName(next.stationType));
  await lock.waitFor();
  expect(await page.getByTestId('art-stage').evaluate(
    (stage) => getComputedStyle(stage, '::after').animationName,
  )).toBe('none');
  await lock.click();
  await expect(page.getByTestId('panel-slot').locator('.question-panel')).toBeVisible();
});
