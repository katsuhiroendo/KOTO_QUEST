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

const SCREENSHOT_DIR = 'test-results/visual-review/art-v1';

test.describe('KOTO QUEST Art-v1 Full Stage 1 E2E', () => {
  test('full Stage 1 playthrough, art-v1 visual screenshots, FPS check, reload resume, and 360px mobile', async ({
    page,
  }) => {
    test.setTimeout(95000);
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
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/01-home.png`, fullPage: false });

    // Language toggle check (JA -> EN -> JA)
    await page.click('#btn-lang-toggle');
    await expect(page.locator('#btn-home-start')).toHaveText('Start Adventure');
    await page.click('#btn-lang-toggle');
    await expect(page.locator('#btn-home-start')).toHaveText('冒険をはじめる');

    // 2. Adventure Overworld Map screen (Priority 4)
    await page.click('#btn-home-stages');
    await expect(page.locator('#view-world-select')).toBeVisible();
    await expect(page.locator('.map-node--playable')).toHaveCount(1);
    await expect(page.locator('.map-node')).toHaveCount(10);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/02-world-map.png`, fullPage: false });

    // Start Stage 1 from Overworld Map callout CTA
    await page.click('#btn-map-enter-stage');
    await expect(page.locator('#view-game')).toBeVisible();
    await expect(page.locator('#phaser-container canvas')).toBeVisible();

    const getSnap = (): Promise<Snapshot> =>
      page.evaluate(() => {
        const dbg = (window as unknown as { __KOTO_DEBUG__?: { getSnapshot: () => Snapshot } })
          .__KOTO_DEBUG__;
        if (!dbg) throw new Error('Missing __KOTO_DEBUG__');
        return dbg.getSnapshot();
      });

    await page.waitForTimeout(550);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-gameplay-move.png`, fullPage: false });

    // Measure actual runtime FPS over 45 frames (KQ-ART-001 Section 26)
    const measuredFps = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let frames = 0;
          const start = performance.now();
          const tick = (): void => {
            frames += 1;
            if (frames >= 45) {
              const elapsed = performance.now() - start;
              resolve(Math.round((frames / elapsed) * 1000));
            } else {
              requestAnimationFrame(tick);
            }
          };
          requestAnimationFrame(tick);
        }),
    );
    console.log(`[PERF] Measured Chromium gameplay FPS: ${measuredFps}`);
    expect(measuredFps).toBeGreaterThanOrEqual(20);

    // Jump screenshot
    await page.keyboard.down('Space');
    await page.waitForTimeout(140);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/04-gameplay-jump.png`, fullPage: false });
    await page.keyboard.up('Space');
    await page.waitForTimeout(450);

    // 3. Walk right until first encounter triggers (Target Rings + Dimming + Washi Deck)
    await page.keyboard.down('ArrowRight');
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 6000 })
      .toBe('ENCOUNTER');
    await page.keyboard.up('ArrowRight');

    await expect(page.locator('#combat-panel')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/05-combat-encounter.png`, fullPage: false });

    const snap1 = await getSnap();
    expect(snap1.activeQuestion).not.toBeNull();
    expect(snap1.activeQuestion!.choices).toHaveLength(4);
    const wrongChoice = snap1.activeQuestion!.choices.find((c) => !c.isCorrect)!;
    const rightChoice = snap1.activeQuestion!.choices.find((c) => c.isCorrect)!;

    // 4. Test wrong answer + rapid double-click lock (T03 & T04)
    const wrongBtn = page.locator(`button.choice-btn[data-choice-id="${wrongChoice.id}"]`);
    await wrongBtn.click();
    await wrongBtn.click({ force: true }).catch(() => undefined);

    await expect(page.locator('#combat-feedback')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/06-combat-wrong.png`, fullPage: false });
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 3000 })
      .toBe('ENCOUNTER');
    expect((await getSnap()).hp).toBe(4);

    // 5. Reload + Continue checkpoint restoration mid-encounter (T08)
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

    // 6. Solve the restored encounter and capture magic bloom burst!
    await page.click(`button.choice-btn[data-choice-id="${rightChoice.id}"]`);
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/07-combat-magic.png`, fullPage: false });
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 4000 })
      .toBe('PLAYING');
    expect((await getSnap()).solvedCount).toBe(1);

    // 7. Pause & Resume test
    await page.keyboard.press('Escape');
    await expect(page.locator('#dialog-pause')).toBeVisible();
    await page.click('#btn-pause-resume');
    await expect(page.locator('#dialog-pause')).toBeHidden();

    // 8. Check 360px narrow mobile viewport (T10)
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForTimeout(250);
    const exploreOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(exploreOverflow).toBe(false);

    await page.keyboard.down('ArrowRight');
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 6000 })
      .toBe('ENCOUNTER');
    await page.keyboard.up('ArrowRight');
    const combatOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(combatOverflow).toBe(false);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/10-mobile-360-combat.png`, fullPage: false });

    // Return to desktop and clear entire Stage 1 to Goal!
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(150);

    let capturedBridge = false;
    const deadline = Date.now() + 60000;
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
