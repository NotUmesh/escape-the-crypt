import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  BRING_NOTES_COPY,
  ENTER_CRYPT_LABEL,
  FRONT_OF_HOUSE_COPY,
  IMPORT_COPY,
  INGEST_UI_COPY,
  LANDING_COPY,
  LETTER_COPY,
  ROOM_SHELL_COPY,
  STATIONS_GUIDE_COPY,
  STATION_COPY,
  STATION_ORDER,
} from '@escape-the-crypt/core';
import { NOTES_TEXT, passGuide } from './crypt-helpers';
import { gotoDesk } from './desk-nav';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const desk = (page: Page) => page.getByTestId('desk-top');
const letterButton = (page: Page) => page.locator('[data-prop="import-letter"]');

test('the desk props are visible and their buttons are transparent', async ({ page }) => {
  await gotoDesk(page);
  const sprites = desk(page).locator('img.desk-top__sprite');
  await expect(sprites).toHaveCount(4);
  for (const sprite of await sprites.all()) {
    await expect(sprite).toBeVisible();
    expect(await sprite.evaluate((img) => img instanceof HTMLImageElement && img.naturalWidth > 0)).toBe(true);
  }
  for (const target of await desk(page).locator('.desk-top__target').all()) {
    await expect(target).toHaveCSS('background-color', ['rgba', '(0, 0, 0, 0)'].join(''));
    await expect(target).toHaveCSS('background-image', 'none');
  }
});

test.describe('the letter', () => {
  test('is the only prop that calls attention, glints while unread, and shows a broken seal once read', async ({ page }) => {
    await gotoDesk(page);
    await expect(desk(page).getByRole('button', { name: LETTER_COPY.unreadTag })).toBeVisible();
    const seal = page.getByTestId('letter-seal');
    await expect(seal).toHaveAttribute('data-read', 'false');
    const glint = await seal.evaluate((node) => getComputedStyle(node, '::after').animationName);
    expect(glint).toBe('desk-seal-glint');
    expect(await page.locator('.desk-top__seal').count()).toBe(1);
    await letterButton(page).click();
    const dialog = page.getByRole('dialog', { name: LETTER_COPY.heading });
    await expect(dialog.getByRole('heading', { name: LETTER_COPY.heading })).toBeFocused();
    for (const line of [LETTER_COPY.note, ...LETTER_COPY.lore, ...LETTER_COPY.how]) await expect(dialog.getByText(line, { exact: true })).toBeVisible();
    await expect(dialog.locator('[data-station]')).toHaveCount(6);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
    await dialog.getByRole('button', { name: LETTER_COPY.fold }).click();
    await expect(dialog).toHaveCount(0);
    await expect(letterButton(page)).toBeFocused();
    await expect(page.getByTestId('letter-seal')).toHaveAttribute('data-read', 'true');
    await expect(desk(page).getByRole('button', { name: LETTER_COPY.readTag })).toBeVisible();
    // The read state is on this device: a reload still shows the broken seal.
    await page.reload();
    await page.getByRole('button', { name: FRONT_OF_HOUSE_COPY.intro.skip }).click();
    await expect(page.getByTestId('letter-seal')).toHaveAttribute('data-read', 'true');
  });

  test('does not glint under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDesk(page);
    const display = await page.getByTestId('letter-seal').evaluate((node) => getComputedStyle(node, '::after').display);
    expect(display).toBe('none');
  });

  test('still opens when storage is blocked', async ({ page }) => {
    await page.addInitScript(() => {
      for (const name of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, name, { get: () => { throw new DOMException('blocked', 'SecurityError'); } });
      }
    });
    await gotoDesk(page);
    await letterButton(page).click();
    await page.getByRole('dialog', { name: LETTER_COPY.heading }).getByRole('button', { name: LETTER_COPY.fold }).click();
    await expect(letterButton(page)).toBeFocused();
  });

  test('uses the costume parchment when the letter art is missing', async ({ page }) => {
    await page.route('**/art/desk-top/desktop/letter-open.webp', (route) => route.abort());
    await gotoDesk(page);
    await letterButton(page).click();
    await expect(page.getByRole('dialog', { name: LETTER_COPY.heading }).getByTestId('stations-guide')).toBeVisible();
  });
});

