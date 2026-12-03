import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';
import { enterCrypt, spectreColour } from './crypt-helpers';
import { gotoDesk } from './desk-nav';

// No traced outlines: hovering a desk prop or a station draws nothing around it, and keyboard focus
// shows the standard 2px --spectre-300 ring on the object's tag (or the station's tag marker).
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function tabUntil(page: Page, target: Locator): Promise<void> {
  // Start from nothing focused: a programmatic focus after a mouse click is not a keyboard focus.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error('Tab never reached the target');
}

/** The stroke and glow drawn by an element's outline polygon, if any. */
const polygonPaint = (target: Locator) => target.locator('polygon').evaluate((polygon) => {
  const style = getComputedStyle(polygon);
  return { stroke: style.stroke, filter: style.filter };
});

test('desk props: hover draws nothing, keyboard focus rings the parchment tag', async ({ page }) => {
  await gotoDesk(page);
  const chest = page.getByTestId('desk-top').getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle });
  const tag = chest.locator('.desk-top__tag');
  await chest.hover();
  expect(await polygonPaint(chest)).toEqual({ stroke: 'none', filter: 'none' });
  await expect(tag).toHaveCSS('outline-style', 'none');
  await expect(chest).toHaveCSS('outline-style', 'none');
  await page.mouse.move(0, 0);
  await tabUntil(page, chest);
  expect(await polygonPaint(chest)).toEqual({ stroke: 'none', filter: 'none' });
  await expect(chest).toHaveCSS('outline-style', 'none');
  await expect(tag).toHaveCSS('outline-style', 'solid');
  await expect(tag).toHaveCSS('outline-width', '2px');
  await expect(tag).toHaveCSS('outline-color', await spectreColour(page));
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
});

test('stations: hover draws nothing, keyboard focus rings the marker at the tag position', async ({ page }) => {
  await enterCrypt(page);
  const station = page.locator('.room-hotspot').first();
  await station.waitFor();
  const marker = station.locator('+ .room-hotspot__marker');
  await expect(page.locator('.room-hotspot__contour')).toHaveCount(0);
  await station.hover();
  await expect(marker).toBeHidden();
  await expect(station).toHaveCSS('outline-style', 'none');
  await page.mouse.move(0, 0);
  await tabUntil(page, station);
  await expect(marker).toBeVisible();
  await expect(marker).toHaveCSS('outline-style', 'solid');
  await expect(marker).toHaveCSS('outline-width', '2px');
  await expect(marker).toHaveCSS('outline-color', await spectreColour(page));
  // The marker sits at the bottom centre of the hotspot, where Step 4's station tag will go.
  const [box, mark] = await Promise.all([station.boundingBox(), marker.boundingBox()]);
  if (box === null || mark === null) throw new Error('no layout box');
  expect(Math.abs(mark.x + mark.width / 2 - (box.x + box.width / 2))).toBeLessThan(2);
  expect(Math.abs(mark.y + mark.height - (box.y + box.height))).toBeLessThan(2);
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
});
