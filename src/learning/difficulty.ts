import type { StageRecord } from './types';

/** How hard play is for one learner, derived only from their stage records (docs/spec/game-design.md, ADR-010). */
export interface Difficulty {
  /** 0–10, rising 0.1 per cleared stage and held back when recent accuracy is low. */
  readonly value: number;
  /** 1–10, shown to the player as "Lv.n". */
  readonly level: number;
  /** How many of the three wrong choices are look-alikes of the answer (1–3). */
  readonly closeDistractors: number;
  /** Seconds to answer in challenge mode (10 → 5). */
  readonly answerTimeSec: number;
  /** Multipliers for a guardian's wind-up time and wave speed. */
  readonly bossWindupScale: number;
  readonly bossWaveScale: number;
}

export const MIN_BOSS_WINDUP_MS = 700;
const RECENT_STAGES = 5;

function accuracyAdjustment(records: readonly StageRecord[]): number {
  if (records.length < 2) return 0;
  const recent = [...records]
    .sort((a, b) => Date.parse(b.updatedAtUtc) - Date.parse(a.updatedAtUtc))
    .slice(0, RECENT_STAGES);
  const average = recent.reduce((sum, record) => sum + record.bestAccuracy, 0) / recent.length;
  if (average < 60) return -1.5;
  if (average < 75) return -0.5;
  if (average >= 90) return 0.5;
  return 0;
}

export function difficultyFromValue(raw: number): Difficulty {
  const value = Math.round(Math.min(10, Math.max(0, raw)) * 100) / 100;
  const t = value / 10;
  return {
    value,
    level: Math.min(10, Math.floor(value) + 1),
    closeDistractors: Math.min(3, Math.max(1, Math.round(3 * (0.3 + 0.7 * t)))),
    answerTimeSec: Math.floor((10 - 5 * t) * 2) / 2,
    bossWindupScale: 1.2 - 0.4 * t,
    bossWaveScale: 0.85 + 0.35 * t,
  };
}

export function computeDifficulty(stageRecords: Readonly<Record<string, StageRecord>>): Difficulty {
  const cleared = Object.values(stageRecords).filter((record) => record.cleared);
  return difficultyFromValue(cleared.length * 0.1 + accuracyAdjustment(cleared));
}

/** Applies the difficulty to a guardian's attack timing. */
export function scaleBossAttack(
  boss: { readonly windupMs: number; readonly waveSpeed: number },
  difficulty: Difficulty,
): { windupMs: number; waveSpeed: number } {
  return {
    windupMs: Math.max(MIN_BOSS_WINDUP_MS, Math.round(boss.windupMs * difficulty.bossWindupScale)),
    waveSpeed: Math.round(boss.waveSpeed * difficulty.bossWaveScale),
  };
}
