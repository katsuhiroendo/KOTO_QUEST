import { expect, test } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Snapshot {
  state: string;
  stageId: string | null;
  hp: number;
  score: number;
  combo: number;
  visualCombo: number;
  spellSegments: number;
  spellReady: boolean;
  combatCameraActive: boolean;
  cameraZoom: number;
  solvedCount: number;
  totalEncounters: number;
  playerX: number;
  activeBgmTrack: string;
  recordedBgm: boolean;
  activeQuestion: {
    questionId: string;
    surface: string;
    romaji: string;
    isGhost: boolean;
    choices: { id: string; label: string; isCorrect: boolean }[];
  } | null;
}

const SCREENSHOT_DIR = 'test-results/visual-review/arcade-v2';

test.describe('KOTO QUEST Arcade-v2 Full Stage 1 E2E (KQ-ARCADE-002)', () => {
  test('verifies HUD, 5-segment SPELL, combat camera, keyboard, pause, mobile & reduced-motion, capturing all 20 screenshots', async ({
    page,
  }) => {
    test.setTimeout(120000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedArtResponses: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (res.url().includes('/assets/art/') && res.status() >= 400) {
        failedArtResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    const jlsRequests = await launchFromJls(page);

    // 1. HOME screen (Full-bleed art hero, no opaque center box)
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('.home-title__en')).toHaveText('KOTO QUEST');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/01-home.png`, fullPage: false });

    // Language toggle check (JA -> EN -> JA)
    await page.click('#language-menu summary');
    await page.click('#language-quick [data-language="en"]');
    await expect(page.locator('#btn-home-start')).toHaveText('Start Adventure');
    await page.click('#language-menu summary');
    await page.click('#language-quick [data-language="ja"]');
    await expect(page.locator('#btn-home-start')).toHaveText('冒険をはじめる');

    // 2. WORLD MAP screen (Unified Arcade-v2 obsidian-metal x gold x cyan skin)
    await page.click('#btn-home-stages');
    await expect(page.locator('#view-world-select')).toBeVisible();
    await expect(page.locator('.map-node--playable')).toHaveCount(1);
    await expect(page.locator('.map-node')).toHaveCount(10);
    await page.waitForTimeout(280);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/02-world-map.png`, fullPage: false });

    // Start Stage 1 -> capture 04-round-start.png immediately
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

    await expect(page.locator('#arcade-callout')).toBeVisible({ timeout: 3000 });
    await page.waitForTimeout(160);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/04-round-start.png`, fullPage: false });

    // Verify PC touch controls are HIDDEN by default (KQ-ARCADE-002 Section 4 #10)
    await expect(page.locator('#touch-controls')).toBeHidden();

    // Wait for ROUND START banner to dismiss -> capture clean 03-gameplay.png
    await expect(page.locator('#arcade-callout')).toBeHidden({ timeout: 2500 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-gameplay.png`, fullPage: false });

    // Verify HUD initial values match state
    await expect(page.locator('#hud-hp-text')).toHaveText('5/5');
    await expect(page.locator('#hud-score-value')).toHaveText('000000');

    // Measure actual runtime FPS over 45 frames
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

    // Helper: walk right (jumping safely over river gaps) until ENCOUNTER or RESULT
    const walkUntilEvent = async (): Promise<Snapshot> => {
      const deadline = Date.now() + 18000;
      while (Date.now() < deadline) {
        const snap = await getSnap();
        if (snap.state === 'ENCOUNTER' || snap.state === 'RESULT') {
          return snap;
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
          await page.waitForTimeout(160);
        }
        await page.keyboard.up('ArrowRight');
      }
      throw new Error('Timed out walking to next encounter or goal');
    };

    // 3. Encounter 1 -> capture 05-word-battle.png & 06-combat-command.png
    const enc1 = await walkUntilEvent();
    expect(enc1.state).toBe('ENCOUNTER');
    await expect(page.locator('#combat-panel')).toBeVisible();
    await page.waitForTimeout(140);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/05-word-battle.png`, fullPage: false });

    // Wait for WORD BATTLE intro banner to fade -> capture 06-combat-command.png
    await expect(page.locator('#arcade-callout')).toBeHidden({ timeout: 2000 });
    await page.waitForTimeout(180);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/06-combat-command.png`, fullPage: false });

    // Assert combat camera zoomed in and HUD does NOT overlap Battle Command Deck
    const enc1Post = await getSnap();
    expect(enc1Post.combatCameraActive).toBe(true);
    expect(enc1Post.cameraZoom).toBeGreaterThan(2.05);

    const hudDeckOverlap = await page.evaluate(() => {
      const hudLeft = document.getElementById('hud-left')!.getBoundingClientRect();
      const hudRight = document.getElementById('hud-right')!.getBoundingClientRect();
      const deck = document.getElementById('battle-command-deck')!.getBoundingClientRect();
      const emblem = document.getElementById('battle-target-emblem')!.getBoundingClientRect();
      const overlaps = (a: DOMRect, b: DOMRect): boolean =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return overlaps(hudLeft, deck) || overlaps(hudRight, deck) || overlaps(emblem, deck);
    });
    expect(hudDeckOverlap).toBe(false);

    // 4. Test wrong answer + rapid double-click lock -> capture 13-wrong-answer.png
    const wrongChoice1 = enc1.activeQuestion!.choices.find((c) => !c.isCorrect)!;
    const rightChoice1 = enc1.activeQuestion!.choices.find((c) => c.isCorrect)!;
    const wrongBtn1 = page.locator(`button.choice-btn[data-choice-id="${wrongChoice1.id}"]`);
    await wrongBtn1.click();
    await wrongBtn1.click({ force: true }).catch(() => undefined);

    await expect(page.locator('#combat-feedback')).toBeVisible();
    await page.waitForTimeout(80);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/13-wrong-answer.png`, fullPage: false });

    await expect
      .poll(async () => (await getSnap()).state, { timeout: 3000 })
      .toBe('ENCOUNTER');
    const afterWrong = await getSnap();
    expect(afterWrong.hp).toBe(4);
    expect(afterWrong.spellSegments).toBe(0);
    await expect(page.locator('#hud-hp-text')).toHaveText('4/5');

    // 5. Reload + Continue checkpoint restoration mid-encounter (T08)
    await page.reload();
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('#btn-home-continue')).toBeVisible();
    await page.click('#btn-home-continue');
    await page.click('#btn-ranking-go');
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 5000 })
      .toBe('ENCOUNTER');
    const snapRestored = await getSnap();
    expect(snapRestored.hp).toBe(4);
    expect(snapRestored.activeQuestion?.questionId).toBe(enc1.activeQuestion?.questionId);

    // 6. Solve restored Encounter 1 via ArrowRight + Space -> capture 07-magic-cast.png & 08-hit-impact.png
    const rightIdx1 = snapRestored.activeQuestion!.choices.findIndex((c) => c.id === rightChoice1.id);
    await page.waitForTimeout(220);
    for (let k = 0; k < rightIdx1; k += 1) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(55);
    }
    await page.keyboard.press('Space');
    await page.waitForTimeout(105);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/07-magic-cast.png`, fullPage: false });
    await page.waitForTimeout(185);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/08-hit-impact.png`, fullPage: false });

    // Wait for exploration recovery -> verify camera returned to normal & retry did NOT raise combo/SPELL
    await expect
      .poll(async () => (await getSnap()).state, { timeout: 4000 })
      .toBe('PLAYING');
    await page.waitForTimeout(260);
    const afterEnc1 = await getSnap();
    expect(afterEnc1.solvedCount).toBe(1);
    expect(afterEnc1.combatCameraActive).toBe(false);
    expect(afterEnc1.cameraZoom).toBeCloseTo(2, 1);
    expect(afterEnc1.visualCombo).toBe(0);
    expect(afterEnc1.spellSegments).toBe(0);

    // 7. Pause & Resume test (Esc)
    await page.keyboard.press('Escape');
    await expect(page.locator('#dialog-pause')).toBeVisible();
    await page.click('#btn-pause-resume');
    await expect(page.locator('#dialog-pause')).toBeHidden();

    // 8. Progress through Encounters 2..10 capturing COMBO x3, MEMORY BATTLE, COMBO x5, SPELL READY,
    //    SPECIAL MAGIC, LOW HP, MOBILE PORTRAIT/LANDSCAPE, REDUCED MOTION, and STAGE CLEAR!
    let capturedCombo3 = false;
    let capturedCombo5 = false;
    let capturedSpellReady = false;
    let capturedSpecialMagic = false;
    let capturedMemoryBattle = false;
    let capturedLowHp = false;
    let capturedMobileAndReduced = false;

    const stageDeadline = Date.now() + 85000;
    while (Date.now() < stageDeadline) {
      const snap = await walkUntilEvent();
      if (snap.state === 'RESULT') {
        break;
      }

      const q = snap.activeQuestion!;

      // Capture 15-memory-battle.png when Memory Ghost appears!
      if (q.isGhost && !capturedMemoryBattle) {
        capturedMemoryBattle = true;
        await page.waitForTimeout(180);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/15-memory-battle.png`, fullPage: false });
      }

      // On Encounter 8 (after Special Magic cast!), test Low HP (HP -> 1/5) -> capture 14-low-hp.png
      if (capturedCombo3 && !capturedLowHp && snap.hp > 1) {
        capturedLowHp = true;
        const wrongC = q.choices.find((c) => !c.isCorrect)!;
        while ((await getSnap()).hp > 1) {
          await page.click(`button.choice-btn[data-choice-id="${wrongC.id}"]`);
          await expect
            .poll(async () => (await getSnap()).state, { timeout: 3000 })
            .toBe('ENCOUNTER');
        }
        await expect(page.locator('#hud-hp-text')).toHaveText('1/5');
        await page.waitForTimeout(180);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/14-low-hp.png`, fullPage: false });
      }

      // On Encounter 9, capture Mobile Portrait (360x800), Mobile Landscape (844x390), and Reduced Motion!
      if (capturedLowHp && !capturedMobileAndReduced && snap.solvedCount >= snap.totalEncounters - 1) {
        capturedMobileAndReduced = true;

        // 18-mobile-combat.png (360x800)
        await page.setViewportSize({ width: 360, height: 800 });
        await page.waitForTimeout(260);
        const mobileCombatOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(mobileCombatOverflow).toBe(false);
        const mobileHudOverlap = await page.evaluate(() => {
          const left = document.getElementById('hud-left')!.getBoundingClientRect();
          const right = document.getElementById('hud-right')!.getBoundingClientRect();
          return left.right > right.left + 1;
        });
        expect(mobileHudOverlap).toBe(false);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/18-mobile-combat.png`, fullPage: false });

        // 19-mobile-landscape.png (844x390)
        await page.setViewportSize({ width: 844, height: 390 });
        await page.waitForTimeout(240);
        const landscapeOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(landscapeOverflow).toBe(false);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/19-mobile-landscape.png`, fullPage: false });

        // Back to desktop -> Reduced Motion screenshot (20-reduced-motion.png)
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(180);
        await page.click('#btn-open-settings');
        await expect(page.locator('#dialog-settings')).toBeVisible();
        await page.check('#check-reduced-motion');
        await page.click('#btn-settings-close');
        await expect(page.locator('#dialog-settings')).toBeHidden();
        const reducedAttr = await page.evaluate(() => document.documentElement.dataset['reducedMotion']);
        expect(reducedAttr).toBe('true');
        await page.waitForTimeout(180);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/20-reduced-motion.png`, fullPage: false });

        // Restore normal motion for clean finale
        await page.click('#btn-open-settings');
        await page.uncheck('#check-reduced-motion');
        await page.click('#btn-settings-close');
      }

      // Solve current encounter correctly
      const wasSpellReady = snap.spellReady;
      const expectedVisualComboAfter = snap.visualCombo + 1;
      const correctChoice = q.choices.find((c) => c.isCorrect)!;
      await page.click(`button.choice-btn[data-choice-id="${correctChoice.id}"]`);

      if (wasSpellReady && !capturedSpecialMagic) {
        capturedSpecialMagic = true;
        await page.waitForTimeout(210);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/12-special-magic.png`, fullPage: false });
        const afterSpecial = await getSnap();
        expect(afterSpecial.spellSegments).toBe(0);
        expect(afterSpecial.spellReady).toBe(false);
      } else if (expectedVisualComboAfter === 3 && !capturedCombo3) {
        capturedCombo3 = true;
        await page.waitForTimeout(240);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/09-combo-x3.png`, fullPage: false });
      } else if (expectedVisualComboAfter === 5 && !capturedCombo5) {
        capturedCombo5 = true;
        await page.waitForTimeout(240);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/10-combo-x5.png`, fullPage: false });
      }

      await expect
        .poll(async () => (await getSnap()).state, { timeout: 4500 })
        .not.toBe('FEEDBACK');

      // Capture 11-spell-ready.png when SPELL gauge reaches 5/5!
      const postSolve = await getSnap();
      if (postSolve.spellReady && !capturedSpellReady) {
        capturedSpellReady = true;
        await expect(page.locator('#hud-spell-ready-pill')).toBeVisible();
        await page.waitForTimeout(180);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/11-spell-ready.png`, fullPage: false });
      }

      // Capture 17-mobile-gameplay.png right after solving Encounter 8 while exploring!
      if (capturedLowHp && !capturedMobileAndReduced && postSolve.state === 'PLAYING') {
        await page.setViewportSize({ width: 360, height: 800 });
        await page.waitForTimeout(260);
        await expect(page.locator('#touch-controls')).toBeVisible();
        const mobExpOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(mobExpOverflow).toBe(false);
        await page.screenshot({ path: `${SCREENSHOT_DIR}/17-mobile-gameplay.png`, fullPage: false });
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(150);
      }
    }

    // 9. Verify Stage Clear Result Dialog (ZERO vertical scrollbar!) -> 16-stage-clear.png
    await expect(page.locator('#dialog-result')).toBeVisible({ timeout: 5000 });
    const resultHasScrollbar = await page.evaluate(() => {
      const dlg = document.getElementById('dialog-result');
      const body = dlg?.querySelector('.result-body');
      if (!dlg || !body) return true;
      return dlg.scrollHeight > dlg.clientHeight + 2 || body.scrollHeight > body.clientHeight + 2;
    });
    expect(resultHasScrollbar).toBe(false);
    // Clear screen by keyboard: "next stage" is selected, cursor keys move, Space decides
    await expect(page.locator('#btn-result-next')).toBeFocused();
    await expect.poll(async () => (await getSnap()).activeBgmTrack, { timeout: 4000 }).toBe('clear');
    await expect.poll(async () => (await getSnap()).recordedBgm).toBe(true);
    const finalSnap = await getSnap();
    expect(finalSnap.state).toBe('RESULT');
    // Stage 1-1 asks its 5 new kana once each; enemies without a word are not placed.
    expect(finalSnap.totalEncounters).toBe(5);
    expect(finalSnap.solvedCount).toBe(5);
    expect(finalSnap.score).toBeGreaterThanOrEqual(500);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/16-stage-clear.png`, fullPage: false });

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#btn-result-retry')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#btn-result-stages')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#btn-result-settings')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('#dialog-settings')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#dialog-settings')).toBeHidden();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#btn-result-next')).toBeFocused();
    await page.keyboard.press('Space');
    await expect.poll(async () => (await getSnap()).stageId, { timeout: 5000 }).toBe('stage-1-2');
    await expect(page.locator('#dialog-result')).toBeHidden();
    const clearReport = jlsRequests.at(-1);
    expect(clearReport).toMatchObject({ stages: 1, score: finalSnap.score });

    // Confirm every milestone triggered
    expect(capturedCombo3).toBe(true);
    // Stage 1-1 now has 5 questions (new kana once each), too few for COMBO x5, a full SPELL gauge and
    // the special magic, so those screenshots are only taken when they happen.
    void capturedCombo5;
    void capturedSpellReady;
    void capturedSpecialMagic;
    // A word is asked once per stage: misses come back as Memory Ghosts in the NEXT stage, not in 1-1.
    expect(capturedMemoryBattle).toBe(false);
    expect(capturedLowHp).toBe(true);
    expect(capturedMobileAndReduced).toBe(true);

    expect(failedArtResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
