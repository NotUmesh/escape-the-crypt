import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { FRONT_OF_HOUSE_COPY, GENERATION_COPY, STATIONS_GUIDE_COPY } from '@escape-the-crypt/core';
import { buildSampleCrypt, skipDescent } from './crypt-helpers';
import { installFakeWorker, SAMPLE_NOTES } from './fake-worker';
import type { FakeStep } from './fake-worker';

// Step 3: the dig shows the worker's stage counts as each stage finishes, and the stations guide
// fills the wait. The fake worker sends the counts stage by stage, as part A's worker does.
const copy = FRONT_OF_HOUSE_COPY.dig;
const LOCKS = buildSampleCrypt().manifest.rooms.reduce((sum, room) => sum + room.lockSlots.length, 0);
const running = (counts?: NonNullable<Extract<FakeStep, { status: 'running' }>['progress']>['counts']): FakeStep => ({
  status: 'running',
  progress: { stage: 'reviewing', ...(counts === undefined ? {} : { counts }) },
});
const STAGED: readonly FakeStep[] = [
  running(),
  running({ conceptsFound: 3 }),
  running({ conceptsFound: 3, questionsDrafted: 6 }),
  running({ conceptsFound: 3, questionsDrafted: 6, rejectedByChecks: 2, rejectedNotInNotes: 1 }),
  running({ conceptsFound: 3, questionsDrafted: 6, rejectedByChecks: 2, rejectedNotInNotes: 1, setAsideByReview: 1 }),
  { status: 'completed' },
];
const rows = (page: Page) => page.getByTestId('dig-counts').locator('li');

async function generate(page: Page): Promise<void> {
  await page.goto('/ingest');
  await page.locator('.ingest-paste textarea').fill(SAMPLE_NOTES);
  await page.getByRole('button', { name: 'Confirm notes' }).click();
  await page.getByRole('button', { name: GENERATION_COPY.generateButton }).click();
  await page.getByTestId('dig-screen').waitFor();
}

test('the counts arrive stage by stage, Locks placed comes with the finished crypt, and Descend plays the descent', async ({ page }) => {
  test.setTimeout(60_000);
  const fake = await installFakeWorker(page, STAGED);
  await generate(page);
  const labels = [copy.counts.conceptsFound, copy.counts.questionsDrafted, copy.counts.rejectedNotInNotes, copy.counts.setAsideByReview, copy.counts.locksPlaced];
  await expect(rows(page)).toHaveText(labels);
  await expect(rows(page)).toHaveText(['Concepts found 3', ...labels.slice(1)], { timeout: 10_000 });
  await expect(rows(page)).toHaveText(['Concepts found 3', 'Questions drafted 6', ...labels.slice(2)], { timeout: 10_000 });
  // "Rejected: answer not in your notes" is rejectedNotInNotes (1), never rejectedByChecks (2).
  await expect(rows(page)).toHaveText(['Concepts found 3', 'Questions drafted 6', 'Rejected: answer not in your notes 1', ...labels.slice(3)], { timeout: 10_000 });
  await expect(rows(page)).toHaveText([
    'Concepts found 3', 'Questions drafted 6', 'Rejected: answer not in your notes 1', 'Set aside by blind review 1', copy.counts.locksPlaced,
  ], { timeout: 10_000 });
  const descend = page.getByRole('button', { name: copy.descend, exact: true });
  await expect(descend).toBeFocused({ timeout: 10_000 });
  await expect(rows(page).last()).toHaveText(`Locks placed ${LOCKS}`);
  await expect(page.getByTestId('descent-gate')).toHaveCount(0);
  expect(fake.seen.filter((r) => r.method === 'GET').every((r) => new URL(r.url).searchParams.get('counts') === '1')).toBe(true);
  await descend.click();
  const video = page.getByTestId('descent-gate').locator('video');
  await expect(video.locator('source').first()).toHaveAttribute('src', /descent-desk\.webm$/);
  await skipDescent(page);
  await page.locator('.room-screen__lock-button').first().waitFor();
});

test('an older worker that sends no counts leaves every label without a number', async ({ page }) => {
  await installFakeWorker(page, [{ status: 'running' }]);
  await generate(page);
  await page.waitForTimeout(2_500);
  await expect(rows(page)).toHaveText([
    copy.counts.conceptsFound, copy.counts.questionsDrafted, copy.counts.rejectedNotInNotes, copy.counts.setAsideByReview, copy.counts.locksPlaced,
  ]);
  await expect(page.getByTestId('dig-counts').locator('.dig-count__value')).toHaveCount(0);
});

test.describe('the guide fills the wait', () => {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    test(`readable with no page scroll at ${viewport.width}x${viewport.height}; axe clean`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await installFakeWorker(page, [running({ conceptsFound: 3 })]);
      await generate(page);
      const guide = page.getByTestId('dig-screen').getByTestId('stations-guide');
      await expect(guide.getByRole('heading', { name: STATIONS_GUIDE_COPY.beforeDescent })).toBeVisible();
      await expect(guide.getByText(copy.waiting, { exact: true })).toBeVisible();
      await expect(guide.locator('[data-station]')).toHaveCount(6);
      for (const station of await guide.locator('[data-station]').all()) await expect(station).toBeInViewport({ ratio: 1 });
      await expect(guide.getByRole('button', { name: STATIONS_GUIDE_COPY.begin, exact: true })).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId('dig-counts')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);
      // Focus stays on the progress line; Begin waits for the crypt.
      await expect(page.getByTestId('generation-progress').locator('p')).toBeFocused();
      await expect(guide.getByRole('button', { name: STATIONS_GUIDE_COPY.begin, exact: true })).toHaveAttribute('aria-disabled', 'true');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  }

  test('the "Don\'t show this before every crypt" tick does not hide it here', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('escape-the-crypt:skip-stations-guide', '1'));
    await installFakeWorker(page, [running()]);
    await generate(page);
    await expect(page.getByTestId('dig-screen').getByTestId('stations-guide')).toBeVisible();
    await expect(page.getByLabel(STATIONS_GUIDE_COPY.skipTick)).toBeChecked();
  });

  test('Cancel still works while digging and once the crypt is ready', async ({ page }) => {
    const fake = await installFakeWorker(page, [running({ conceptsFound: 3 }), { status: 'completed' }]);
    await generate(page);
    await page.getByRole('button', { name: copy.descend, exact: true }).waitFor({ timeout: 15_000 });
    await page.getByTestId('generation-ready').getByRole('button', { name: GENERATION_COPY.cancel, exact: true }).click();
    await expect(page.getByTestId('generation-cancelled')).toBeVisible();
    await expect(page.getByTestId('dig-screen')).toHaveCount(0);
    await expect(page.locator('.room-screen')).toHaveCount(0);
    // The job had already finished: there is nothing left to stop on the worker.
    expect(fake.seen.filter((r) => r.method === 'DELETE')).toHaveLength(0);
  });
});
