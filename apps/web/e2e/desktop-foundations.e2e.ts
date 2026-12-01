import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { FRONT_OF_HOUSE_COPY, LANDING_COPY } from '@escape-the-crypt/core';
import { gotoDesk } from './desk-nav';
import { tabTo } from './keyboard-answers';

test('touch-only deep links show the desktop notice without booting the app', async ({ page }) => {
  const copy = LANDING_COPY.desktopNotice;
  const appRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/\/(?:assets\/app-[^/]+\.js|src\/app\.tsx)$/.test(path)) appRequests.push(path);
  });
  await page.addInitScript((site) => {
    const match = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const result = match(query);
      if (query === '(hover: none) and (pointer: coarse)') {
        Object.defineProperty(result, 'matches', { value: true });
      }
      return result;
    };
    let writes = 0;
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          writes += 1;
          if (writes === 1 || value !== site) throw new Error('Clipboard write rejected');
        },
      },
    });
  }, copy.site);
  await page.goto('/ingest');
  await expect(page.getByRole('heading', { name: copy.heading })).toBeVisible();
  await expect(page.getByRole('link', { name: copy.site })).toHaveAttribute('href', copy.site);
  const button = page.getByRole('button', { name: copy.copy });
  await button.click();
  await expect(page.getByRole('status')).toHaveText(copy.copyFailed);
  await button.click();
  await expect(page.getByRole('status')).toHaveText(copy.copied);
  await expect(page.locator('.ingest-paste')).toHaveCount(0);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
  expect(appRequests).toEqual([]);
});

test('a narrow desktop window scrolls the 1024px stage and keeps the desk keyboard-accessible', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  await gotoDesk(page);
  const stage = page.locator('.desktop-stage');
  await expect(stage).toHaveCSS('min-width', '1024px');
  expect(await page.evaluate(() => {
    window.scrollTo(200, 0);
    return window.scrollX;
  })).toBe(200);
  const bring = page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.bringNotes });
  await tabTo(page, bring);
  await page.keyboard.press('Enter');
  await expect(page.locator('.ingest-paste textarea')).toBeVisible();
});
