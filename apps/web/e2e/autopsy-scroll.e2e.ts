import { expect, test } from '@playwright/test';
import { AUTOPSY_OUTCOME_ORDER, AUTOPSY_SCROLL_COPY as copy } from '@escape-the-crypt/core';
import { enterCrypt } from './crypt-helpers';
import { openAutopsy, skipRooms, skipSealsToEscape } from './haunting-flows';
import { enterDoor, startSample } from './sample-nav';

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the Autopsy stays on the desk and returns focus to the stack (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    if (reducedMotion === 'reduce') {
      await page.route(/\/art\/(?:parchment\/(?:sheet-tile|scroll-(?:top|bottom|rolled))|desk-top\/desktop\/background-dawn)\.webp$/, (route) => route.abort());
    }
    if (reducedMotion === 'reduce') await enterCrypt(page);
    else await startSample(page, 'human-heart', 'click');
    await skipRooms(page, 'click');
    await enterDoor(page, 'click');
    await skipSealsToEscape(page, 'click');
    await openAutopsy(page, 'click');

    const scroll = page.getByTestId('autopsy-scroll');
    const body = scroll.locator('.autopsy-scroll__body');
    const top = scroll.locator('.autopsy-scroll__rod--top');
    const roll = scroll.getByRole('button', { name: copy.roll });
    await expect(body).toBeFocused();
    await expect(scroll.locator('.autopsy-counts li')).toHaveCount(AUTOPSY_OUTCOME_ORDER.length);
    expect(await scroll.locator('.autopsy-counts li').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-outcome'))))
      .toEqual(AUTOPSY_OUTCOME_ORDER);
    await expect(scroll.getByRole('region', { name: copy.rooms })).toBeVisible();
    await expect(scroll.getByRole('region', { name: copy.review }).locator('blockquote').first()).not.toBeEmpty();
    await expect(scroll.getByTestId('autopsy-challenged-questions')).toHaveText(`${copy.challenges}: 0`);

    if (reducedMotion === 'reduce') {
      await expect(scroll).toHaveCSS('animation-name', 'none');
      await expect(top.locator('img')).toHaveCount(0);
      await expect(body).toHaveCSS('background-image', 'none');
      await expect(scroll.locator('..')).toHaveAttribute('data-dawn', 'false');
      await page.keyboard.press('Escape');
    } else {
      await expect(top.locator('img')).toBeVisible();
      const before = await top.boundingBox();
      await roll.scrollIntoViewIfNeeded();
      expect(await body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      const after = await top.boundingBox();
      expect(after?.y).toBeCloseTo(before?.y ?? -1);
      await roll.click();
      await expect(page.locator('.autopsy-desk__drop img')).toBeVisible();
    }
    await expect(page.locator('[data-prop="crypt-stack"]')).toBeFocused();
    await expect(page).toHaveURL((url) => url.pathname === '/' && url.hash === '');
    await expect(scroll).toHaveCount(0);
  });
}
