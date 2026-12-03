import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CRYPT_KEEPER_COPY, FIRST_CHAPTER_TAG_LINE, IMPORT_COPY, ROOM_PLAY_LABELS, ROOM_SHELL_COPY, STATIONS_GUIDE_COPY, STATION_COPY, STATION_TAG_COPY } from '@escape-the-crypt/core';
import type { LockType } from '@escape-the-crypt/core';
import { answerSlot, buildSampleCrypt, correctAnswerFor, enterCrypt, openLockName, roomOneSlots } from './crypt-helpers';

// Step 4: entering a room. Station tags, the Crypt Keeper's captions, the entry glint, the code
// effects, the dressing layer and a room that fills the window under a one-line HUD.
const crypt = buildSampleCrypt();
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
interface Rect { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

async function lightFirstCandle(page: Page): Promise<void> {
  const [first] = roomOneSlots(crypt);
  if (first === undefined) throw new Error('no slot');
  await answerSlot(page, first, correctAnswerFor(crypt, first.primaryQuestion));
  await page.getByRole('button', { name: ROOM_PLAY_LABELS.continue, exact: true }).click();
}

async function layout(page: Page) {
  return page.getByTestId('art-stage').evaluate((stage) => {
    const rect = (node: Element) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    return {
      tags: [...stage.querySelectorAll('[data-testid="station-tag"]')].map((node) => ({
        station: node.getAttribute('data-station') ?? '', live: node.getAttribute('data-live') === 'true', text: node.textContent ?? '', rect: rect(node),
      })),
      hotspots: [...stage.querySelectorAll('.room-hotspot')].map((node) => ({ station: node.getAttribute('data-lock') ?? '', rect: rect(node) })),
      exits: [...stage.querySelectorAll('.room-screen__exits')].map(rect),
    };
  });
}

for (const viewport of [{ width: 1024, height: 640 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`every station has its tag, and no tag covers another hotspot, at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterCrypt(page);
    const { tags: placed, hotspots } = await layout(page);
    const live = roomOneSlots(crypt).map((slot) => slot.stationType);
    expect(placed.filter((tag) => tag.live).map((tag) => [tag.station, tag.text]).sort())
      .toEqual(live.map((type) => [type, STATION_COPY[type].name]).sort());
    const sealed = placed.filter((tag) => !tag.live);
    expect(sealed.length).toBeGreaterThan(0);
    for (const tag of sealed) expect(tag.text).toBe(STATION_TAG_COPY.sealed);
    for (const tag of placed) {
      expect(tag.rect.x, tag.station).toBeGreaterThanOrEqual(0);
      expect(tag.rect.x + tag.rect.width, tag.station).toBeLessThanOrEqual(viewport.width);
      expect(tag.rect.y + tag.rect.height, tag.station).toBeLessThanOrEqual(viewport.height);
      for (const hotspot of hotspots) {
        if (hotspot.station === tag.station) continue;
        expect(overlaps(tag.rect, hotspot.rect), `${tag.station} tag over ${hotspot.station}`).toBe(false);
      }
    }
    // Each live station's name starts with the station name its tag shows.
    for (const type of live) await expect(page.getByRole('button', { name: openLockName(type as LockType), exact: true })).toBeVisible();
    for (const type of live) expect(openLockName(type).startsWith(STATION_COPY[type].name)).toBe(true);
    // The room fills the window, under a one-line HUD, with no page scroll.
    const stage = await page.getByTestId('art-stage').boundingBox();
    expect(stage).toMatchObject({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    const hud = await page.locator('.room-screen > .play-stage__hud').boundingBox();
    expect(hud?.height ?? 999).toBeLessThan(72);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);
    for (const hotspot of hotspots) expect(hotspot.rect.y, hotspot.station).toBeGreaterThanOrEqual((hud?.y ?? 0) + (hud?.height ?? 0) - 1);
  });
}

test('the HUD reads in one line and its Menu holds the desk, the guide, import, sound and the save status', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await enterCrypt(page);
  const hud = page.locator('.room-screen > .play-stage__hud');
  for (const text of ['Burial chamber', ROOM_SHELL_COPY.roomPosition(1, 1), ROOM_SHELL_COPY.locks(0, 2), ROOM_SHELL_COPY.returning(0)]) {
    await expect(hud.getByText(text, { exact: true })).toBeVisible();
  }
  const tops = await hud.locator('h1, .play-stage__progress > p, .play-menu > button').evaluateAll((nodes) =>
    nodes.map((node) => Math.round(node.getBoundingClientRect().top + node.getBoundingClientRect().height / 2)));
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(12);
  await hud.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
  for (const name of [ROOM_SHELL_COPY.returnToDesk, STATIONS_GUIDE_COPY.menuButton, IMPORT_COPY.button]) {
    await expect(hud.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await expect(hud.getByRole('button', { name: /^Sound: / })).toBeVisible();
  await expect(hud.getByText(/^Progress (saved|not saved)|^Saving progress/)).toBeVisible();
});

test('keyboard focus rings the station tag; axe is clean with tags and the caption', async ({ page }) => {
  await enterCrypt(page);
  const station = page.locator('.room-hotspot').first();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < 40 && !(await station.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
  await expect(station.locator('+ .station-tag')).toHaveCSS('outline-style', 'solid');
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
});

test.describe('the Crypt Keeper', () => {
  test('greets the first room in a typed line after the chapter card, read once by the live region', async ({ page }) => {
    await enterCrypt(page);
    const card = page.getByTestId('chapter-card');
    await expect(card).toContainText(FIRST_CHAPTER_TAG_LINE, { timeout: 10_000 });
    const strip = page.getByTestId('crypt-keeper');
    await expect(strip).toBeVisible({ timeout: 10_000 });
    await expect(card).toHaveCount(0);
    const typed = await strip.locator('.crypt-keeper__line > span').first().textContent();
    expect((typed ?? '').length).toBeLessThan(CRYPT_KEEPER_COPY.enterFirstRoom.length);
    // Read in full through the polite region as it starts, not letter by letter.
    await expect(page.getByTestId('room-live-region')).toHaveText(CRYPT_KEEPER_COPY.enterFirstRoom, { timeout: 1_500 });
    await expect(strip.locator('.crypt-keeper__line > span').first()).toHaveText(CRYPT_KEEPER_COPY.enterFirstRoom, { timeout: 4_000 });
    const box = await strip.boundingBox();
    const view = page.viewportSize();
    expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - (view?.width ?? 0) / 2)).toBeLessThan(2);
    await expect(strip).toHaveCount(0, { timeout: 6_000 });
  });

  test('shows its line in full at once under reduced motion, never over an open question, and marks a skip', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterCrypt(page);
    const strip = page.getByTestId('crypt-keeper');
    await expect(strip.locator('.crypt-keeper__line > span').first()).toHaveText(CRYPT_KEEPER_COPY.enterFirstRoom, { timeout: 10_000 });
    await expect(strip).toHaveCount(0, { timeout: 6_000 });
    const [first] = roomOneSlots(crypt);
    if (first === undefined) throw new Error('no slot');
    await page.getByRole('button', { name: openLockName(first.stationType), exact: true }).click();
    await expect(page.getByTestId('panel-slot').locator('.question-panel')).toBeVisible();
    await page.getByTestId('panel-slot').getByRole('button', { name: ROOM_PLAY_LABELS.skip, exact: true }).click();
    await expect(page.getByTestId('panel-slot').locator('.question-panel')).toHaveCount(0);
    await expect(strip).toHaveText(CRYPT_KEEPER_COPY.skip, { timeout: 6_000 });
  });
});

test.describe('code effects and dressing', () => {
  test('dressing-back sits between the background and the stations; mist under the controls; glints once per station', async ({ page }) => {
    await enterCrypt(page);
    const stage = page.getByTestId('art-stage');
    const order = await stage.evaluate((node) => [...node.children].map((child) => child.getAttribute('data-layer') ?? child.className));
    const background = order.indexOf('background');
    const dressing = order.indexOf('dressing-back');
    const firstLock = order.findIndex((name) => name === 'lock' || String(name).includes('sealed'));
    expect(background).toBe(0);
    expect(dressing).toBeGreaterThan(background);
    expect(firstLock === -1 || dressing < firstLock).toBe(true);
    await expect(stage.locator('img[data-layer="dressing-back"]')).toHaveJSProperty('complete', true);
    expect(await stage.locator('img[data-layer="dressing-back"]').evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    // dressing-front is not delivered yet: nothing is drawn and nothing breaks.
    await expect(stage.locator('img[data-layer="dressing-front"]')).toHaveCount(0);
    await expect(stage.getByTestId('room-mist')).toHaveCSS('pointer-events', 'none');
    const glints = await stage.locator('.room-hotspot[data-glint="true"]').evaluateAll((nodes) =>
      nodes.map((node) => getComputedStyle(node, '::after').animationName + ' ' + getComputedStyle(node, '::after').animationIterationCount));
    expect(glints.length).toBe(roomOneSlots(crypt).length);
    for (const glint of glints) expect(glint).toBe('room-station-glint 1');
    // Light a candle, then its light pass flickers.
    await lightFirstCandle(page);
    await expect(stage.locator('.art-layer--light').first()).toHaveCSS('animation-name', 'room-candle-flicker');
  });

  test('the archway figure glimpses at a figure spot after 40 to 90 s, and not while a question is open', async ({ page }) => {
    await page.clock.install();
    await enterCrypt(page);
    const figure = page.getByTestId('archway-figure');
    await expect(figure).toHaveAttribute('data-shown', 'false');
    await page.clock.runFor(39_000);
    await expect(figure).toHaveAttribute('data-shown', 'false');
    let seen = false;
    for (let i = 0; i < 520 && !seen; i += 1) {
      await page.clock.runFor(100);
      seen = (await figure.getAttribute('data-shown')) === 'true';
    }
    expect(seen).toBe(true);
    await page.clock.runFor(600);
    await expect(figure).toHaveAttribute('data-shown', 'false');
    const [first] = roomOneSlots(crypt);
    if (first === undefined) throw new Error('no slot');
    await page.getByRole('button', { name: openLockName(first.stationType), exact: true }).click();
    for (let i = 0; i < 100; i += 1) {
      await page.clock.runFor(1_000);
      expect(await figure.getAttribute('data-shown')).toBe('false');
    }
  });

  test('reduced motion: no glint, no flicker, no drifting mist, no figure', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enterCrypt(page);
    const stage = page.getByTestId('art-stage');
    await expect(stage.locator('.room-hotspot[data-glint]')).toHaveCount(0);
    await expect(stage.getByTestId('room-mist')).toHaveCSS('animation-name', 'none');
    await lightFirstCandle(page);
    await expect(stage.locator('.art-layer--light').first()).toHaveCSS('animation-name', 'none');
    await expect(stage.getByTestId('archway-figure')).toHaveCount(0);
  });

  test('missing dressing, figure and lock pictures leave the room playable', async ({ page }) => {
    await page.route(/\/art\/(rooms\/[^/]+\/desktop\/dressing-|ghosts\/figure)/, (route) => route.abort());
    await enterCrypt(page);
    const stage = page.getByTestId('art-stage');
    await expect(stage.locator('img[data-layer="dressing-back"]')).toHaveCount(0);
    await expect(page.locator('.room-hotspot').first()).toBeVisible();
    await expect(stage.locator('[data-testid="station-tag"]').first()).toBeVisible();
  });
});
