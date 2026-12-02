import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ENTER_CRYPT_LABEL, FRONT_OF_HOUSE_COPY, LANDING_COPY, ROOM_SHELL_COPY } from '@escape-the-crypt/core';

const copy = FRONT_OF_HOUSE_COPY;
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test('accessible title, keyboard Enter focuses the desk, reload plays the title again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const title = page.locator('.title-screen');
  await title.getByRole('heading', { name: copy.hub.title, level: 1 }).waitFor();
  await expect(title.getByText(LANDING_COPY.tagline, { exact: true })).toBeVisible();
  await expect(title.getByRole('listitem')).toHaveText([...LANDING_COPY.lore]);
  await expect(page.getByRole('main')).toHaveCount(1);
  const poster = title.locator('img.title-screen__art');
  await expect(poster).toHaveAttribute('src', /\/art\/motion\/title-poster\.webp$/);
  await expect.poll(() => poster.evaluate((image) => image instanceof HTMLImageElement && image.naturalWidth)).toBeGreaterThan(0);
  await expect(title.locator('video')).toHaveCount(0);
  await expect(title.locator('.title-weather--gentle')).toHaveCount(1);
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
  await expect(title.getByRole('heading', { name: copy.hub.title, level: 1 })).toBeVisible();
  await expect(desk).toHaveCount(0);
});

test('Skip intro opens the desk without waiting for media; coming back in the same tab skips the title, a reload plays it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: copy.intro.skip }).click();
  const desk = page.getByRole('navigation', { name: copy.hub.menuLabel });
  await expect(desk).toBeVisible();
  await page.goto('/');
  await expect(desk).toBeVisible();
  await expect(page.getByRole('button', { name: copy.intro.skip })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: copy.intro.skip })).toBeVisible();
});
test('a new tab plays the title even after the desk was reached', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: copy.intro.skip }).click();
  await expect(page.getByRole('navigation', { name: copy.hub.menuLabel })).toBeVisible();
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('button', { name: copy.intro.skip })).toBeVisible();
});

test('Enter plays the top-down desk clip before revealing the desk', async ({ page }) => {
  await page.goto('/');
  const enter = page.getByRole('button', { name: ENTER_CRYPT_LABEL, exact: true });
  await enter.click();
  const clip = page.locator('.title-screen video');
  await expect(clip.locator('source').first()).toHaveAttribute('src', /to-desk-top\.webm$/);
  await expect(page.getByTestId('desk-top')).toHaveCount(0);
  await clip.dispatchEvent('ended');
  await expect(page.getByTestId('desk-top')).toBeVisible();
});

test('an unavailable top-down desk clip falls back to the desk crossfade', async ({ page }) => {
  await page.route(/\/art\/motion\/to-desk-top\.(webm|mp4)$/, (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: ENTER_CRYPT_LABEL, exact: true }).click();
  await expect(page.locator('.desk-arrival').getByTestId('desk-top')).toBeVisible();
});

test('a fresh direct ingest link bypasses the title and Back opens the desk', async ({ page }) => {
  await page.goto('/ingest');
  await expect(page.getByRole('heading', { name: copy.bring.title, level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: copy.intro.skip })).toHaveCount(0);
  await page.getByRole('link', { name: copy.bring.back }).click();
  await expect(page.getByRole('navigation', { name: copy.hub.menuLabel })).toBeVisible();
});

test('blocked storage never prevents opening the desk', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, {
        get: () => { throw new DOMException('Storage is blocked', 'SecurityError'); },
      });
    }
  });
  await page.goto('/');
  await page.getByRole('button', { name: copy.intro.skip }).click();
  await expect(page.getByRole('navigation', { name: copy.hub.menuLabel })).toBeVisible();
});

test('Sound is visible and remembers the preference across visits to the title', async ({ page }) => {
  await page.goto('/');
  const sound = page.getByRole('button', { name: ROOM_SHELL_COPY.sound, exact: true });
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});

test('the storm uses desk decals, bounded soft pulses, and stops on a motion preference change', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => { Math.random = () => 0; });
  const titleRequests = new Set<string>();
  await page.route(/\/art\/title\/desktop\/window-/, (route) => {
    const request = route.request();
    titleRequests.add(`${request.method()} ${new URL(request.url()).pathname}`);
    return route.fulfill({ contentType: 'text/html', body: '<html></html>' });
  });
  await page.goto('/');
  const weather = page.locator('.title-weather');
  const light = weather.locator('.title-weather__light');
  const figure = weather.locator('.title-weather__figure');
  await expect(weather).toHaveCount(1);
  await expect(light).toHaveCount(0);
  await page.clock.runFor(1_500);
  await expect(light).toHaveCSS('background-image', /\/art\/desk\/desktop\/window-lightning\.webp/);
  await expect(figure.locator('img')).toHaveAttribute('src', /\/art\/desk\/desktop\/window-ghost\.webp/);
  expect(titleRequests).toEqual(new Set([
    'GET /art/title/desktop/window-lightning.webp',
    'GET /art/title/desktop/window-ghost.webp',
  ]));
  await expect(weather.locator('.title-weather__flame--shudder')).toHaveCount(1);
  const pulse = await light.evaluate((node) => {
    const effect = node.getAnimations()[0]?.effect;
    if (!(effect instanceof KeyframeEffect)) throw new Error('Expected lightning keyframes');
    const opacity = effect.getKeyframes().map((frame) => Number(frame['opacity']));
    return {
      duration: effect.getTiming().duration,
      peak: Math.max(...opacity),
      pulses: opacity.filter((value, index) => value > (opacity[index - 1] ?? 0) && value > (opacity[index + 1] ?? 0)).length,
    };
  });
  expect(pulse.duration).toBe(3_000);
  expect(pulse.peak).toBeLessThan(0.15);
  expect(pulse.pulses).toBe(3);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(weather).toHaveClass(/title-weather--gentle/);
  await expect(light).toHaveCount(0);
  await page.clock.runFor(1_500);
  await expect(light).toHaveCSS('animation-name', 'title-window-breathe');
  await expect(figure).toHaveCSS('animation-name', 'title-figure-breathe');
  await expect(weather.locator('.title-weather__flame--shudder')).toHaveCount(0);
  await page.clock.runFor(3_000);
  await expect(figure).toHaveCount(0);
});

test('missing decals and stains leave a drawn storm and readable lore', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.route(/\/art\/.*\/(?:window-(?:lightning|ghost)|stain-\d)\.webp$/, (route) => route.abort());
  await page.goto('/');
  const cards = page.locator('.title-screen__cards li');
  await expect(cards.nth(1)).toHaveCSS('animation-delay', '0.5s');
  await expect(cards.nth(2)).toHaveCSS('animation-delay', '1s');
  await page.clock.runFor(1_500);
  await expect(cards).toHaveText([...LANDING_COPY.lore]);
  await expect(cards.first()).toHaveCSS('background-image', /radial-gradient/);
  await expect(page.locator('.title-weather__light')).toHaveCSS('background-image', /radial-gradient/);
  await expect(page.locator('.title-weather__figure span')).toHaveCount(1);
  await page.getByRole('button', { name: copy.motion.stop }).click();
  await expect(page.locator('.title-weather')).toHaveCount(0);
  await expect(page.getByRole('button', { name: copy.motion.play })).toBeFocused();
});