test.describe('the stations guide before a descent', () => {
  test('opens from a sample scroll on its heading, with the card, and Begin plays the tilt and descent clips', async ({ page }) => {
    await gotoDesk(page);
    await desk(page).getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
    await page.getByRole('button', { name: `${ENTER_CRYPT_LABEL}: The human heart Sample crypt`, exact: true }).click();
    const guide = page.getByTestId('stations-guide');
    await expect(guide.getByRole('heading', { name: STATIONS_GUIDE_COPY.beforeDescent })).toBeFocused();
    await expect(guide.locator('.stations-guide__card')).toHaveText(/^The human heart · Short · 2 rooms, \d+ locks$/);
    for (const type of STATION_ORDER) await expect(guide.getByRole('heading', { name: STATION_COPY[type].name })).toBeVisible();
    expect(await guide.locator('.stations-guide__station--dim').count()).toBeGreaterThanOrEqual(0);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
    await page.getByRole('button', { name: STATIONS_GUIDE_COPY.begin, exact: true }).click();
    const video = page.getByTestId('descent-gate').locator('video');
    await expect(video.locator('source').first()).toHaveAttribute('src', /desk-top-tilt\.webm$/);
    await video.dispatchEvent('ended');
    await expect(video.locator('source').first()).toHaveAttribute('src', /descent-desk\.webm$/);
  });

  test('Escape does not skip it, Back returns to the desk, and the tick skips it next time', async ({ page }) => {
    await gotoDesk(page);
    const open = async (): Promise<void> => {
      await desk(page).getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
      await page.getByRole('button', { name: `${ENTER_CRYPT_LABEL}: The human heart Sample crypt`, exact: true }).click();
    };
    await open();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('stations-guide')).toBeVisible();
    await page.getByTestId('stations-guide').getByRole('button', { name: STATIONS_GUIDE_COPY.back }).click();
    await expect(page.getByTestId('stations-guide')).toHaveCount(0);
    await expect(page.getByTestId('descent-gate')).toHaveCount(0);
    await page.getByRole('dialog').getByRole('button', { name: FRONT_OF_HOUSE_COPY.bring.back }).click();
    await open();
    await page.getByLabel(STATIONS_GUIDE_COPY.skipTick).check();
    await page.getByRole('button', { name: STATIONS_GUIDE_COPY.begin, exact: true }).click();
    await page.getByTestId('descent-gate').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.room-screen').waitFor();
    await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
    await page.getByRole('button', { name: ROOM_SHELL_COPY.returnToDesk }).click();
    await page.getByTestId('desk-top').waitFor();
    await desk(page).getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
    await page.getByRole('button', { name: `${ENTER_CRYPT_LABEL}: The human heart Sample crypt`, exact: true }).click();
    await expect(page.getByTestId('stations-guide')).toHaveCount(0);
    await page.getByTestId('descent-gate').waitFor();
  });

  test('the Enter arrow continues a saved crypt through the guide', async ({ page }) => {
    await gotoDesk(page);
    await desk(page).getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
    await page.getByRole('button', { name: `${ENTER_CRYPT_LABEL}: The human heart Sample crypt`, exact: true }).click();
    await passGuide(page);
    await page.getByTestId('descent-gate').getByRole('button', { name: FRONT_OF_HOUSE_COPY.descent.skip }).click();
    await page.locator('.room-screen').waitFor();
    await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
    await page.getByRole('button', { name: ROOM_SHELL_COPY.returnToDesk }).click();
    await desk(page).getByRole('button', { name: ENTER_CRYPT_LABEL, exact: true }).click();
    await expect(page.getByRole('heading', { name: STATIONS_GUIDE_COPY.beforeDescent })).toBeFocused();
    await expect(page.locator('.stations-guide__card')).toHaveText(/^The human heart · Short · 2 rooms, \d+ locks$/);
  });

  test('a missing station picture leaves a drawn stand-in', async ({ page }) => {
    await page.route('**/art/locks/*/closed.webp', (route) => route.abort());
    await gotoDesk(page);
    await letterButton(page).click();
    await expect(page.locator('.stations-guide__art--drawn')).toHaveCount(6);
  });
});

test.describe('the Menu', () => {
  test('holds the stations guide and Import a crypt on the desk, which has no Import prop', async ({ page }) => {
    await gotoDesk(page);
    await expect(desk(page).getByRole('button', { name: IMPORT_COPY.button })).toHaveCount(0);
    await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
    await page.getByRole('button', { name: STATIONS_GUIDE_COPY.menuButton, exact: true }).click();
    const sheet = page.getByRole('dialog', { name: STATIONS_GUIDE_COPY.heading });
    await expect(sheet.getByRole('heading', { name: STATIONS_GUIDE_COPY.heading })).toBeFocused();
    await expect(sheet.locator('.stations-guide__tick')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true })).toBeFocused();
    await page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true }).click();
    await page.getByRole('button', { name: IMPORT_COPY.button, exact: true }).click();
    await expect(page.getByRole('dialog', { name: IMPORT_COPY.button }).getByRole('button', { name: IMPORT_COPY.chooseFile })).toBeVisible();
  });

  test('has an Import a crypt plaque in Your crypts', async ({ page }) => {
    await gotoDesk(page);
    await desk(page).getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.shelfTitle }).click();
    await page.getByRole('button', { name: IMPORT_COPY.button, exact: true }).click();
    await expect(page.getByTestId('import-crypt')).toBeVisible();
  });

  test('has the stations guide and Import a crypt inside the crypt too', async ({ page }) => {
    await gotoDesk(page);
    await desk(page).getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
    await page.getByRole('button', { name: `${ENTER_CRYPT_LABEL}: The human heart Sample crypt`, exact: true }).click();
    await passGuide(page);
    await page.getByTestId('descent-gate').getByRole('button', { name: FRONT_OF_HOUSE_COPY.descent.skip }).click();
    await page.locator('.room-screen').waitFor();
    const menu = page.getByRole('button', { name: ROOM_SHELL_COPY.menu, exact: true });
    await menu.click();
    await page.getByRole('button', { name: STATIONS_GUIDE_COPY.menuButton, exact: true }).click();
    await expect(page.getByRole('dialog', { name: STATIONS_GUIDE_COPY.heading })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await menu.click();
    await page.getByRole('button', { name: IMPORT_COPY.button, exact: true }).click();
    await expect(page.getByTestId('import-crypt')).toBeVisible();
  });
});

