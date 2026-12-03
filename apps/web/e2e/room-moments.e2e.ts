import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ROOM_CHAPTER_COPY, ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import { correctAnswerFor, passRoomDoor, submitAnswer } from './crypt-helpers';
import { answerOpenPanel, continueButton } from './haunting-flows';
import { buildSample, findTarget, panelSlot, routeTo, startSample } from './sample-nav';
// Step 5 room moments: zoom into a station, the reveal before the evidence, the ghost as antagonist,
// the short evidence, the rune boxes and the close-ups' moving parts. Each with and without motion.
test.use({ viewport: { width: 1280, height: 720 } });
const stage = (page: Page) => page.getByTestId('art-stage');
const openLocks = (page: Page) => page.locator('.room-screen__lock-button[data-status="open"]');
async function openPanelOf(page: Page, selector: string): Promise<boolean> {
  const count = await openLocks(page).count();
  for (let i = 0; i < count; i += 1) {
    await openLocks(page).nth(i).click();
    if ((await panelSlot(page).locator(selector).count()) > 0) return true;
    await page.keyboard.press('Escape');
    await expect(panelSlot(page).locator('.question-panel')).toHaveCount(0);
  }
  return false;
}
for (const motion of ['no-preference', 'reduce'] as const) {
  const moving = motion === 'no-preference';
  test.describe(`room moments, reduced motion ${moving ? 'off' : 'on'}`, () => {
    test.use({ reducedMotion: motion });
    test('a station zooms in, a right answer opens the lock first, and the evidence is short', async ({ page }) => {
      await startSample(page, 'human-heart', 'click');
      await openLocks(page).first().click();
      await expect(stage(page)).toHaveAttribute('data-zoom', 'in');
      const transform = await stage(page).evaluate((el) => getComputedStyle(el).transform);
      if (moving) await expect(page.locator('.lock-overlay[data-zoomed="true"]')).toHaveCount(1);
      else {
        expect(transform).toBe('none');
        await expect(page.locator('.lock-overlay[data-zoomed="true"]')).toHaveCount(0);
      }
      await answerOpenPanel(page, true);
      if (moving) {
        await expect(page.getByTestId('lock-bloom')).toHaveCount(1);
        await expect(page.locator('.lock-overlay__paper[data-hold="true"]')).toHaveCount(1);
      } else await expect(page.getByTestId('lock-bloom')).toHaveCount(0);
      await expect(page.getByTestId('lock-closeup')).toHaveAttribute('data-state', 'open');
      await expect(page.locator('.lock-overlay__paper[data-hold="true"]')).toHaveCount(0, { timeout: 2000 });
      // Only the passage that proves it, its proving line marked; the rest folded; Continue in view.
      const proof = page.getByTestId('evidence-proof');
      await expect(proof.locator('mark')).not.toBeEmpty();
      await expect(page.getByTestId('evidence-why')).toBeVisible();
      const more = page.locator('.evidence-panel__more');
      if ((await more.count()) > 0) {
        await expect(more.locator('summary')).toHaveText(ROOM_PLAY_LABELS.evidenceAllOptions);
        await expect(more.locator('.evidence-panel__excerpt').first()).toBeHidden();
      }
      await expect(continueButton(page)).toBeInViewport({ ratio: 1 });
      await continueButton(page).click();
      await expect(stage(page)).not.toHaveAttribute('data-zoom', 'in');
      // Solved: a warm glow, and no outline traced around the station.
      const solved = page.locator('.room-hotspot[data-status="solved"]');
      await expect(solved).toHaveCount(1);
      await expect(solved).toHaveCSS('outline-style', 'none');
    });
    test('a wrong answer bursts a ghost out; it follows, haunts a station when due, and is banished', async ({ page }) => {
      test.setTimeout(90_000);
      await startSample(page, 'human-heart', 'click');
      await openLocks(page).first().click();
      await answerOpenPanel(page, false);
      await continueButton(page).click();
      // The burst comes first, then the chapter card.
      // Under reduced motion the ghost simply appears: no burst and no darkening.
      await expect(page.locator('[data-ghost]')).toHaveCount(1);
      await expect(page.locator('.haunt-position--burst')).toHaveCount(moving ? 1 : 0);
      await expect(page.getByTestId('haunt-chill')).toHaveCount(moving ? 1 : 0);
      if (moving) {
        const name = await page.locator('.haunt-position--burst').evaluate((el) => getComputedStyle(el).animationName);
        expect(name).toBe('haunt-burst');
      }
      const chapter = page.getByTestId('chapter-card').filter({ hasText: ROOM_CHAPTER_COPY.wrong });
      await expect(chapter).toBeVisible();
      // The card is centred in the room, and the Crypt Keeper's caption waits for it.
      const card = await chapter.boundingBox();
      expect(Math.abs((card?.x ?? 0) + (card?.width ?? 0) / 2 - 640)).toBeLessThan(4);
      expect(Math.abs((card?.y ?? 0) + (card?.height ?? 0) / 2 - 360)).toBeLessThan(4);
      await expect(page.getByTestId('crypt-keeper')).toHaveCount(0);
      await chapter.getByRole('button', { name: ROOM_CHAPTER_COPY.dismiss }).click();
      // Wrong: a cold tint and no broken seal (that is for a skip).
      const wrong = page.locator('.room-hotspot[data-result="wrong"]');
      await expect(wrong).toHaveCount(1);
      await expect(wrong.locator('.room-screen__broken-seal')).toHaveCount(0);
      const ghost = page.getByRole('button', { name: /returns later/ });
      await expect(ghost).toHaveCount(1);
      // Laid-out size, not the burst's scale.
      const drift = await ghost.evaluate((el) => (el as HTMLElement).offsetWidth);
      expect(drift).toBeGreaterThanOrEqual(80);
      // The text list is for screen readers only, and holds no focus stop.
      await expect(page.getByTestId('ghost-list')).toHaveClass(/visually-hidden/);
      await expect(page.getByTestId('ghost-list').getByRole('button')).toHaveCount(0);
      const label = await ghost.getAttribute('aria-label');
      const concept = (label ?? '').replace(/, returns later$/, '');
      await openLocks(page).first().click();
      await answerOpenPanel(page, true);
      await continueButton(page).click();
      await page.getByRole('button', { name: ROOM_PLAY_LABELS.nextRoom }).click();
      await passRoomDoor(page);
      await expect(page.getByRole('button', { name: label ?? '' })).toBeVisible();
      const crypt = buildSample('human-heart');
      for (const slot of crypt.manifest.rooms[1]?.lockSlots ?? []) {
        await openLocks(page).first().click();
        await submitAnswer(page, correctAnswerFor(crypt, slot.primaryQuestion));
        await continueButton(page).click();
      }
      await expect(page.getByTestId('ghost-waits')).toHaveText('A ghost waits: answer it to open the way');
      const returning = page.getByRole('button', { name: `Haunted: ${concept}` });
      await expect(returning).toBeFocused();
      const settled = await returning.evaluate((el) => (el as HTMLElement).offsetWidth);
      expect(settled).toBeGreaterThan(drift);
      if ((await returning.getAttribute('data-possession')) === 'true') {
        await expect(page.locator('.station-tag[data-haunted="true"]')).toHaveText(`Haunted: ${concept}`);
      }
      await returning.click();
      await answerOpenPanel(page, true);
      await continueButton(page).click();
      await expect(page.getByTestId('ghost-banished')).toHaveText(`Banished: ${concept}`);
      await expect(page.getByRole('img', { name: 'Recalled on retry' })).toBeVisible();
      await expect(page.getByTestId('ghost-waits')).toHaveCount(0);
    });
    test('the Rune Tablet fills a box per letter, and the planchette moves to the chosen option', async ({ page }) => {
      await startSample(page, 'human-heart', 'click');
      if (await openPanelOf(page, '.rune-cipher-panel')) {
        await panelSlot(page).getByLabel('Your answer').fill('ab');
        await expect(page.getByTestId('rune-carving').locator('span[data-filled="true"]')).toHaveText(['a', 'b']);
        await page.keyboard.press('Escape');
      }
      expect(await openPanelOf(page, '.seance-board-panel')).toBe(true);
      const planchette = page.locator('[data-part="planchette"]');
      await expect(planchette).toHaveAttribute('data-visible', 'true');
      await expect(planchette).toHaveAttribute('data-option', 'rest');
      await panelSlot(page).locator('input[type="radio"]').nth(1).check();
      await expect(planchette).toHaveAttribute('data-option', '1');
      const duration = await planchette.evaluate((el) => getComputedStyle(el).transitionDuration);
      expect(duration.split(',').every((d) => d.trim() === '0s')).toBe(!moving);
    });
    test('the dial face turns on + and -', async ({ page }) => {
      const crypt = buildSample('https');
      await startSample(page, 'https', 'click');
      await routeTo(page, crypt, findTarget(crypt, 'combination-dial'), 'click');
      const dial = page.locator('[data-part="dial"]');
      await expect(dial).toHaveAttribute('data-visible', 'true');
      await panelSlot(page).getByRole('button', { name: /^Increase ones wheel/ }).click();
      await expect(dial).toHaveAttribute('data-turns', '1');
      await panelSlot(page).getByRole('button', { name: /^Decrease ones wheel/ }).click();
      await panelSlot(page).getByRole('button', { name: /^Decrease ones wheel/ }).click();
      await expect(dial).toHaveAttribute('data-turns', '-1');
    });
  });
}
