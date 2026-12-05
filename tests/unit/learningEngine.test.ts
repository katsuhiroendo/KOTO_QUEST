import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ContentPack, StagePack } from '../../src/content/types';
import { validateContentPack } from '../../src/content/validator';
import {
  applyAttemptToProgress,
  createInitialProgress,
  isItemMastered,
  applyStageClearToProgress,
  LEITNER_INTERVAL_DAYS,
} from '../../src/learning/mastery';
import { buildEncounterItemQueue, createQuestion, DROPPED_SLOT } from '../../src/learning/questionFactory';
import { calculateMedal, StageSession } from '../../src/learning/session';

const contentPack = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/content/hiragana-stage1.json'), 'utf-8'),
) as ContentPack;
const stagePack = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/content/stages-world1.json'), 'utf-8'),
) as StagePack;
const itemMap = validateContentPack(contentPack);
const stage1 = stagePack.worlds[0]!.stages[0]!;

describe('Learning Engine (T02-T07)', () => {
  it('T02: generates 1 correct + 3 unique non-colliding choices deterministically', () => {
    for (const item of contentPack.items) {
      const q1 = createQuestion({
        encounterId: 'enc-1',
        itemId: item.id,
        itemMap,
        seed: 12345,
        isGhost: false,
      });
      const q2 = createQuestion({
        encounterId: 'enc-1',
        itemId: item.id,
        itemMap,
        seed: 12345,
        isGhost: false,
      });

      expect(q1.choices).toHaveLength(4);
      expect(q1.choices.filter((c) => c.isCorrect)).toHaveLength(1);
      const uniqueLabels = new Set(q1.choices.map((c) => c.label));
      expect(uniqueLabels.size).toBe(4);
      expect(q1.choices.map((c) => c.id)).toEqual(q2.choices.map((c) => c.id));
    }
  });

  it('asks each of the 5 Stage 1 characters once', () => {
    const queue = buildEncounterItemQueue(
      stage1,
      itemMap,
      createInitialProgress(),
      4242,
      '2026-12-04T00:00:00.000Z',
    );
    expect(queue).toHaveLength(10);
    for (const reqId of stage1.newItemIds) {
      expect(queue).toContain(reqId);
    }
    // Each new kana is asked once; enemies without a word are dropped.
    const asked = queue.filter((id) => id !== DROPPED_SLOT);
    expect(new Set(asked).size).toBe(asked.length);
    expect(asked).toHaveLength(5);
  });

  it('T03 & T04: awards score/combo, blocks rapid clicks within 500ms, and deduplicates attemptId', () => {
    const session = new StageSession({
      stage: stage1,
      itemMap,
      progress: createInitialProgress(),
      playMode: 'standard',
      seed: 99,
      nowUtcIso: '2026-12-04T00:00:00.000Z',
    });

    const enc0 = stage1.encounters![0]!;
    const q0 = session.startEncounter(enc0, 0);
    const wrongChoice = q0.choices.find((c) => !c.isCorrect)!;
    const correctChoice = q0.choices.find((c) => c.isCorrect)!;

    // First wrong answer -> HP 5 -> 4, retry requested
    const rWrong = session.evaluateAnswer({
      questionId: q0.questionId,
      choiceId: wrongChoice.id,
      attemptId: 'att-1',
      nowMs: 1000,
      nowUtcIso: '2026-12-04T00:00:01.000Z',
    });
    expect(rWrong.isCorrect).toBe(false);
    expect(rWrong.hpAfter).toBe(4);
    expect(rWrong.shouldRetry).toBe(true);

    // Duplicate attemptId -> ignored
    const rDup = session.evaluateAnswer({
      questionId: q0.questionId,
      choiceId: wrongChoice.id,
      attemptId: 'att-1',
      nowMs: 2000,
      nowUtcIso: '2026-12-04T00:00:02.000Z',
    });
    expect(rDup.duplicate).toBe(true);
    expect(session.getHp()).toBe(4);

    // Rapid click within 500ms lock -> locked
    const rLocked = session.evaluateAnswer({
      questionId: q0.questionId,
      choiceId: correctChoice.id,
      attemptId: 'att-2',
      nowMs: 1200,
      nowUtcIso: '2026-12-04T00:00:01.200Z',
    });
    expect(rLocked.locked).toBe(true);
    expect(session.isEncounterSolved(enc0.id)).toBe(false);

    // Retry after 500ms -> correct (+100 pts, combo 1)
    const rRetry = session.evaluateAnswer({
      questionId: q0.questionId,
      choiceId: correctChoice.id,
      attemptId: 'att-3',
      nowMs: 1600,
      nowUtcIso: '2026-12-04T00:00:01.600Z',
    });
    expect(rRetry.isCorrect).toBe(true);
    expect(rRetry.isFirstAttempt).toBe(false);
    expect(rRetry.pointsAwarded).toBe(100);
    expect(session.getScore()).toBe(100);
    expect(session.isEncounterSolved(enc0.id)).toBe(true);

    // Next 2 consecutive correct answers -> 3rd streak gives +50 combo bonus
    for (let i = 1; i <= 2; i += 1) {
      const enc = stage1.encounters![i]!;
      const q = session.startEncounter(enc, i);
      const ans = q.choices.find((c) => c.isCorrect)!;
      const res = session.evaluateAnswer({
        questionId: q.questionId,
        choiceId: ans.id,
        attemptId: `att-streak-${i}`,
        nowMs: 3000 + i * 1000,
        nowUtcIso: '2026-12-04T00:00:05.000Z',
      });
      expect(res.isCorrect).toBe(true);
      if (i === 2) {
        expect(res.comboAfter).toBe(3);
        expect(res.comboBonus).toBe(50);
      }
    }
    expect(session.getScore()).toBe(350);
  });

  it('T05: a missed word is not asked again in the stage, returns once as a Memory Ghost next stage, and obeys Leitner box 0..5 + 2-day mastery rule', () => {
    const session = new StageSession({
      stage: stage1,
      itemMap,
      progress: createInitialProgress(),
      playMode: 'standard',
      seed: 777,
      nowUtcIso: '2026-12-04T00:00:00.000Z',
    });

    // Miss encounter 0, then solve it
    const q0 = session.startEncounter(stage1.encounters![0]!, 0);
    const missedItemId = q0.itemId;
    session.evaluateAnswer({
      questionId: q0.questionId,
      choiceId: q0.choices.find((c) => !c.isCorrect)!.id,
      attemptId: 'g-miss',
      nowMs: 1000,
      nowUtcIso: '2026-12-04T00:00:01.000Z',
    });
    session.evaluateAnswer({
      questionId: q0.questionId,
      choiceId: q0.choices.find((c) => c.isCorrect)!.id,
      attemptId: 'g-fix',
      nowMs: 2000,
      nowUtcIso: '2026-12-04T00:00:02.000Z',
    });

    // Solve encounters 1..4 (new items covered), then encounter 5 (surplus enemy >= 3 after 0) should inject Ghost!
    for (let i = 1; i <= 4; i += 1) {
      const q = session.startEncounter(stage1.encounters![i]!, i);
      session.evaluateAnswer({
        questionId: q.questionId,
        choiceId: q.choices.find((c) => c.isCorrect)!.id,
        attemptId: `g-ok-${i}`,
        nowMs: 3000 + i * 1000,
        nowUtcIso: '2026-12-04T00:00:05.000Z',
      });
    }

    // The missed word is NOT asked again in this stage: it waits for the next stage as a Memory Ghost.
    // Every question is the word already shown over the enemy (no swap when the battle starts).
    for (let i = 5; i < stage1.encounters!.length; i += 1) {
      const q = session.startEncounter(stage1.encounters![i]!, i);
      expect(q.isGhost).toBe(false);
      expect(q.itemId).toBe(session.getEncounterAssignedItemId(i));
      session.evaluateAnswer({
        questionId: q.questionId,
        choiceId: q.choices.find((c) => c.isCorrect)!.id,
        attemptId: `g-rest-${i}`,
        nowMs: 20000 + i * 1000,
        nowUtcIso: '2026-12-04T00:00:30.000Z',
      });
    }
    const summary = session.buildClearSummary();
    expect(summary.carryOverGhostItemIds).toEqual([missedItemId]);

    // Next stage: the missed word is in the queue once, shown as a ghost, and cleared once answered right.
    let next = applyStageClearToProgress(createInitialProgress(), 'stage-1-1', 900, 90, 'gold', summary.carryOverGhostItemIds, '2026-12-04T00:01:00.000Z');
    expect(next.pendingGhostItemIds).toEqual([missedItemId]);
    const stage2 = stagePack.worlds[0]!.stages[1]!;
    const session2 = new StageSession({ stage: stage2, itemMap, progress: next, playMode: 'standard', seed: 778, nowUtcIso: '2026-12-05T00:00:00.000Z' });
    const slot = stage2.encounters!.findIndex((_, i) => session2.getEncounterAssignedItemId(i) === missedItemId);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(stage2.encounters!.filter((_, i) => session2.getEncounterAssignedItemId(i) === missedItemId)).toHaveLength(1);
    const ghostQ = session2.startEncounter(stage2.encounters![slot]!, slot);
    expect(ghostQ.isGhost).toBe(true);
    session2.evaluateAnswer({
      questionId: ghostQ.questionId,
      choiceId: ghostQ.choices.find((c) => c.isCorrect)!.id,
      attemptId: 'ghost-ok',
      nowMs: 1000,
      nowUtcIso: '2026-12-05T00:00:01.000Z',
    });
    const summary2 = session2.buildClearSummary();
    expect(summary2.reviewedGhostItemIds).toEqual([missedItemId]);
    next = applyStageClearToProgress(next, 'stage-1-2', 900, 90, 'gold', summary2.carryOverGhostItemIds, '2026-12-05T00:01:00.000Z', summary2.reviewedGhostItemIds);
    expect(next.pendingGhostItemIds).toEqual([]);

    // Leitner box & mastery rule check
    let progress = createInitialProgress();
    const baseTime = '2026-12-04T00:00:00.000Z';
    // 3 first-try correct answers on the SAME day -> box=3, NOT yet mastered (needs >= 2 distinct local dates)
    for (let i = 0; i < 3; i += 1) {
      progress = applyAttemptToProgress(
        progress,
        {
          attemptId: `m-${i}`,
          itemId: 'hiragana-a',
          stageId: 'stage-1-1',
          isFirstAttempt: true,
          hintUsed: false,
          isCorrect: true,
          timedOut: false,
          chosenChoiceId: 'c',
          timestampUtc: baseTime,
        },
        '2026-12-04',
      );
    }
    expect(progress.masteryByItem['hiragana-a']?.box).toBe(3);
    expect(isItemMastered(progress.masteryByItem['hiragana-a'])).toBe(false);

    // Hint-assisted correct answer does NOT increment box
    progress = applyAttemptToProgress(
      progress,
      {
        attemptId: 'm-hint',
        itemId: 'hiragana-a',
        stageId: 'stage-1-1',
        isFirstAttempt: true,
        hintUsed: true,
        isCorrect: true,
        timedOut: false,
        chosenChoiceId: 'c',
        timestampUtc: baseTime,
      },
      '2026-12-05',
    );
    expect(progress.masteryByItem['hiragana-a']?.box).toBe(3);

    // Next day first-try correct without hint -> box=4, 2 distinct days -> mastered!
    progress = applyAttemptToProgress(
      progress,
      {
        attemptId: 'm-day2',
        itemId: 'hiragana-a',
        stageId: 'stage-1-1',
        isFirstAttempt: true,
        hintUsed: false,
        isCorrect: true,
        timedOut: false,
        chosenChoiceId: 'c',
        timestampUtc: '2026-12-05T00:00:00.000Z',
      },
      '2026-12-05',
    );
    const rec = progress.masteryByItem['hiragana-a']!;
    expect(rec.box).toBe(4);
    expect(isItemMastered(rec)).toBe(true);
    const diffDays = Math.round(
      (Date.parse(rec.dueAtUtc) - Date.parse('2026-12-05T00:00:00.000Z')) / (24 * 3600 * 1000),
    );
    expect(diffDays).toBe(LEITNER_INTERVAL_DAYS[4]);
  });

  it('T06 & T07: enforces practice mode, HP0 game over, hint scoring, and medal tiers', () => {
    // Practice mode: never loses HP
    const practice = new StageSession({
      stage: stage1,
      itemMap,
      progress: createInitialProgress(),
      playMode: 'practice',
      seed: 10,
      nowUtcIso: '2026-12-04T00:00:00.000Z',
    });
    const pq = practice.startEncounter(stage1.encounters![0]!, 0);
    const pWrong = practice.evaluateAnswer({
      questionId: pq.questionId,
      choiceId: pq.choices.find((c) => !c.isCorrect)!.id,
      attemptId: 'p-1',
      nowMs: 1000,
      nowUtcIso: '2026-12-04T00:00:01.000Z',
    });
    expect(pWrong.hpAfter).toBe(5);
    expect(pWrong.isGameOver).toBe(false);

    // Hint gives +50 pts
    expect(practice.activateHint()).toBe(true);
    const pHintCorrect = practice.evaluateAnswer({
      questionId: pq.questionId,
      choiceId: pq.choices.find((c) => c.isCorrect)!.id,
      attemptId: 'p-2',
      nowMs: 2000,
      nowUtcIso: '2026-12-04T00:00:02.000Z',
    });
    expect(pHintCorrect.pointsAwarded).toBe(50);

    // Challenge mode timeout & HP0 -> Game Over
    const challenge = new StageSession({
      stage: stage1,
      itemMap,
      progress: createInitialProgress(),
      playMode: 'challenge',
      seed: 11,
      nowUtcIso: '2026-12-04T00:00:00.000Z',
    });
    const cq = challenge.startEncounter(stage1.encounters![0]!, 0);
    let lastRes = null;
    for (let i = 0; i < 5; i += 1) {
      lastRes = challenge.evaluateAnswer({
        questionId: cq.questionId,
        choiceId: null,
        attemptId: `c-to-${i}`,
        nowMs: 1000 + i * 1000,
        nowUtcIso: '2026-12-04T00:00:01.000Z',
        timedOut: true,
      });
    }
    expect(lastRes?.hpAfter).toBe(0);
    expect(lastRes?.isGameOver).toBe(true);

    // Medal thresholds & Secret Word Scrolls scoring
    expect(calculateMedal(100)).toBe('gold');
    expect(calculateMedal(80)).toBe('gold');
    expect(calculateMedal(79)).toBe('silver');
    expect(calculateMedal(60)).toBe('silver');
    expect(calculateMedal(59)).toBe('bronze');

    expect(practice.getTotalScrolls()).toBe(3);
    expect(practice.collectItem('scroll-1', 'scroll')).toBe(true);
    expect(practice.collectItem('scroll-1', 'scroll')).toBe(false);
    expect(practice.getScrollsCollected()).toBe(1);
    expect(practice.buildClearSummary().scrollsCollected).toBe(1);
  });

  it('the treasure gives 300 points and 1 HP, up to the maximum', () => {
    const session = new StageSession({
      stage: stage1,
      itemMap,
      progress: createInitialProgress(),
      playMode: 'standard',
      seed: 7,
      nowUtcIso: '2026-12-05T00:00:00.000Z',
    });
    session.takeBossHit();
    expect(session.getHp()).toBe(4);
    const before = session.getScore();
    expect(session.collectItem('treasure', 'treasure')).toBe(true);
    expect(session.getHp()).toBe(5);
    expect(session.getScore() - before).toBe(300);
    expect(session.collectItem('treasure', 'treasure')).toBe(false);
    expect(session.collectItem('treasure-b', 'treasure')).toBe(true);
    expect(session.getHp()).toBe(5);
  });
});
