import { describe, expect, it } from 'vitest';
import { computeDifficulty, difficultyFromValue, MIN_BOSS_WINDUP_MS, scaleBossAttack } from '../../src/learning/difficulty';
import { createQuestion } from '../../src/learning/questionFactory';
import type { StageRecord } from '../../src/learning/types';
import type { LearningItem } from '../../src/content/types';

function records(count: number, accuracy: number): Record<string, StageRecord> {
  return Object.fromEntries(Array.from({ length: count }, (_, i) => [`s${i}`, {
    stageId: `s${i}`, cleared: true, bestScore: 500, bestAccuracy: accuracy, bestMedal: null, clearCount: 1,
    updatedAtUtc: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
  }]));
}

describe('difficulty (ADR-010)', () => {
  it('starts gentle and reaches the hardest settings at 100 cleared stages', () => {
    expect(computeDifficulty({})).toMatchObject({ value: 0, level: 1, closeDistractors: 1, answerTimeSec: 10 });
    expect(computeDifficulty(records(100, 80))).toMatchObject({ value: 10, level: 10, closeDistractors: 3, answerTimeSec: 5 });
  });

  it('rises a little with every cleared stage and never goes down when clearing more', () => {
    let previous = -1;
    for (let cleared = 0; cleared <= 100; cleared += 1) {
      const { value } = computeDifficulty(records(cleared, 80));
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
    expect(computeDifficulty(records(30, 80)).level).toBe(4);
  });

  it('holds back learners whose recent accuracy is low and lifts strong ones', () => {
    expect(computeDifficulty(records(30, 50)).value).toBe(1.5);
    expect(computeDifficulty(records(30, 70)).value).toBe(2.5);
    expect(computeDifficulty(records(30, 95)).value).toBe(3.5);
    expect(computeDifficulty(records(1, 10)).value).toBe(0.1); // too few clears to judge
    expect(computeDifficulty(records(5, 40)).value).toBe(0);
  });

  it('ignores stages that were not cleared', () => {
    const r = records(10, 80);
    r['s0'] = { ...r['s0']!, cleared: false };
    expect(computeDifficulty(r).value).toBe(0.9);
  });

  it('times the challenge answer in half seconds from 10 down to 5', () => {
    expect([0, 2, 4, 6, 8, 10].map((v) => difficultyFromValue(v).answerTimeSec)).toEqual([10, 9, 8, 7, 6, 5]);
  });

  it('makes guardians faster but always leaves time to jump', () => {
    const boss = { windupMs: 900, waveSpeed: 585 };
    expect(scaleBossAttack(boss, difficultyFromValue(0))).toEqual({ windupMs: 1080, waveSpeed: 497 });
    expect(scaleBossAttack(boss, difficultyFromValue(10))).toEqual({ windupMs: 720, waveSpeed: 702 });
    expect(scaleBossAttack({ windupMs: 800, waveSpeed: 500 }, difficultyFromValue(10)).windupMs).toBe(MIN_BOSS_WINDUP_MS);
  });
});

describe('look-alike wrong choices', () => {
  const kana = 'きさちかくけこあいうえお';
  const romaji = ['ki', 'sa', 'chi', 'ka', 'ku', 'ke', 'ko', 'a', 'i', 'u', 'e', 'o'];
  const items = new Map<string, LearningItem>([...kana].map((surface, i) => [surface, {
    id: surface, script: 'hiragana', surface, kana: surface, romaji: romaji[i]!, aliases: [], promptKey: 'p', meaningKey: 'm',
    hintKey: 'h', audio: null, image: null, tags: [], stage: 1, readingType: null,
    distractorIds: i === 0 ? [...kana.slice(1)] : ['あ', 'い', 'う'],
  }]));
  const wrong = (closeDistractors: number | undefined, seed: number) =>
    createQuestion({ encounterId: 'e', itemId: 'き', itemMap: items, seed, isGhost: false, ...(closeDistractors === undefined ? {} : { closeDistractors }) })
      .choices.filter((c) => !c.isCorrect).map((c) => c.itemId);

  it('uses the three closest by default and at the top level', () => {
    expect(new Set(wrong(undefined, 1))).toEqual(new Set(['さ', 'ち', 'か']));
    expect(new Set(wrong(3, 1))).toEqual(new Set(['さ', 'ち', 'か']));
  });

  it('at level 1 keeps one look-alike and draws the others from the far half of the list', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const ids = wrong(1, seed);
      expect(ids).toHaveLength(3);
      expect(ids).toContain('さ');
      const far = [...kana.slice(6)];
      expect(ids.filter((id) => far.includes(id))).toHaveLength(2);
    }
  });
});
