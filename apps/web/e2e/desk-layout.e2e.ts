import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { BRING_NOTES_COPY, FRONT_OF_HOUSE_COPY, GENERATION_COPY, INGEST_UI_COPY, ROOM_SHELL_COPY, STATIONS_GUIDE_COPY } from '@escape-the-crypt/core';
import { gotoDesk } from './desk-nav';

// Layout checks at the three supported desktop sizes: the sample chest, the notes book and the
// stations guide. Played on the live site, these were the places where text overlapped or scrolled.
const SIZES = [{ width: 1024, height: 640 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }];
interface Box { readonly name: string; readonly x: number; readonly y: number; readonly width: number; readonly height: number }
const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

/** Every visible text box and tag in the open chest: the heading row, the caption and each scroll's tag. */
async function chestBoxes(page: Page): Promise<Box[]> {
  return page.getByRole('dialog').evaluate((dialog) => {
    const boxes: Box[] = [];
    const selectors = ['.desk-hub__dialog-header h2', '.desk-hub__dialog-header button', '.desk-hub__sample-caption', '.sample-shelf__tag'];
    for (const node of dialog.querySelectorAll<HTMLElement>(selectors.join(', '))) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(node).visibility === 'hidden') continue;
      boxes.push({ name: node.textContent ?? node.className, x: r.x, y: r.y, width: r.width, height: r.height });
    }
    // Any other visible text inside the scrolls would be a second tag.
    for (const li of dialog.querySelectorAll('.sample-shelf--illustrated li')) {
      const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
        const parent = text.parentElement;
        if (parent === null || parent.closest('.sample-shelf__tag, .sample-shelf__hidden') !== null) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        const r = range.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) boxes.push({ name: `stray: ${text.textContent ?? ''}`, x: r.x, y: r.y, width: r.width, height: r.height });
      }
    }
    return boxes;
  });
}

test.describe('the sample chest', () => {
  for (const viewport of SIZES) {
    test(`one tag per scroll, titles on at most 2 lines, no text overlaps at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await gotoDesk(page);
      await page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
      const shelf = page.getByTestId('sample-shelf');
      await expect(shelf).toHaveClass(/sample-shelf--illustrated/);
      await expect(shelf.locator('.sample-shelf__tag')).toHaveText(['The human heart · Short', 'How HTTPS keeps a connection private · Standard', 'The printing press · Long']);
      await expect(shelf.getByText('Sample crypt', { exact: true })).toHaveCount(0);
      await expect(shelf.getByRole('button', { name: 'Enter the crypt: The human heart Sample crypt', exact: true })).toBeVisible();
      const boxes = await chestBoxes(page);
      expect(boxes.filter((box) => box.name.startsWith('stray:'))).toEqual([]);
      for (const box of boxes) {
        expect(box.x, box.name).toBeGreaterThanOrEqual(0);
        expect(box.y, box.name).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, box.name).toBeLessThanOrEqual(viewport.width);
        expect(box.y + box.height, box.name).toBeLessThanOrEqual(viewport.height);
      }
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) expect(overlaps(a, b), `"${a.name}" and "${b.name}"`).toBe(false);
      }
      // The scrolls themselves never touch either, and each one fills a fair part of the chest.
      const scrolls = await shelf.locator('li').evaluateAll((items) => items.map((li) => {
        const r = li.getBoundingClientRect();
        return { name: li.textContent ?? '', x: r.x, y: r.y, width: r.width, height: r.height };
      }));
      for (const [i, a] of scrolls.entries()) {
        expect(a.width).toBeGreaterThan(viewport.width * 0.3);
        for (const b of scrolls.slice(i + 1)) expect(overlaps(a, b), `scroll "${a.name}" and "${b.name}"`).toBe(false);
      }
      const lines = await shelf.locator('.sample-shelf__tag').evaluateAll((tags) => tags.map((tag) => {
        const style = getComputedStyle(tag);
        const inner = tag.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        return Math.round(inner / parseFloat(style.lineHeight));
      }));
      for (const count of lines) expect(count).toBeLessThanOrEqual(2);
    });
  }
});

test.describe('the notes book at 1280x720', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('fits both pages with the example notes loaded, and Generate is in view after Confirm', async ({ page }) => {
    await page.goto('/ingest');
    await page.locator('.bring--top').waitFor();
    const left = page.locator('.book-page').first();
    const right = page.locator('.book-page').nth(1);
    await right.getByRole('button', { name: BRING_NOTES_COPY.useExample }).click();
    await expect(left.getByRole('heading', { name: INGEST_UI_COPY.privacyTitle })).toBeVisible();
    await expect(left.getByRole('heading', { name: INGEST_UI_COPY.previewTitle })).toBeInViewport();
    await expect(left.locator('.ingest-pdf')).toBeVisible();
    const confirm = left.getByRole('button', { name: INGEST_UI_COPY.confirm });
    await expect(confirm).toBeInViewport({ ratio: 1 });
    await expect(right.getByRole('textbox', { name: INGEST_UI_COPY.pasteLabel })).toBeInViewport({ ratio: 1 });
    const scrolls = async (): Promise<boolean[]> => page.locator('.book-page').evaluateAll((pages) =>
      pages.map((node) => node.scrollHeight > node.clientHeight + 1));
    expect(await scrolls()).toEqual([false, false]);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    // The paragraphs scroll inside their own box instead.
    await expect(left.locator('.ingest-preview-units')).toHaveCSS('overflow-y', 'auto');
    await confirm.click();
    await expect(right.getByTestId('run-settings')).toBeVisible();
    await expect(right.getByRole('button', { name: GENERATION_COPY.generateButton })).toBeInViewport({ ratio: 1 });
    await expect(right.getByRole('button', { name: BRING_NOTES_COPY.trySample })).toBeInViewport({ ratio: 1 });
    expect(await scrolls()).toEqual([false, false]);
  });
});

test.describe('the stations guide', () => {
  for (const viewport of SIZES.slice(0, 2)) {
    test(`fits without a scrollbar at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await gotoDesk(page);
      await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
      await page.getByRole('button', { name: STATIONS_GUIDE_COPY.menuButton, exact: true }).click();
      const sheet = page.locator('dialog.modal-sheet');
      await expect(sheet).toBeVisible();
      const fit = await sheet.evaluate((node) => ({ scroll: node.scrollHeight, client: node.clientHeight, bottom: node.getBoundingClientRect().bottom }));
      expect(fit.scroll, JSON.stringify(fit)).toBeLessThanOrEqual(fit.client);
      expect(fit.bottom).toBeLessThanOrEqual(viewport.height);
      // The same sheet before a descent adds the card line, the tick and Begin.
      await page.keyboard.press('Escape');
      await page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
      await page.getByRole('button', { name: 'Enter the crypt: The human heart Sample crypt', exact: true }).click();
      await expect(page.getByRole('heading', { name: STATIONS_GUIDE_COPY.beforeDescent })).toBeVisible();
      const before = await sheet.evaluate((node) => ({ scroll: node.scrollHeight, client: node.clientHeight, bottom: node.getBoundingClientRect().bottom }));
      expect(before.scroll, JSON.stringify(before)).toBeLessThanOrEqual(before.client);
      expect(before.bottom).toBeLessThanOrEqual(viewport.height);
    });
  }

  test('still scrolls in a window smaller than the supported sizes', async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 400 });
    await gotoDesk(page);
    await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
    await page.getByRole('button', { name: STATIONS_GUIDE_COPY.menuButton, exact: true }).click();
    await expect(page.locator('dialog.modal-sheet')).toHaveCSS('overflow-y', 'auto');
  });
});
