import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { buildSample, findTarget, panelSlot, routeTo, startSample } from './sample-nav';

// Fixes from live play: the close-ups with moving layers (Séance Board planchette, Vault Dial face)
// never paint over the question paper, and an open close-up never gives the page scrollbars.

/** The mean brightness (0 to 255) of a 6 x 6 patch of the screen, read in the browser from a screenshot. */
async function brightness(page: Page, x: number, y: number): Promise<number> {
  const png = await page.screenshot({ clip: { x: x - 3, y: y - 3, width: 6, height: 6 } });
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('no 2d context');
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += 0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0);
    return sum / (data.length / 4);
  }, png.toString('base64'));
}

async function expectReadablePaper(page: Page, panel: string): Promise<void> {
  const paper = page.locator('.lock-overlay__paper');
  await expect(paper).toBeVisible();
  // Let the moving layers load and the fade-in finish.
  await page.waitForTimeout(1200);
  const box = await paper.boundingBox();
  if (box === null) throw new Error('no paper');
  // The paper's centre belongs to the paper, not to a close-up layer over it.
  const owner = await page.evaluate(([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.closest('.lock-overlay__paper') !== null,
    [box.x + box.width / 2, box.y + box.height / 2]);
  expect(owner).toBe(true);
  // On the centre line, inside the paper's own padding (the middle itself can be an answer button), the paper is light.
  expect(await brightness(page, box.x + 10, box.y + box.height / 2)).toBeGreaterThan(170);
  await expect(panelSlot(page).locator(`${panel} [class$="__prompt"]`)).toBeVisible();
  await expect(panelSlot(page).locator(`${panel} [class$="__prompt"]`)).not.toBeEmpty();
  // No page scrollbars while the zoomed room sits behind the close-up.
  const size = await page.evaluate(() => ({
    w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight,
  }));
  expect(size.w).toBeLessThanOrEqual(size.iw);
  expect(size.h).toBeLessThanOrEqual(size.ih);
}

for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test.describe(`close-ups at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test('the Séance Board keeps its paper readable and the page unscrolled', async ({ page }) => {
      await startSample(page, 'human-heart', 'click');
      const seance = page.getByRole('button', { name: /^The Séance Board:/ });
      await seance.click();
      await expect(page.locator('[data-part="planchette"]')).toHaveAttribute('data-visible', 'true');
      await expectReadablePaper(page, '.seance-board-panel');
    });
    test('the Vault Dial keeps its paper readable and the page unscrolled', async ({ page }) => {
      const crypt = buildSample('https');
      await startSample(page, 'https', 'click');
      await routeTo(page, crypt, findTarget(crypt, 'combination-dial'), 'click');
      await expect(page.locator('[data-part="dial"]')).toHaveAttribute('data-visible', 'true');
      await expectReadablePaper(page, '.combination-dial-panel');
    });
  });
}
