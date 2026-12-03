import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { startSample } from './sample-nav';

// Fixes from live play (Step 4 tags): tags never overlap each other, stay 24 px inside the room,
// never sit under the Crypt Keeper's caption, and their type grows with the room.
interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly text: string }

async function tagRects(page: Page): Promise<{ tags: Rect[]; stage: Rect; caption: Rect | null; font: number }> {
  return page.evaluate(() => {
    const rect = (el: Element): Rect => {
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, text: el.textContent ?? '' };
    };
    const tags = [...document.querySelectorAll('.station-tag')].map(rect);
    const stage = document.querySelector('[data-testid="art-stage"]');
    const caption = document.querySelector('[data-testid="crypt-keeper"]');
    const first = document.querySelector('.station-tag');
    return {
      tags,
      stage: stage === null ? { x: 0, y: 0, w: innerWidth, h: innerHeight, text: '' } : rect(stage),
      caption: caption === null ? null : rect(caption),
      font: first === null ? 0 : parseFloat(getComputedStyle(first).fontSize),
    };
  });
}
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const sample of ['human-heart', 'https', 'printing-press'] as const) {
  for (const viewport of [{ width: 1024, height: 640 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    test(`${sample} room 1 at ${viewport.width}x${viewport.height}: tags apart, inside, clear of the caption`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await startSample(page, sample, 'click');
      await expect(page.locator('.station-tag').first()).toBeVisible();
      // The room's entry caption shows once the chapter card has gone.
      await expect(page.getByTestId('crypt-keeper')).toBeVisible({ timeout: 10_000 });
      const { tags, stage, caption, font } = await tagRects(page);
      expect(tags.length).toBeGreaterThan(0);
      for (const [i, a] of tags.entries()) {
        expect(a.x - stage.x, a.text).toBeGreaterThanOrEqual(24 - 1);
        expect(a.y - stage.y, a.text).toBeGreaterThanOrEqual(24 - 1);
        expect(stage.x + stage.w - (a.x + a.w), a.text).toBeGreaterThanOrEqual(24 - 1);
        expect(stage.y + stage.h - (a.y + a.h), a.text).toBeGreaterThanOrEqual(24 - 1);
        if (caption !== null) expect(overlap(a, caption), `${a.text} under the caption`).toBe(false);
        for (const b of tags.slice(i + 1)) expect(overlap(a, b), `${a.text} / ${b.text}`).toBe(false);
      }
      if (viewport.width === 1920) expect(font).toBeGreaterThan(15.2 * 1.3);
      else expect(font).toBeGreaterThanOrEqual(15);
    });
  }
}
