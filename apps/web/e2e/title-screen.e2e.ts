import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ENTER_CRYPT_LABEL, FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';

const copy = FRONT_OF_HOUSE_COPY;
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test('first visit: accessible title, keyboard Enter focuses the desk, reload goes straight there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const title = page.locator('.title-screen');
  await title.getByRole('heading', { name: copy.hub.title, level: 1 }).waitFor();
  await expect(title.getByRole('listitem')).toHaveText([copy.hub.bringNotes, copy.intro.question, copy.intro.escape]);
  await expect(page.getByRole('main')).toHaveCount(1);
  const poster = title.locator('img');
  await expect(poster).toHaveAttribute('src', /\/art\/motion\/title-poster\.webp$/);
  await expect.poll(() => poster.evaluate((image) => image instanceof HTMLImageElement && image.naturalWidth)).toBeGreaterThan(0);
  await expect(title.locator('video, .title-screen__lightning')).toHaveCount(0);
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations).toEqual([]);

  const enter = title.getByRole('button', { name: ENTER_CRYPT_LABEL, exact: true });
  await page.keyboard.press('Tab');
  await expect(enter).toBeFocused();
  await page.keyboard.press('Enter');
  const desk = page.getByRole('navigation', { name: copy.hub.menuLabel });
  await expect(desk).toBeVisible();
  await expect(page.getByRole('heading', { name: copy.hub.title, level: 1 })).toBeFocused();

  await page.reload();
  await expect(desk).toBeVisible();
  await expect(title).toHaveCount(0);
});

test('Skip intro opens the desk without waiting for media and stays skipped on return', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: copy.intro.skip }).click();
  const desk = page.getByRole('navigation', { name: copy.hub.menuLabel });
  await expect(desk).toBeVisible();
  await page.goto('/');
  await expect(desk).toBeVisible();
  await expect(page.getByRole('button', { name: copy.intro.skip })).toHaveCount(0);
});

test('a fresh direct ingest link bypasses the title and Back opens the desk', async ({ page }) => {
  await page.goto('/ingest');
  await expect(page.getByRole('heading', { name: copy.bring.title, level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: copy.intro.skip })).toHaveCount(0);
  await page.getByRole('link', { name: copy.bring.back }).click();
  await expect(page.getByRole('navigation', { name: copy.hub.menuLabel })).toBeVisible();
});

test('a blocked intro preference never prevents opening the desk', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => { throw new DOMException('Storage is blocked', 'SecurityError'); },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: copy.intro.skip }).click();
  await expect(page.getByRole('navigation', { name: copy.hub.menuLabel })).toBeVisible();
});
