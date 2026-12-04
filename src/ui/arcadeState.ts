import type { UiLanguage } from './i18n';

export const SPELL_MAX_SEGMENTS = 5;

export type HpTier = 'high' | 'mid' | 'low' | 'empty';

export interface SpellGaugeState {
  readonly segments: number;
  readonly ready: boolean;
  readonly processedAttemptIds: readonly string[];
}

export interface SpellAdvanceInput {
  readonly attemptId: string;
  readonly isCorrect: boolean;
  readonly isFirstAttempt: boolean;
  readonly hintUsed: boolean;
}

export interface SpellAdvanceResult {
  readonly nextState: SpellGaugeState;
  readonly didIncrement: boolean;
  readonly justBecameReady: boolean;
  readonly castSpecialMagic: boolean;
  readonly duplicateIgnored: boolean;
}

export type ArcadeCalloutTone =
  | 'round'
  | 'battle'
  | 'memory'
  | 'perfect'
  | 'combo'
  | 'boss'
  | 'miss'
  | 'clear';

export interface ArcadeAnnouncementPayload {
  readonly main: string;
  readonly sub: string;
  readonly tone: ArcadeCalloutTone;
  readonly durationMs: number;
}

export type ArcadeEventName =
  | 'ROUND_STARTED'
  | 'BATTLE_STARTED'
  | 'ANSWER_RESOLVED'
  | 'CORRECT_HIT'
  | 'WRONG_ANSWER'
  | 'COMBO_UPDATED'
  | 'SPELL_READY'
  | 'SPELL_CAST'
  | 'ENEMY_DEFEATED'
  | 'STAGE_CLEARED'
  | 'GAME_PAUSED'
  | 'GAME_RESUMED';

export function createInitialSpellGaugeState(): SpellGaugeState {
  return {
    segments: 0,
    ready: false,
    processedAttemptIds: [],
  };
}

/**
 * Pure visual SPELL gauge progression (KQ-ARCADE-002 Section 9):
 * - +1 segment per hint-free first-attempt correct answer.
 * - Reaches SPELL READY at 5 segments.
 * - Next hint-free first-attempt correct answer triggers special magic VFX and resets to 0.
 * - Wrong answers, hinted answers, retries, and duplicate attemptIds never increment the gauge.
 * - Purely visual: never alters damage, score, or victory rules.
 */
export function advanceSpellGauge(
  state: SpellGaugeState,
  input: SpellAdvanceInput,
): SpellAdvanceResult {
  if (state.processedAttemptIds.includes(input.attemptId)) {
    return {
      nextState: state,
      didIncrement: false,
      justBecameReady: false,
      castSpecialMagic: false,
      duplicateIgnored: true,
    };
  }

  const nextProcessed = [...state.processedAttemptIds.slice(-31), input.attemptId];

  if (!input.isCorrect || !input.isFirstAttempt || input.hintUsed) {
    return {
      nextState: {
        ...state,
        processedAttemptIds: nextProcessed,
      },
      didIncrement: false,
      justBecameReady: false,
      castSpecialMagic: false,
      duplicateIgnored: false,
    };
  }

  if (state.ready) {
    return {
      nextState: {
        segments: 0,
        ready: false,
        processedAttemptIds: nextProcessed,
      },
      didIncrement: false,
      justBecameReady: false,
      castSpecialMagic: true,
      duplicateIgnored: false,
    };
  }

  const nextSegments = Math.min(SPELL_MAX_SEGMENTS, state.segments + 1);
  const nextReady = nextSegments >= SPELL_MAX_SEGMENTS;
  return {
    nextState: {
      segments: nextSegments,
      ready: nextReady,
      processedAttemptIds: nextProcessed,
    },
    didIncrement: true,
    justBecameReady: !state.ready && nextReady,
    castSpecialMagic: false,
    duplicateIgnored: false,
  };
}

/**
 * KQ-ARCADE-002 Section 8 HP color tiers:
 * 61-100% high, 31-60% mid, 1-30% low, 0% empty.
 */