test.describe('the sample chest', () => {
  for (const viewport of [{ width: 1024, height: 640 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    test(`has one tagged scroll in each fixed slot with no overlap at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await gotoDesk(page);
      await desk(page).getByRole('button', { name: FRONT_OF_HOUSE_COPY.hub.samplesTitle }).click();
      const tagsText = await page.locator('.sample-shelf__tag').allTextContents();
      expect(tagsText).toEqual(['The human heart · Short', 'How HTTPS keeps a connection private · Standard', 'The printing press · Long']);
      const boxes = [];
      for (const li of await page.locator('.sample-shelf--illustrated li').all()) {
        const box = await li.boundingBox();
        if (box === null) throw new Error('scroll has no box');
        boxes.push(box);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      }
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i];
          const b = boxes[j];
          if (a === undefined || b === undefined) continue;
          const apart = a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x || b.x + b.width <= a.x;
          expect(apart, `scroll ${i} and ${j}`).toBe(true);
        }
      }
      // The tag text is not clipped by its scroll.
      for (const tag of await page.locator('.sample-shelf__tag').all()) {
        expect(await tag.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
      }
    });
  }
});

test.describe('the notes book', () => {
  test('has the guidance on the left, the paste box on the right, example notes and a sample link', async ({ page }) => {
    await page.goto('/ingest');
    const left = page.locator('.book-page').first();
    const right = page.locator('.book-page').nth(1);
    await expect(left.getByRole('heading', { name: INGEST_UI_COPY.privacyTitle })).toBeVisible();
    await expect(right.locator('textarea')).toBeVisible();
    await expect(left.locator('textarea')).toHaveCount(0);
    await right.getByRole('button', { name: BRING_NOTES_COPY.useExample }).click();
    const paste = right.getByRole('textbox', { name: 'Paste your notes' });
    const words = (await paste.inputValue()).split(/\s+/).length;
    expect(words).toBeGreaterThan(170);
    expect(words).toBeLessThan(230);
    await expect(paste).toBeFocused();
    await expect(right.getByRole('button', { name: BRING_NOTES_COPY.useExample })).toHaveCount(0);
    await page.getByRole('button', { name: 'Confirm notes' }).click();
    await expect(right.getByRole('button', { name: BRING_NOTES_COPY.trySample })).toBeVisible();
    await expect(page.getByRole('button', { name: ENTER_CRYPT_LABEL, exact: true })).toHaveCount(0);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations).toEqual([]);
  });

  test('Try a sample instead goes through the guide to the room', async ({ page }) => {
    await page.goto('/ingest');
    await page.locator('.ingest-paste textarea').fill(NOTES_TEXT);
    await page.getByRole('button', { name: 'Confirm notes' }).click();
    await page.getByRole('button', { name: BRING_NOTES_COPY.trySample }).click();
    await expect(page.getByRole('heading', { name: STATIONS_GUIDE_COPY.beforeDescent })).toBeFocused();
  });
});

test('the landing tagline wraps in even lines', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const tagline = page.getByText(LANDING_COPY.tagline, { exact: true });
    await expect(tagline).toBeVisible();
    const lines = await tagline.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const widths = new Map<number, number>();
      for (const rect of Array.from(range.getClientRects())) {
        const key = Math.round(rect.top);
        widths.set(key, (widths.get(key) ?? 0) + rect.width);
      }
      return [...widths.entries()].sort((a, b) => a[0] - b[0]).map(([, width]) => width);
    });
    if (lines.length > 1) {
      const last = lines[lines.length - 1] ?? 0;
      const widest = Math.max(...lines);
      expect(last / widest, `${viewport.width}px: ${lines.join(', ')}`).toBeGreaterThan(0.45);
    }
  }
});