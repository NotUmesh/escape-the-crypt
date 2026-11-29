import type { Page } from '@playwright/test';
import { FRONT_OF_HOUSE_COPY } from '@escape-the-crypt/core';

export async function gotoDesk(page: Page): Promise<void> {
  await page.goto('/');
  const skip = page.getByRole('button', { name: FRONT_OF_HOUSE_COPY.intro.skip, exact: true });
  const desk = page.getByRole('navigation', { name: FRONT_OF_HOUSE_COPY.hub.menuLabel, exact: true });
  await skip.or(desk).waitFor();
  if (await skip.isVisible()) await skip.click();
  await desk.waitFor();
}
