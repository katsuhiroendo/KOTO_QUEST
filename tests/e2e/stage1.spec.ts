import { expect, test } from '@playwright/test';

interface Snapshot {
  state: string;
  stageId: string | null;
  hp: number;
  score: number;
  combo: number;
  solvedCount: number;
  totalEncounters: number;
  playerX: number;
  activeQuestion: {
    questionId: string;
    surface: string;
    romaji: string;
    choices: { id: string; label: string; isCorrect: boolean }[];
  } | null;
}

const SCREENSHOT_DIR = 'test-results/visual-review';

test.describe('KOTO QUEST Phase 1 Stage 1 E2E', () => {
  test('full Stage 1 playthrough: combat, retry, double-click lock, reload resume, gates, clear & 360px mobile', async ({
    page,
  }) => {
    test.setTimeout(90000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 1. HOME screen
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('.home-title__en')).toHaveText('KOTO QUEST');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/01-home-desktop.png`, fullPage: false });

    // Language toggle check (JA -> EN -> JA)
    await page.click('#btn-lang-toggle');
    await expect(page.locator('#btn-home-start')).toHaveText('Start Adventure');
    await page.click('#btn-lang-toggle');
    await expect(page.locator('#btn-home-start')).toHaveText('冒険をはじめる');

    // Open Character Codex modal briefly
    await page.click('#btn-home-codex');
    await expect(page.locator('#dialog-codex')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/02-codex-desktop.png`, fullPage: false });
    await page.click('#btn-codex-close');
    await expect(page.locator('#dialog-codex')).toBeHidden();

    // 2. World Select screen
    await page.click('#btn-home-stages');
    await expect(page.locator('#view-world-select')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-world-select.png`, fullPage: false });

    // Start Stage 1
    await page.click('.stage-tile--playable button');
    await expect(page.locator('#view-game')).toBeVisible();
    await expect(page.locator('#phaser-container canvas')).toBeVisible();

    const getSnap = (): Promise<Snapshot> =>
      page.evaluate(() => {
        const dbg = (window as unknown as { __KOTO_DEBUG__?: { getSnapshot: () => Snapshot } })
          .__KOTO_DEBUG__;
        if (!dbg) throw new Error('Missing __KOTO_DEBUG__');
        return dbg.getSnapshot();
      });

    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/04-gameplay-desktop.png`, fullPage: false });

    // 3. Walk right until first encounter triggers
    await page.keyboard.down('ArrowRight');
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 6000 })
      .toBe('ENCOUNTER');
    await page.keyboard.up('ArrowRight');

    await expect(page.locator('#combat-panel')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/05-combat-desktop.png`, fullPage: false });

    const snap1 = await getSnap();
    expect(snap1.activeQuestion).not.toBeNull();
    expect(snap1.activeQuestion!.choices).toHaveLength(4);
    const wrongChoice = snap1.activeQuestion!.choices.find((c) => !c.isCorrect)!;
    const rightChoice = snap1.activeQuestion!.choices.find((c) => c.isCorrect)!;

    // 4. Test wrong answer + rapid double-click (T03 & T04)
    const wrongBtn = page.locator(`button.choice-btn[data-choice-id="${wrongChoice.id}"]`);
    await wrongBtn.click();
    await wrongBtn.click({ force: true }).catch(() => undefined);

    await expect(page.locator('#combat-feedback')).toBeVisible();
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 3000 })
      .toBe('ENCOUNTER');
    const snapAfterWrong = await getSnap();
    expect(snapAfterWrong.hp).toBe(4); // Exactly -1 HP, no double deduction!

    // 5. Test Reload + Continue checkpoint restoration mid-encounter (T08)
    await page.reload();
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('#btn-home-continue')).toBeVisible();
    await page.click('#btn-home-continue');
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 5000 })
      .toBe('ENCOUNTER');
    const snapRestored = await getSnap();
    expect(snapRestored.hp).toBe(4);
    expect(snapRestored.activeQuestion?.questionId).toBe(snap1.activeQuestion?.questionId);

    // 6. Solve the restored encounter correctly
    await page.click(`button.choice-btn[data-choice-id="${rightChoice.id}"]`);
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 4000 })
      .toBe('PLAYING');
    expect((await getSnap()).solvedCount).toBe(1);

    // 7. Pause & Resume test
    await page.keyboard.press('Escape');
    await expect(page.locator('#dialog-pause')).toBeVisible();
    await page.click('#btn-pause-resume');
    await expect(page.locator('#dialog-pause')).toBeHidden();

    // 8. Check 360px mobile viewport layout mid-stage before finishing stage (T10)
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(250);
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/06-mobile-360-explore.png`, fullPage: false });

    // Trigger 2nd encounter at 360px to verify 2x2 combat grid on narrow mobile
    await page.keyboard.down('ArrowRight');
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 6000 })
      .toBe('ENCOUNTER');
    await page.keyboard.up('ArrowRight');
    const mobileCombatOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(mobileCombatOverflow).toBe(false);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/07-mobile-360-combat.png`, fullPage: false });

    // Return to desktop viewport and play through the rest of Stage 1 to Goal!
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(150);

    let capturedBridge = false;
    const deadline = Date.now() + 55000;
    while (Date.now() < deadline) {
      const snap = await getSnap();
      if (snap.state === 'RESULT') {
        break;
      }

      if (snap.state === 'ENCOUNTER' && snap.activeQuestion) {
        const correct = snap.activeQuestion.choices.find((c) => c.isCorrect)!;
        await page.click(`button.choice-btn[data-choice-id="${correct.id}"]`);
        await expect
          .poll(async () => (await getSnap()).state, { timeout: 4000 })
          .not.toBe('FEEDBACK');
        const afterSolve = await getSnap();
        if (!capturedBridge && afterSolve.solvedCount === 5) {
          capturedBridge = true;
          await page.waitForTimeout(250);
          await page.screenshot({ path: `${SCREENSHOT_DIR}/08-bridge-opened.png`, fullPage: false });
        }
        continue;
      }

      // Move right and hold ArrowRight during jump arc across the two 90px terrain gaps
      await page.keyboard.down('ArrowRight');
      const nearGap =
        (snap.playerX > 760 && snap.playerX < 875) ||
        (snap.playerX > 2710 && snap.playerX < 2835);
      if (nearGap) {
        await page.keyboard.down('Space');
        await page.waitForTimeout(80);
        await page.keyboard.up('Space');
        await page.waitForTimeout(540);
      } else {
        await page.waitForTimeout(200);
      }
      await page.keyboard.up('ArrowRight');
    }

    // 9. Verify Stage Clear Result Dialog
    await expect(page.locator('#dialog-result')).toBeVisible({ timeout: 5000 });
    const finalSnap = await getSnap();
    expect(finalSnap.state).toBe('RESULT');
    expect(finalSnap.solvedCount).toBe(10);
    expect(finalSnap.score).toBeGreaterThanOrEqual(1000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/09-stage-clear.png`, fullPage: false });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
