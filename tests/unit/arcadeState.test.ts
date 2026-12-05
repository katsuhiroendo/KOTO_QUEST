import { describe, expect, it } from 'vitest';
import {
  SPELL_MAX_SEGMENTS,
  advanceSpellGauge,
  createInitialSpellGaugeState,
  getComboTier,
  getHpTier,
  selectAnswerAnnouncement,
  shouldShowTouchControls,
} from '../../src/ui/arcadeState';

describe('Arcade-v2 HUD & SPELL Gauge State (KQ-ARCADE-002 Section 41)', () => {
  it('fills 5 SPELL segments on hint-free first-attempt corrects, fires SPELL READY, casts special magic, and resets', () => {
    let state = createInitialSpellGaugeState();
    for (let i = 1; i <= SPELL_MAX_SEGMENTS; i += 1) {
      const res = advanceSpellGauge(state, {
        attemptId: `att-${i}`,
        isCorrect: true,
        isFirstAttempt: true,
        hintUsed: false,
      });
      state = res.nextState;
      expect(res.didIncrement).toBe(true);
      expect(res.castSpecialMagic).toBe(false);
      expect(state.segments).toBe(i);
      expect(res.justBecameReady).toBe(i === SPELL_MAX_SEGMENTS);
    }
    expect(state.ready).toBe(true);

    // Next hint-free first-attempt correct casts special magic and resets to 0
    const castRes = advanceSpellGauge(state, {
      attemptId: 'att-6',
      isCorrect: true,
      isFirstAttempt: true,
      hintUsed: false,
    });
    expect(castRes.castSpecialMagic).toBe(true);
    expect(castRes.nextState.segments).toBe(0);
    expect(castRes.nextState.ready).toBe(false);
  });

  it('prevents duplicate attemptIds, wrong answers, hinted answers, and retries from incrementing SPELL gauge', () => {
    let state = createInitialSpellGaugeState();
    const first = advanceSpellGauge(state, {
      attemptId: 'att-dup',
      isCorrect: true,
      isFirstAttempt: true,
      hintUsed: false,
    });
    state = first.nextState;
    expect(state.segments).toBe(1);

    // Duplicate spam attemptId ignored
    const dup = advanceSpellGauge(state, {
      attemptId: 'att-dup',
      isCorrect: true,
      isFirstAttempt: true,
      hintUsed: false,
    });
    expect(dup.duplicateIgnored).toBe(true);
    expect(dup.nextState.segments).toBe(1);

    // Wrong answer never increments
    const wrong = advanceSpellGauge(state, {
      attemptId: 'att-wrong',
      isCorrect: false,
      isFirstAttempt: true,
      hintUsed: false,
    });
    expect(wrong.nextState.segments).toBe(1);

    // Retry after wrong answer never increments
    const retry = advanceSpellGauge(wrong.nextState, {
      attemptId: 'att-retry',
      isCorrect: true,
      isFirstAttempt: false,
      hintUsed: false,
    });
    expect(retry.nextState.segments).toBe(1);

    // Hinted answer never increments
    const hinted = advanceSpellGauge(retry.nextState, {
      attemptId: 'att-hint',
      isCorrect: true,
      isFirstAttempt: true,
      hintUsed: true,
    });
    expect(hinted.nextState.segments).toBe(1);
  });

  it('computes HP color tiers accurately per Section 8 thresholds', () => {
    expect(getHpTier(5, 5, false)).toBe('high');
    expect(getHpTier(4, 5, false)).toBe('high');
    expect(getHpTier(3, 5, false)).toBe('mid');
    expect(getHpTier(2, 5, false)).toBe('mid');
    expect(getHpTier(1, 5, false)).toBe('low');
    expect(getHpTier(0, 5, false)).toBe('empty');
    expect(getHpTier(0, 5, true)).toBe('high');
  });

  it('computes COMBO display tiers and PC vs touch visibility cleanly', () => {
    expect(getComboTier(0)).toBe('none');
    expect(getComboTier(1)).toBe('none');
    expect(getComboTier(2)).toBe('small');
    expect(getComboTier(3)).toBe('mid');
    expect(getComboTier(4)).toBe('mid');
    expect(getComboTier(5)).toBe('large');

    expect(
      shouldShowTouchControls({
        isCoarsePointer: false,
        hasTouchPoints: false,
        viewportWidth: 1280,
        forceShowInSettings: false,
      }),
    ).toBe(false);
    expect(
      shouldShowTouchControls({
        isCoarsePointer: false,
        hasTouchPoints: false,
        viewportWidth: 1280,
        forceShowInSettings: true,
      }),
    ).toBe(true);
    expect(
      shouldShowTouchControls({
        isCoarsePointer: true,
        hasTouchPoints: true,
        viewportWidth: 360,
        forceShowInSettings: false,
      }),
    ).toBe(true);
  });

  it('selects one Arcade Announcement and translates its explanatory text', () => {
    const translate = (key: string, values?: Readonly<Record<string, string | number>>) =>
      `${key} ${values?.['romaji'] ?? ''}`;
    const ghostWin = selectAnswerAnnouncement({
      isCorrect: true,
      timedOut: false,
      isGhost: true,
      isFirstAttempt: true,
      hintUsed: false,
      comboAfter: 2,
      comboBonus: 0,
      castSpecialMagic: false,
      surface: 'あ',
      romaji: 'a',
      pointsAwarded: 100,
    }, translate);
    expect(ghostWin.main).toBe('MEMORY RECOVERED');

    const combo5 = selectAnswerAnnouncement({
      isCorrect: true,
      timedOut: false,
      isGhost: false,
      isFirstAttempt: true,
      hintUsed: false,
      comboAfter: 5,
      comboBonus: 0,
      castSpecialMagic: false,
      surface: 'お',
      romaji: 'o',
      pointsAwarded: 100,
    }, translate);
    expect(combo5.main).toBe('COMBO x5!');

    const miss = selectAnswerAnnouncement({
      isCorrect: false,
      timedOut: false,
      isGhost: false,
      isFirstAttempt: true,
      hintUsed: false,
      comboAfter: 0,
      comboBonus: 0,
      castSpecialMagic: false,
      surface: 'い',
      romaji: 'i',
      pointsAwarded: 0,
    }, translate);
    expect(miss.main).toBe('MISS!');
    expect(miss.sub).toBe('combat.wrong i');
  });
});
