import { expect, test, type Page } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Snapshot { state: string; stageId: string | null; activeBgmTrack: string; recordedBgm: boolean; playerX: number }
const snap = (page: Page): Promise<Snapshot> =>
  page.evaluate(() =>
    (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot(),
  );

test.describe('TOP 3 popup, volume menu and menu music', () => {
  test('starting the game shows the TOP 3, and Space starts the stage', async ({ page }) => {
    const sent = await launchFromJls(page, {
      ranking: {
        top3: [
          { rank: 1, name: '<b>さくら</b>', stages: 12, score: 15400, isMe: false },
          { rank: 2, name: 'A very long student name that does not fit in the row', stages: 8, score: 9800, isMe: true },
        ],
        myBest: { rank: 2, stages: 8, score: 9800 },
      },
    });
    await expect(page.locator('#view-home')).toBeVisible();
    expect((await snap(page)).activeBgmTrack).toBe('home');

    await page.click('#btn-home-start');
    // The first click lets the browser play sound: the Suno home track starts.
    await expect.poll(async () => snap(page)).toMatchObject({ activeBgmTrack: 'home', recordedBgm: true });
    const rows = page.locator('#ranking-rows li');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('<b>さくら</b>');
    await expect(rows.nth(0)).toContainText('15,400');
    await expect(rows.nth(1)).toHaveClass(/ranking-row--me/);
    await expect(rows.nth(2)).toContainText('記録なし');
    await expect(page.locator('#ranking-note')).toContainText('2位');
    expect(sent[0]).toMatchObject({ stages: 0, score: 0 });
    await page.screenshot({ path: 'test-results/visual-review/top3.png' });
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.screenshot({ path: 'test-results/visual-review/top3-360.png' });

    await page.keyboard.press('Escape');
    await expect(page.locator('#view-home')).toBeVisible();
    await page.click('#btn-home-start');
    await expect(page.locator('#btn-ranking-go')).toBeFocused();
    await page.waitForTimeout(400);
    await page.keyboard.press('Space');
    await expect.poll(async () => (await snap(page)).stageId).toBe('stage-1-1');
    expect((await snap(page)).activeBgmTrack).toBe('world-1');
    // The Suno track, not the built-in synth, is what plays.
    await expect.poll(async () => (await snap(page)).recordedBgm).toBe(true);
  });

  test('the game still starts when JLS cannot be reached', async ({ page }) => {
    await launchFromJls(page, { ranking: null });
    await page.click('#btn-home-start');
    await expect(page.locator('#ranking-note')).toContainText('読み込めませんでした');
    await page.click('#btn-ranking-go');
    await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');
  });

  test('the volume menu pauses the game, works with the cursor keys and is kept', async ({ page }) => {
    await launchFromJls(page);
    await page.click('#btn-home-start');
    await page.click('#btn-ranking-go');
    await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');

    await page.click('#btn-open-settings');
    await expect(page.locator('#dialog-settings')).toBeVisible();
    expect((await snap(page)).state).toBe('PAUSED');
    const x = (await snap(page)).playerX;
    await expect(page.locator('#range-bgm')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#val-bgm')).toHaveText('50%');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#range-sfx')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#val-voice')).toHaveText('90%');
    await page.screenshot({ path: 'test-results/visual-review/volume-menu.png' });
    await page.waitForTimeout(200);
    expect((await snap(page)).playerX).toBe(x);

    await page.click('#btn-settings-close');
    await expect(page.locator('#dialog-pause')).toBeHidden();
    await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');

    await page.reload();
    await page.click('#btn-open-settings');
    await expect(page.locator('#val-bgm')).toHaveText('50%');
    await expect(page.locator('#val-voice')).toHaveText('90%');
  });

  test('a key held from the game does not decide anything when a dialog opens', async ({ page }) => {
    await launchFromJls(page);
    await expect(page.locator('#view-home')).toBeVisible();
    await page.locator('#btn-home-start').focus();
    await page.keyboard.down('Enter');
    await expect(page.locator('#dialog-ranking')).toBeVisible();
    await page.waitForTimeout(450);
    await page.keyboard.down('Enter'); // auto-repeat
    await page.keyboard.up('Enter');
    await expect(page.locator('#dialog-ranking')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');
  });

  test('Save & quit stores the place in the stage, and Continue resumes there', async ({ page }) => {
    await launchFromJls(page);
    await page.click('#btn-home-start');
    await page.click('#btn-ranking-go');
    await expect.poll(async () => (await snap(page)).stageId).toBe('stage-1-1');
    await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');
    await page.waitForTimeout(500);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowRight');
    const xBefore = (await snap(page)).playerX;
    expect(xBefore).toBeGreaterThan(120);

    await page.keyboard.press('Escape');
    await expect(page.locator('#dialog-pause')).toBeVisible();
    await page.click('#btn-pause-save-quit');
    // The test tab was not opened by a script, so the browser keeps it open: the game says it is safe to close.
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('#toast-banner')).toContainText('セーブしました');
    await page.screenshot({ path: 'test-results/visual-review/save-quit.png' });

    await page.reload();
    await expect(page.locator('#btn-home-continue')).toBeVisible();
    await page.click('#btn-home-continue');
    await page.click('#btn-ranking-go');
    await expect.poll(async () => (await snap(page)).stageId).toBe('stage-1-1');
    // The hero reappears where the game was saved, not at the start of the stage.
    await expect.poll(async () => (await snap(page)).playerX).toBeGreaterThan(0);
    expect(Math.abs((await snap(page)).playerX - xBefore)).toBeLessThan(40);
  });
});
