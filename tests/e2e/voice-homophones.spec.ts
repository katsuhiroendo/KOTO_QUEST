import { expect, test } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Snapshot { stageId: string | null; state: string; activeQuestion: { surface: string } | null }

// Stage 4-3 teaches ごはん・さかな・たまご・やさい. Each question plays its own voice file, made with the
// intended accent (KI-011); the device voice is not used while the file loads.
test('each question in 4-3 plays its own voice file, not the device voice', async ({ page }) => {
  const played: string[] = [];
  page.on('request', (request) => {
    const match = /voice\/items\/([\w-]+)\.mp3/.exec(request.url());
    if (match) played.push(match[1]!);
  });
  await page.addInitScript(() => {
    const spoken: string[] = [];
    (window as unknown as { __spoken: string[] }).__spoken = spoken;
    window.speechSynthesis.speak = (utterance: SpeechSynthesisUtterance) => { spoken.push(utterance.text); };
  });
  await launchFromJls(page);
  await expect(page.locator('#view-home')).toBeVisible();
  await page.evaluate(async () => {
    const ids = [10, 10, 15, 15].flatMap((stages, world) =>
      Array.from({ length: stages }, (_, index) => `stage-${world + 1}-${index + 1}`),
    );
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('koto-quest-db:test-student');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('The save could not be opened'));
    });
    const tx = db.transaction('stageRecords', 'readwrite');
    for (const id of ids.slice(0, 37)) {
      tx.objectStore('stageRecords').put({
        stageId: id, cleared: true, bestScore: 100, bestAccuracy: 90, bestMedal: null, clearCount: 1,
        updatedAtUtc: '2026-12-05T00:00:00Z',
      });
    }
    await new Promise((resolve) => { tx.oncomplete = resolve; });
    db.close();
  });
  await page.reload();
  await page.click('#btn-home-start');
  await page.click('#btn-ranking-go');
  const snapshot = (): Promise<Snapshot> =>
    page.evaluate(() =>
      (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot(),
    );
  await expect.poll(async () => (await snapshot()).stageId).toBe('stage-4-3');
  await expect.poll(async () => (await snapshot()).state).toBe('PLAYING');
  await page.waitForTimeout(800);

  const expected: Record<string, string> = { ごはん: 'lesson-38-1', さかな: 'lesson-38-2', たまご: 'lesson-38-3', やさい: 'lesson-38-4' };
  const heard: string[] = [];
  for (let n = 0; n < 4; n += 1) {
    const deadline = Date.now() + 15000;
    while ((await snapshot()).state !== 'ENCOUNTER') {
      if (Date.now() > deadline) throw new Error('No encounter reached');
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(200);
    }
    await page.keyboard.up('ArrowRight');
    const surface = (await snapshot()).activeQuestion!.surface;
    await expect.poll(() => played.at(-1)).toBe(expected[surface]);
    expect(await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)).toEqual([]);
    heard.push(`${surface}→${expected[surface]}`);
    // The screen still shows the kana.
    await expect(page.locator('#combat-char')).toHaveText(surface);
    const correct = await page.evaluate(() => {
      const q = (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => { activeQuestion: { choices: { id: string; isCorrect: boolean }[] } } } })
        .__KOTO_DEBUG__.getSnapshot().activeQuestion;
      return q.choices.find((c) => c.isCorrect)!.id;
    });
    await page.click(`button.choice-btn[data-choice-id="${correct}"]`);
    await expect.poll(async () => (await snapshot()).state, { timeout: 4500 }).toBe('PLAYING');
  }
  expect(heard.map((h) => h.split('→')[0]).sort()).toEqual(['ごはん', 'さかな', 'たまご', 'やさい']);
});
