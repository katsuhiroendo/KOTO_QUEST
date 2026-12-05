import { expect, test } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Snapshot {
  stageId: string | null;
  state: string;
  badges: Array<{ surface: string; textWidth: number; frameWidth: number }>;
}

// Opens a later stage by marking every stage before it as cleared in the player's own save.
for (const [stageNumber, stageId, romaji] of [
  [20, 'stage-2-10', /^(kitte|gakkoo|ryokoo|kyuuri|ooki-i|shin'yoo)$/],
  [39, 'stage-4-4', /^(mizu|ocha|gyuunyuu|koohii)$/],
  [65, 'stage-5-15', /^(ooki-i|chiisa-i|naga-i|mijika-i)$/],
] as const) {
  test(`${stageId}: words stay inside their frames and choices use textbook romaji`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await launchFromJls(page);
    await expect(page.locator('#view-home')).toBeVisible();
    await page.evaluate(async (count) => {
      const ids = [10, 10, 15, 15, 20, 20, 10].flatMap((stages, world) =>
        Array.from({ length: stages }, (_, index) => `stage-${world + 1}-${index + 1}`),
      );
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('koto-quest-db:test-student');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(new Error('The save could not be opened'));
      });
      const tx = db.transaction('stageRecords', 'readwrite');
      for (const id of ids.slice(0, count)) {
        tx.objectStore('stageRecords').put({
          stageId: id, cleared: true, bestScore: 100, bestAccuracy: 90, bestMedal: null, clearCount: 1,
          updatedAtUtc: '2026-12-05T00:00:00Z',
        });
      }
      await new Promise((resolve) => { tx.oncomplete = resolve; });
      db.close();
    }, stageNumber - 1);
    await page.reload();
    await page.click('#btn-home-start');
    await page.click('#btn-ranking-go');

    const snapshot = (): Promise<Snapshot> =>
      page.evaluate(() =>
        (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot(),
      );
    await expect.poll(async () => (await snapshot()).stageId).toBe(stageId);
    await expect.poll(async () => (await snapshot()).badges.length).toBeGreaterThan(5);
    const { badges } = await snapshot();
    expect(Math.max(...badges.map((badge) => badge.surface.length))).toBeGreaterThan(2);
    for (const badge of badges) expect(badge.textWidth + 20, badge.surface).toBeLessThanOrEqual(badge.frameWidth);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/visual-review/words-${stageId}.png` });

    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await snapshot()).state, { timeout: 15000 }).toBe('ENCOUNTER');
    await page.keyboard.up('ArrowRight');
    const labels = await page.locator('#choice-grid button').allInnerTexts();
    expect(labels.some((label) => label.split(/\s+/).some((part) => romaji.test(part))), labels.join()).toBe(true);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `test-results/visual-review/words-${stageId}-question.png` });
  });
}
