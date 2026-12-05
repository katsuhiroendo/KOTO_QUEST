import { expect, test, type Page } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Item { id: string; kind: string; x: number; y: number; visible: boolean }
interface Snapshot { stageId: string | null; state: string; playerX: number; totalEncounters: number; items: Item[] }

const snap = (page: Page): Promise<Snapshot> =>
  page.evaluate(() => (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot());

// Worlds 2–7 used to show coins only. Every stage now has 3 scrolls and 1 shining treasure, high up.
test('stage 2-1 shows 3 scrolls and a treasure high above the ground, and drops enemies without a word', async ({ page }) => {
  await launchFromJls(page);
  await expect(page.locator('#view-home')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('koto-quest-db:test-student');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('The save could not be opened'));
    });
    const tx = db.transaction('stageRecords', 'readwrite');
    for (let i = 1; i <= 10; i += 1) {
      tx.objectStore('stageRecords').put({
        stageId: `stage-1-${i}`, cleared: true, bestScore: 100, bestAccuracy: 90, bestMedal: null, clearCount: 1,
        updatedAtUtc: '2026-12-05T00:00:00Z',
      });
    }
    await new Promise((resolve) => { tx.oncomplete = resolve; });
    db.close();
  });
  await page.reload();
  await page.click('#btn-home-start');
  await page.click('#btn-ranking-go');
  await expect.poll(async () => (await snap(page)).stageId).toBe('stage-2-1');
  await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');
  // On the live site the scene may still be loading its art: wait until the course is drawn.
  await expect.poll(async () => (await snap(page)).items.length, { timeout: 20000 }).toBeGreaterThan(0);

  const s = await snap(page);
  const special = s.items.filter((item) => item.kind !== 'coin');
  expect(special.filter((item) => item.kind === 'scroll')).toHaveLength(3);
  expect(special.filter((item) => item.kind === 'treasure')).toHaveLength(1);
  for (const item of special) {
    expect(item.visible, item.id).toBe(true);
    expect(item.y, item.id).toBeLessThan(260); // the ground jump tops out near y 305
  }
  // 2-1 teaches 5 words: 5 questions on 2 gates + 3 enemies, the other 5 enemies are not placed.
  expect(s.totalEncounters).toBe(5);

  // Walk until the treasure is on screen and keep a picture of it.
  const treasure = special.find((item) => item.kind === 'treasure')!;
  const deadline = Date.now() + 20000;
  while ((await snap(page)).playerX < treasure.x - 260 && Date.now() < deadline) {
    const now = await snap(page);
    if (now.state === 'ENCOUNTER') {
      const q = await page.evaluate(() => (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => { activeQuestion: { choices: { id: string; isCorrect: boolean }[] } } } }).__KOTO_DEBUG__.getSnapshot().activeQuestion);
      await page.click(`button.choice-btn[data-choice-id="${q.choices.find((c) => c.isCorrect)!.id}"]`);
      await expect.poll(async () => (await snap(page)).state, { timeout: 4500 }).toBe('PLAYING');
      continue;
    }
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(180);
    await page.keyboard.up('ArrowRight');
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/items-stage-2-1.png' });
});
