import { expect, test } from '@playwright/test';
import { FRONT_OF_HOUSE_COPY, GENERATION_COPY, LETTER_COPY, STATIONS_GUIDE_COPY } from '@escape-the-crypt/core';
import { passGuide, skipDescent } from './crypt-helpers';
import { gotoDesk } from './desk-nav';
import { installFakeWorker, SAMPLE_NOTES } from './fake-worker';

// Step 2 polish from the live site: the letter spread on large windows, the notes-book legends, and
// a ready generated crypt that survives a reload.
const LARGE = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }];

test.describe('the letter spread', () => {
  for (const viewport of [{ width: 1024, height: 640 }, ...LARGE]) {
    test(`grid under the heading, 3 by 2, no page scrolls at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await gotoDesk(page);
      await page.locator('[data-prop="import-letter"]').click();
      const spread = page.getByTestId('letter-spread');
      await spread.waitFor();
      const layout = await spread.evaluate((node) => {
        const heading = node.querySelector('.stations-guide__heading')?.getBoundingClientRect();
        const grid = node.querySelector('.stations-guide__grid')?.getBoundingClientRect();
        const tops = [...node.querySelectorAll('[data-station]')].map((card) => Math.round(card.getBoundingClientRect().top));
        const pages = [...node.querySelectorAll('.letter-spread__page')].map((p) => p.scrollHeight - p.clientHeight);
        return { gap: grid !== undefined && heading !== undefined ? grid.top - heading.bottom : null, tops, pages };
      });
      expect(layout.gap).not.toBeNull();
      expect(layout.gap ?? 999).toBeGreaterThanOrEqual(0);
      expect(layout.gap ?? 999).toBeLessThanOrEqual(48);
      const firstRow = layout.tops.filter((top) => top === layout.tops[0]);
      expect(firstRow).toHaveLength(3);
      expect(new Set(layout.tops).size).toBe(2);
      for (const overflow of layout.pages) expect(overflow).toBeLessThanOrEqual(0);
      // The left page in two groups: the italic lore, then "How it works".
      await expect(spread.locator('.letter-spread__lore p')).toHaveText([...LETTER_COPY.lore]);
      await expect(spread.locator('.letter-spread__lore')).toHaveCSS('font-style', 'italic');
      await expect(spread.getByRole('heading', { name: LETTER_COPY.howHeading })).toBeVisible();
      await expect(spread.locator('.letter-spread__how li')).toHaveText([...LETTER_COPY.how]);
    });
  }

  test('the type grows with the window', async ({ page }) => {
    const size = async (width: number, height: number): Promise<number> => {
      await page.setViewportSize({ width, height });
      return page.getByTestId('letter-spread').evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    };
    await gotoDesk(page);
    await page.locator('[data-prop="import-letter"]').click();
    const small = await size(1280, 720);
    const large = await size(2560, 1440);
    expect(small).toBeGreaterThanOrEqual(16);
    expect(large).toBeGreaterThan(small * 1.4);
  });

  test('the menu guide is 3 by 2 as well', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await gotoDesk(page);
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: STATIONS_GUIDE_COPY.menuButton, exact: true }).click();
    const tops = await page.locator('dialog.modal-sheet [data-station]').evaluateAll((cards) => cards.map((c) => Math.round(c.getBoundingClientRect().top)));
    expect(tops.filter((top) => top === tops[0])).toHaveLength(3);
    expect(new Set(tops).size).toBe(2);
  });
});

test.describe('the notes book after Confirm', () => {
  for (const viewport of LARGE) {
    test(`"How long a crypt?" and "How many hints?" sit fully inside their boxes at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/ingest');
      await page.locator('.bring--top').waitFor();
      await page.getByRole('button', { name: 'Use example notes' }).click();
      await page.getByRole('button', { name: 'Confirm notes' }).click();
      const groups = page.getByTestId('run-settings').locator('fieldset');
      await expect(groups).toHaveCount(2);
      for (const group of await groups.all()) {
        const inside = await group.evaluate((fieldset) => {
          const box = fieldset.getBoundingClientRect();
          const legend = fieldset.querySelector('legend')?.getBoundingClientRect();
          // A legend left on the fieldset's border straddles it: its top is the box's top. Inside, it
          // starts below the border.
          const border = parseFloat(getComputedStyle(fieldset).borderTopWidth);
          return legend !== undefined && legend.top >= box.top + border + 1 && legend.bottom <= box.bottom && legend.left >= box.left && legend.right <= box.right;
        });
        expect(inside).toBe(true);
      }
    });
  }
});

test('a ready generated crypt is saved before Descend: after a reload it is in Your crypts and can be started', async ({ page }) => {
  test.setTimeout(60_000);
  await installFakeWorker(page, [{ status: 'running' }, { status: 'completed' }]);
  await page.goto('/ingest');
  await page.locator('.ingest-paste textarea').fill(SAMPLE_NOTES);
  await page.getByRole('button', { name: 'Confirm notes' }).click();
  await page.getByRole('button', { name: GENERATION_COPY.generateButton }).click();
  await page.getByTestId('dig-screen').getByRole('button', { name: FRONT_OF_HOUSE_COPY.dig.descend, exact: true }).waitFor({ timeout: 30_000 });
  // The crypt record is written as soon as it is ready; no run exists yet.
  await expect.poll(() => page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('escape-the-crypt');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const count = (store: string) => new Promise<number>((resolve) => {
      const request = db.transaction(store, 'readonly').objectStore(store).count();
      request.onsuccess = () => resolve(request.result);
    });
    const result = { crypts: await count('crypts'), runs: await count('runs') };
    db.close();
    return result;
  }), { timeout: 10_000 }).toEqual({ crypts: 1, runs: 0 });
  await page.reload();
  await gotoDesk(page);
  await page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle }).click();
  const card = page.getByTestId('book-card');
  await expect(card).toContainText(FRONT_OF_HOUSE_COPY.book.notesTitle(1));
  await card.getByRole('button', { name: 'Continue your crypt', exact: true }).click();
  await expect(page.getByRole('heading', { name: STATIONS_GUIDE_COPY.beforeDescent })).toBeFocused();
  await passGuide(page);
  await skipDescent(page);
  await page.locator('.room-screen__lock-button').first().waitFor();
});
