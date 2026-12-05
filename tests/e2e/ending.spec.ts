import { expect, test, type Page } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

// The ending video is H.264/AAC, which Playwright's own Chromium cannot decode: use the installed Chrome.
test.use({ channel: 'chrome' });

interface Snapshot {
  stageId: string | null;
  state: string;
  endingPlaying: boolean;
  activeQuestion: { encounterId: string; choices: { id: string; isCorrect: boolean }[] } | null;
}
const snap = (page: Page): Promise<Snapshot> =>
  page.evaluate(() => (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot());

const WORLD_SIZES = [10, 10, 15, 15, 20, 20, 10];
const STAGE_IDS = WORLD_SIZES.flatMap((count, world) => Array.from({ length: count }, (_, i) => `stage-${world + 1}-${i + 1}`));

test('clearing the final stage 7-10 plays the ending video, then shows the result', async ({ page }) => {
  test.setTimeout(300_000);
  await launchFromJls(page);
  await expect(page.locator('#view-home')).toBeVisible();
  await page.evaluate(async (cleared) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('koto-quest-db:test-student');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('The save could not be opened'));
    });
    // Practice mode: the guardian's shockwaves cost no HP, so the run cannot end in a game over.
    const settingsTx = db.transaction('settings', 'readwrite');
    const store = settingsTx.objectStore('settings');
    const current = await new Promise<{ key: string; value: Record<string, unknown> } | undefined>((resolve) => {
      const get = store.get('user');
      get.onsuccess = () => resolve(get.result as { key: string; value: Record<string, unknown> } | undefined);
    });
    store.put({ key: 'user', value: { ...(current?.value ?? {}), playMode: 'practice' } });
    await new Promise((resolve) => { settingsTx.oncomplete = resolve; });
    const tx = db.transaction('stageRecords', 'readwrite');
    for (const id of cleared) {
      tx.objectStore('stageRecords').put({
        stageId: id, cleared: true, bestScore: 100, bestAccuracy: 90, bestMedal: null, clearCount: 1,
        updatedAtUtc: '2026-12-05T00:00:00Z',
      });
    }
    await new Promise((resolve) => { tx.oncomplete = resolve; });
    db.close();
  }, STAGE_IDS.slice(0, 99));
  await page.reload();
  await page.click('#btn-home-start');
  await page.click('#btn-ranking-go');
  await expect.poll(async () => (await snap(page)).stageId).toBe('stage-7-10');
  await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');

  // Walk right and answer every question until the stage is cleared.
  const deadline = Date.now() + 200_000;
  for (;;) {
    if (Date.now() > deadline) throw new Error('7-10 was not cleared in time');
    const s = await snap(page);
    if (s.state === 'RESULT') break;
    if (s.state === 'ENCOUNTER' && s.activeQuestion) {
      await page.keyboard.up('ArrowRight');
      const asked = s.activeQuestion.encounterId;
      await page.click(`button.choice-btn[data-choice-id="${s.activeQuestion.choices.find((c) => c.isCorrect)!.id}"]`);
      await expect.poll(async () => {
        const after = await snap(page);
        return after.state !== 'ENCOUNTER' || after.activeQuestion?.encounterId !== asked;
      }, { timeout: 8000 }).toBe(true);
      continue;
    }
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(200);
  }
  await page.keyboard.up('ArrowRight');

  // The ending plays full screen before the result.
  await expect(page.locator('#ending-overlay')).toBeVisible({ timeout: 6000 });
  await expect(page.locator('#dialog-result')).toBeHidden();
  const video = page.locator('#ending-video');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 20000 }).toBeGreaterThan(3);
  const state = await video.evaluate((v: HTMLVideoElement) => ({ paused: v.paused, width: v.videoWidth, height: v.videoHeight }));
  expect(state).toEqual({ paused: false, width: 1920, height: 1080 });
  await page.screenshot({ path: 'test-results/ending-playing.png' });

  // Skip goes on to the result.
  await page.click('#btn-ending-skip');
  await expect(page.locator('#ending-overlay')).toHaveCount(0);
  await expect(page.locator('#dialog-result')).toBeVisible({ timeout: 5000 });
  expect((await snap(page)).endingPlaying).toBe(false);
});
