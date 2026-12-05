import { expect, test, type Page } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Snapshot {
  state: string;
  stageId: string | null;
  playerX: number;
  solvedCount: number;
  totalEncounters: number;
  autoWalkToGoal: boolean;
  activeQuestion: { choices: { id: string; isCorrect: boolean }[] } | null;
}

const snap = (page: Page): Promise<Snapshot> =>
  page.evaluate(() =>
    (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot(),
  );

async function walkToNextTarget(page: Page): Promise<Snapshot> {
  const deadline = Date.now() + 18000;
  while (Date.now() < deadline) {
    const s = await snap(page);
    if (s.state === 'ENCOUNTER' || s.state === 'RESULT') return s;
    await page.keyboard.down('ArrowRight');
    const nearGap = (s.playerX > 760 && s.playerX < 875) || (s.playerX > 2710 && s.playerX < 2835);
    if (nearGap) {
      await page.keyboard.down('Space');
      await page.waitForTimeout(80);
      await page.keyboard.up('Space');
      await page.waitForTimeout(540);
    } else {
      await page.waitForTimeout(160);
    }
    await page.keyboard.up('ArrowRight');
  }
  throw new Error('Timed out walking to the next target');
}

test('after the last target the hero walks through the final torii alone and cannot turn back', async ({ page }) => {
  test.setTimeout(150_000);
  await launchFromJls(page);
  await page.click('#btn-home-start');
  await page.click('#btn-ranking-go');
  await expect.poll(async () => (await snap(page)).stageId).toBe('stage-1-1');
  await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');
  await page.waitForTimeout(500);

  for (;;) {
    const s = await walkToNextTarget(page);
    expect(s.state).toBe('ENCOUNTER');
    expect(s.autoWalkToGoal).toBe(false);
    const last = s.solvedCount === s.totalEncounters - 1;
    const correct = s.activeQuestion!.choices.find((c) => c.isCorrect)!;
    await page.click(`button.choice-btn[data-choice-id="${correct.id}"]`);
    if (!last) {
      await expect.poll(async () => (await snap(page)).state, { timeout: 4500 }).toBe('PLAYING');
      continue;
    }

    // The last target is down: hold the LEFT key the whole time. The hero must still go right to the goal.
    await expect.poll(async () => (await snap(page)).autoWalkToGoal, { timeout: 4500 }).toBe(true);
    await page.keyboard.down('ArrowLeft');
    const xs: number[] = [];
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      const now = await snap(page);
      xs.push(now.playerX);
      if (now.state === 'RESULT') break;
      await page.waitForTimeout(150);
    }
    await page.keyboard.up('ArrowLeft');
    expect((await snap(page)).state).toBe('RESULT');
    for (let i = 1; i < xs.length; i += 1) expect(xs[i]!).toBeGreaterThanOrEqual(xs[i - 1]!);
    expect(xs.at(-1)! - xs[0]!).toBeGreaterThan(150);
    await expect(page.locator('#dialog-result')).toBeVisible({ timeout: 5000 });
    break;
  }
});
