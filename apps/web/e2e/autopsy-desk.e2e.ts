import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { AUTOPSY_SCROLL_COPY, CRYPT_KEEPER_COPY, FINAL_DOOR_BUTTON_TEXT, RECALL_COPY, ROOM_CHAPTER_COPY, ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { enterCrypt, skipEndgameClip, skipRecall } from './crypt-helpers';
import { skipRooms } from './haunting-flows';
import { enterDoor, skipFirstSeal, startSample } from './sample-nav';

// Step 8: the Autopsy on the full-window desk, the Autopsy you watch, the escape view's voice, and
// the recall polish (seal labels clear of ghosts, one live message per action).
async function toEscape(page: Page): Promise<void> {
  await startSample(page, 'human-heart', 'click');
  await skipRooms(page, 'click');
  await page.getByRole('button', { name: FINAL_DOOR_BUTTON_TEXT, exact: true }).click();
  await skipEndgameClip(page);
  await skipRecall(page);
  for (let i = 0; i < 12 && (await page.locator('.final-door__seal-button').count()) > 0; i += 1) await skipFirstSeal(page, 'click');
  await skipEndgameClip(page);
  await expect(page.getByTestId('escape-view')).toBeVisible();
}
const live = (page: Page) => page.getByTestId('room-live-region');

for (const viewport of [{ width: 1024, height: 640 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`the Autopsy fills the desk at ${viewport.width}x${viewport.height}, scrolls inside and rolls up to the stack`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await toEscape(page);
    await page.getByRole('button', { name: ROOM_PLAY_LABELS.openAutopsy, exact: true }).click();
    const desk = page.locator('.autopsy-desk--live');
    await expect(desk).toBeVisible();
    const box = await desk.boundingBox();
    expect(box).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    const page_ = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
    expect(page_.w).toBeLessThanOrEqual(viewport.width);
    expect(page_.h).toBeLessThanOrEqual(viewport.height);
    // The desk's props are there, dimmed; the scroll sits inside the window and scrolls on its own.
    await expect(desk.locator('.autopsy-desk__prop')).toHaveCount(4);
    expect(await desk.locator('.autopsy-desk__props').evaluate((el) => getComputedStyle(el).filter)).toContain('brightness');
    const body = page.locator('.autopsy-scroll__body');
    const scroll = await page.getByTestId('autopsy-scroll').boundingBox();
    expect((scroll?.x ?? -1) >= 0 && (scroll?.y ?? -1) >= 0).toBe(true);
    expect((scroll?.x ?? 0) + (scroll?.width ?? 0)).toBeLessThanOrEqual(viewport.width);
    expect((scroll?.y ?? 0) + (scroll?.height ?? 0)).toBeLessThanOrEqual(viewport.height);
    expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    // "Show source excerpt" has its own line under the concept.
    const entry = page.locator('.autopsy-entry').first();
    const mark = await entry.locator('.autopsy-outcome').boundingBox();
    const show = await entry.getByRole('button', { name: ROOM_PLAY_LABELS.showExcerpt }).boundingBox();
    expect(show?.y ?? 0).toBeGreaterThanOrEqual((mark?.y ?? 0) + (mark?.height ?? 0) - 1);
    // Rolled up: the scroll goes onto the stack and the desk is back, without the title.
    await page.getByRole('button', { name: AUTOPSY_SCROLL_COPY.roll }).click();
    await expect(page.locator('[data-prop="crypt-stack"]')).toBeFocused();
    await expect(page.getByTestId('title-screen')).toHaveCount(0);
    await expect(desk).toHaveCount(0);
  });
}

for (const motion of ['no-preference', 'reduce'] as const) {
  test(`the Autopsy you watch, reduced motion ${motion === 'reduce' ? 'on' : 'off'}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: motion });
    await toEscape(page);
    await page.getByRole('button', { name: ROOM_PLAY_LABELS.openAutopsy, exact: true }).click();
    const rows = page.locator('.autopsy-counts li');
    const verdict = page.getByTestId('autopsy-verdict');
    if (motion === 'no-preference') {
      // The rows come one by one, then the verdict, then the caption.
      await expect(rows.first()).toHaveAttribute('data-revealed', 'true', { timeout: 1000 });
      await expect(rows.last()).toHaveAttribute('data-revealed', 'false');
      await expect(verdict).toHaveAttribute('data-shown', 'false');
    }
    await expect(rows.last()).toHaveAttribute('data-revealed', 'true', { timeout: 3000 });
    await expect(verdict).toHaveAttribute('data-shown', 'true', { timeout: 3000 });
    // Every concept of this skipped run is due for review, so a ghost is left: haunted.
    await expect(verdict).toHaveText(AUTOPSY_SCROLL_COPY.verdictHaunted);
    await expect(page.getByTestId('crypt-keeper')).toContainText(motion === 'reduce' ? CRYPT_KEEPER_COPY.autopsy : 'Here is', { timeout: 3000 });
    await expect(live(page)).toHaveText(CRYPT_KEEPER_COPY.autopsy, { timeout: 5000 });
    // The final recall line stays outside the outcome counts.
    await expect(page.locator('.autopsy-counts')).not.toContainText('Final recall');
    await expect(page.getByTestId('autopsy-recall')).toHaveText('Final recall: HEART (skipped)');
  });
}

test('the escape view is heard once, and focus waits on Open the Autopsy', async ({ page }) => {
  test.setTimeout(90_000);
  await toEscape(page);
  const button = page.getByRole('button', { name: ROOM_PLAY_LABELS.openAutopsy, exact: true });
  await expect(button).toBeFocused();
  await expect(page.getByRole('heading', { name: ROOM_CHAPTER_COPY.escaped })).toBeVisible();
  await expect(live(page)).toHaveText(`${ROOM_CHAPTER_COPY.escaped} ${CRYPT_KEEPER_COPY.escape}`, { timeout: 10_000 });
  // No room caption is left over to cover the button.
  await expect(page.getByTestId('crypt-keeper')).toHaveCount(0);
  // It holds on the daylight doorway (the escape clip's poster), not the room.
  const src = await page.locator('.final-door__escape-bg-img').getAttribute('src');
  expect(src).toBe('/art/motion/escape-poster.webp');
});

for (const viewport of [{ width: 1024, height: 640 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`a haunted seal's label never touches another seal's ghost at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterCrypt(page);
    await skipRooms(page, 'click');
    await enterDoor(page, 'click');
    const hits = await page.evaluate(() => {
      const seals = [...document.querySelectorAll('.final-door__art .final-door__seal')];
      const out: string[] = [];
      for (const seal of seals) {
        if (seal.getAttribute('data-haunted') !== 'true') continue;
        const label = seal.querySelector('.final-door__seal-label')?.getBoundingClientRect();
        for (const other of seals) {
          if (other === seal) continue;
          const ghost = other.querySelector('[data-testid="seal-ghost"]')?.getBoundingClientRect();
          if (label === undefined || ghost === undefined) continue;
          if (label.left < ghost.right && ghost.left < label.right && label.top < ghost.bottom && ghost.top < label.bottom) {
            out.push(seal.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '?');
          }
        }
      }
      return { out, haunted: seals.filter((s) => s.getAttribute('data-haunted') === 'true').length };
    });
    expect(hits.haunted).toBeGreaterThan(0);
    expect(hits.out).toEqual([]);
  });
}

test('the recall card says each action once, and always the latest one', async ({ page }) => {
  test.setTimeout(90_000);
  await startSample(page, 'human-heart', 'click');
  await skipRooms(page, 'click');
  await page.getByRole('button', { name: FINAL_DOOR_BUTTON_TEXT, exact: true }).click();
  await skipEndgameClip(page);
  const card = page.getByTestId('recall-card');
  await expect(card).toBeVisible();
  const sigil = card.getByTestId('recall-tray-sigil').first();
  const letter = ((await sigil.textContent()) ?? '').replace(/\s+/g, ' ').trim().slice(6, 7);
  await sigil.click();
  await expect(live(page)).toHaveText(RECALL_COPY.announce.picked(letter));
  await card.getByTestId('recall-slot').first().click();
  // At once, not after the earlier line has had its turn.
  await expect(live(page)).toHaveText(RECALL_COPY.announce.placed(letter, 1), { timeout: 500 });
  await card.locator('.recall-card__return').first().click();
  await expect(live(page)).toHaveText(RECALL_COPY.announce.returned(letter), { timeout: 500 });
});