export function getHpTier(hp: number, maxHp: number, isPractice: boolean): HpTier {
  if (isPractice) return 'high';
  if (hp <= 0 || maxHp <= 0) return 'empty';
  const pct = (hp / maxHp) * 100;
  if (pct >= 61) return 'high';
  if (pct >= 31) return 'mid';
  return 'low';
}

export function getComboTier(combo: number): 'none' | 'small' | 'mid' | 'large' {
  if (combo < 2) return 'none';
  if (combo >= 5) return 'large';
  if (combo >= 3) return 'mid';
  return 'small';
}

export function shouldShowTouchControls(params: {
  readonly isCoarsePointer: boolean;
  readonly hasTouchPoints: boolean;
  readonly viewportWidth: number;
  readonly forceShowInSettings: boolean;
}): boolean {
  if (params.forceShowInSettings) return true;
  if (params.isCoarsePointer || params.hasTouchPoints) return true;
  return params.viewportWidth <= 844;
}

/**
 * Selects exactly ONE primary Arcade Announcement per answer event (KQ-ARCADE-002 Section 27).
 * Secondary notices (such as SPELL READY) are displayed beside the gauge to prevent stacking.
 */
export function selectAnswerAnnouncement(params: {
  readonly lang: UiLanguage;
  readonly isCorrect: boolean;
  readonly timedOut: boolean;
  readonly isGhost: boolean;
  readonly isFirstAttempt: boolean;
  readonly hintUsed: boolean;
  readonly comboAfter: number;
  readonly comboBonus: number;
  readonly castSpecialMagic: boolean;
  readonly surface: string;
  readonly romaji: string;
  readonly pointsAwarded: number;
}): ArcadeAnnouncementPayload {
  const ja = params.lang === 'ja';

  if (!params.isCorrect) {
    return {
      main: params.timedOut ? 'TIME UP!' : 'MISS!',
      sub: ja
        ? `正しい読み：「${params.romaji}」・もう一度挑戦！`
        : `Correct reading: "${params.romaji}" — Try again!`,
      tone: 'miss',
      durationMs: 480,
    };
  }

  if (params.castSpecialMagic) {
    return {
      main: 'PERFECT READ!',
      sub: ja
        ? `奥義発動！「${params.surface}」＝ ${params.romaji} · +${params.pointsAwarded}`
        : `ARCANE SPELL! "${params.surface}" = ${params.romaji} · +${params.pointsAwarded}`,
      tone: 'combo',
      durationMs: 760,
    };
  }

  if (params.isGhost) {
    return {
      main: 'MEMORY RECOVERED',
      sub: ja
        ? `記憶を取り戻した！「${params.surface}」＝ ${params.romaji}`
        : `Memory restored! "${params.surface}" = ${params.romaji}`,
      tone: 'memory',
      durationMs: 700,
    };
  }

  if (params.comboAfter === 5) {
    return {
      main: 'COMBO x5!',
      sub: ja
        ? `圧巻の5連続正解！+${params.pointsAwarded}`
        : `5-Hit Mastery Streak! +${params.pointsAwarded}`,
      tone: 'combo',
      durationMs: 880,
    };
  }

  if (params.comboAfter === 3) {
    return {
      main: 'COMBO x3!',
      sub:
        params.comboBonus > 0
          ? ja
            ? `CHAIN BONUS +${params.comboBonus}！`
            : `CHAIN BONUS +${params.comboBonus}!`
          : ja
            ? `3連続正解！`
            : `3-Hit Streak!`,
      tone: 'combo',
      durationMs: 720,
    };
  }

  if (params.comboBonus > 0) {
    return {
      main: 'CHAIN BONUS!',
      sub: `COMBO x${params.comboAfter} · +${params.comboBonus}`,
      tone: 'combo',
      durationMs: 700,
    };
  }

  if (params.isFirstAttempt && !params.hintUsed) {
    return {
      main: 'GREAT READ!',
      sub: `「${params.surface}」＝ ${params.romaji} · +${params.pointsAwarded}`,
      tone: 'perfect',
      durationMs: 520,
    };
  }

  return {
    main: 'CORRECT!',
    sub: `「${params.surface}」＝ ${params.romaji} · +${params.pointsAwarded}`,
    tone: 'perfect',
    durationMs: 460,
  };
}
