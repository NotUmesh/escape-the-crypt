import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ROOM_PLAY_LABELS } from '@escape-the-crypt/core';
import {
  chooseOption,
  expectEvidence,
  expectControlTargets,
  expectWheelsRead,
  orderBones,
  payloadOf,
  setWheels,
  submit,
  textOf,
  tieThreads,
  typeNumber,
  typedEntry,
} from './lock-actions';
import { buildSample, findTarget, panelButton, panelSlot, press, questionOf, routeTo, startSample } from './sample-nav';

// The desktop projects use the keyboard (Tab, Alt+Arrow, arrows, Enter).
// All four types sit in the HTTPS sample: skipping reaches each one, and its answer is read from the manifest.
const SAMPLE = 'https';
const crypt = buildSample(SAMPLE);
const mode = 'keyboard';

async function open(page: Page, lockType: Parameters<typeof findTarget>[1]) {
  const target = findTarget(crypt, lockType);
  const question = questionOf(target);
  await startSample(page, SAMPLE, mode);
  await routeTo(page, crypt, target, mode);
  await expect(panelSlot(page).locator(`.${lockType}-panel`)).toBeVisible();
  if (target.kind === 'lock') {
    const dialog = panelSlot(page).getByRole('dialog');
    const parchment = dialog.locator('.lock-overlay__paper');
    await expect(parchment.getByRole('button', { name: ROOM_PLAY_LABELS.submitAnswer })).toBeAttached();
    const art = await dialog.locator('.lock-overlay__frame').boundingBox();
    const paper = await parchment.boundingBox();
    if (art === null || paper === null) throw new Error('Lock art and parchment must both be visible');
    expect(art.x + art.width).toBeLessThan(paper.x);
    const object = await dialog.locator('.lock-overlay__object').boundingBox();
    expect(object?.width).toBeCloseTo(paper.width, 0);
  }
  // Hint, Skip and Challenge, Submit, and the type's own controls.
  await expectControlTargets(page, 5);
  return question;
}
async function finish(page: Page, question: ReturnType<typeof questionOf>): Promise<void> {
  await submit(page, mode);
  await expectEvidence(page, question, crypt.content);
  await expectControlTargets(page);
  await press(page, panelButton(page, ROOM_PLAY_LABELS.continue), mode);
  await expect(page.locator('.evidence-panel')).toHaveCount(0);
}

test.describe('the four newer lock types', () => {
  test('bone ordering: Alt+Arrow or Move up puts the bones in order', async ({ page }) => {
    const question = await open(page, 'bone-ordering');
    const payload = payloadOf(question);
    await orderBones(page, payload['keyOrder'] as string[], textOf(crypt.content, question), mode);
    await finish(page, question);
  });

  test('bound threads: select a left item, then a right one; undo a thread; tie every pair', async ({ page }) => {
    const question = await open(page, 'bound-threads');
    const payload = payloadOf(question);
    await tieThreads(page, payload['keyPairs'] as string[][], textOf(crypt.content, question), mode, true);
    await expect(panelSlot(page).locator('.bound-threads-panel__strings path')).toHaveCount((payload['keyPairs'] as string[][]).length);
    await expectControlTargets(page);
    await finish(page, question);
  });

  test('combination dial: the Wheels set the number and the typed entry shows it', async ({ page }) => {
    const question = await open(page, 'combination-dial');
    const value = Number(payloadOf(question)['exactValue']);
    await setWheels(page, value, mode);
    // The wheels write all three digits, including the leading zero for port 80.
    await expect(typedEntry(page)).toHaveValue(String(value).padStart(3, '0'));
    await finish(page, question);
  });

  test('combination dial: a typed number moves the Wheels', async ({ page }) => {
    const question = await open(page, 'combination-dial');
    const value = Number(payloadOf(question)['exactValue']);
    await typeNumber(page, value, mode);
    await expectWheelsRead(page, value);
    await finish(page, question);
  });

  test('cursed object: choose the odd one out', async ({ page }) => {
    const question = await open(page, 'cursed-object');
    await chooseOption(page, String(payloadOf(question)['oddOneOutId']), mode);
    await finish(page, question);
  });
});
