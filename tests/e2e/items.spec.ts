import { expect, test, type Page } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Item { id: string; kind: string; x: number; y: number; visible: boolean }
interface Snapshot { stageId: string | null; state: string; playerX: number; totalEncounters: number; items: Item[] }

const snap = (page: Page): Promise<Snapshot> =>
  page.evaluate(() => (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot());

// Worlds 2–7 used to show coins only. Every stage now has 3 scrolls and 1 shining treasure, high up.
const WORLD_SIZES = [10, 10, 15, 15, 20, 20, 10];
const STAGE_IDS = WORLD_SIZES.flatMap((count, world) => Array.from({ length: count }, (_, i) => `stage-${world + 1}-${i + 1}`));

for (const stageId of ['stage-2-1', 'stage-7-8']) {
test(`${stageId}: every scroll and the treasure sit high up and can be taken with the keyboard`, async ({ page }) => {
  test.setTimeout(480_000);
  await launchFromJls(page);
  await expect(page.locator('#view-home')).toBeVisible();
  await page.evaluate(async (cleared) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('koto-quest-db:test-student');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('The save could not be opened'));
    });
    const tx = db.transaction('stageRecords', 'readwrite');
    for (const id of cleared) {
      tx.objectStore('stageRecords').put({
        stageId: id, cleared: true, bestScore: 100, bestAccuracy: 90, bestMedal: null, clearCount: 1,
        updatedAtUtc: '2026-12-05T00:00:00Z',
      });
    }
    await new Promise((resolve) => { tx.oncomplete = resolve; });
    db.close();
  }, STAGE_IDS.slice(0, STAGE_IDS.indexOf(stageId)));
  await page.reload();
  await page.click('#btn-home-start');
  await page.click('#btn-ranking-go');
  await expect.poll(async () => (await snap(page)).stageId).toBe(stageId);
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
  if (stageId === 'stage-2-1') expect(s.totalEncounters).toBe(5);

  // Take every scroll and the treasure with the keyboard, as a player would.
  const answerIfAsked = async (): Promise<boolean> => {
    type Q = { encounterId: string; choices: { id: string; isCorrect: boolean }[] };
    const read = () => page.evaluate(() => (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => { state: string; activeQuestion: Q | null } } }).__KOTO_DEBUG__.getSnapshot());
    const now = await read();
    if (now.state !== 'ENCOUNTER' || !now.activeQuestion) return false;
    const asked = now.activeQuestion.encounterId;
    await page.click(`button.choice-btn[data-choice-id="${now.activeQuestion.choices.find((c) => c.isCorrect)!.id}"]`);
    // Done when play resumes, or when the next target beside it has started its own question.
    await expect.poll(async () => {
      const after = await read();
      return after.state === 'PLAYING' || (after.state === 'ENCOUNTER' && after.activeQuestion?.encounterId !== asked);
    }, { timeout: 6000 }).toBe(true);
    return true;
  };
  const hero = async () => (await page.evaluate(() => (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => { hero: { x: number; y: number; onFloor: boolean } } } }).__KOTO_DEBUG__.getSnapshot().hero));
  const moveTo = async (x: number, tolerance = 24) => {
    for (let n = 0; n < 400; n += 1) {
      if (await answerIfAsked()) continue;
      const h = await hero();
      // Short key taps overshoot a little; widen the target if it keeps missing.
      if (Math.abs(h.x - x) <= tolerance + Math.floor(n / 25) * 8) return;
      const key = h.x < x ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(key);
      await page.waitForTimeout(Math.min(160, Math.max(20, Math.abs(h.x - x) * 2)));
      await page.keyboard.up(key);
      if (Math.abs(h.x - x) < 120) await page.waitForTimeout(60);
    }
    throw new Error(`Could not reach x ${x}`);
  };
  const settle = async () => {
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      if (await answerIfAsked()) continue;
      const first = await hero();
      if ((await snap(page)).state === 'PLAYING' && first.onFloor) {
        // Standing still, not just touching down: the same height a moment later.
        await page.waitForTimeout(150);
        const second = await hero();
        if (second.onFloor && Math.abs(second.y - first.y) < 1) return;
      }
      await page.waitForTimeout(80);
    }
    throw new Error(`Hero did not settle: ${JSON.stringify(await snap(page))}`);
  };
  /** Jump; hold the arrow for runMs (the hero runs 240 px/s), then let go so it lands where it should. */
  const jump = async (direction?: 'ArrowRight' | 'ArrowLeft', runMs = 0) => {
    await settle();
    if (direction) await page.keyboard.down(direction);
    await page.keyboard.down('Space');
    await page.waitForTimeout(Math.min(runMs, 420));
    if (direction && runMs < 420) await page.keyboard.up(direction);
    await page.waitForTimeout(420 - Math.min(runMs, 420));
    await page.keyboard.up('Space');
    if (direction && runMs >= 420) {
      await page.waitForTimeout(runMs - 420);
      await page.keyboard.up(direction);
    }
    await settle();
  };
  const taken = async (id: string) => {
    const now = await snap(page);
    // An empty list means the course is being redrawn (after a fall), not that the item was taken.
    return now.items.length > 0 && !now.items.some((item) => item.id === id);
  };
  // The platform under each scroll: its centre is the scroll's x; tops are 128 px below the item.
  for (const item of [...special].sort((a, b) => a.x - b.x)) {
    if (await taken(item.id)) continue;
    const top = item.y + 128;
    for (let attempt = 0; attempt < 4 && !(await taken(item.id)); attempt += 1) {
      if (item.kind === 'scroll') {
        // Under the scroll: one jump lands on the platform, the second jump from its top takes the scroll.
        await moveTo(item.x, 30);
        await jump();
        await jump();
      } else {
        // Treasure: from the right end of the highest platform, run off the edge and jump.
        await moveTo(item.x - 110, 24); // under the platform, near its right end
        await jump();
        const onTop = Math.abs((await hero()).y + 38 - top) < 6;
        if (!onTop) continue;
        // Run right along the platform and jump just before its end; the treasure is on the way up.
        await page.keyboard.down('ArrowRight');
        for (let k = 0; k < 120 && (await hero()).x < item.x - 75; k += 1) await page.waitForTimeout(10);
        await page.keyboard.down('Space');
        await page.waitForTimeout(420);
        await page.keyboard.up('Space');
        await page.keyboard.up('ArrowRight');
        await settle();
      }
    }
    expect(await taken(item.id), `${item.id} at (${item.x}, ${item.y})`).toBe(true);
  }
  const after = await snap(page);
  expect(after.items.filter((item) => item.kind !== 'coin')).toEqual([]);
  await expect(page.locator('#hud-scrolls')).toContainText('3/3');
  await page.screenshot({ path: `test-results/items-${stageId}.png` });
});
}
