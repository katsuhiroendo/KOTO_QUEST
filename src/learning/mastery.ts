import type { AttemptRecord, LearningProgress, MasteryRecord, MedalTier, StageRecord } from './types';

export const LEITNER_INTERVAL_DAYS: readonly number[] = [0, 1, 3, 7, 14, 30];
export const MAX_MASTERY_BOX = 5;
export const MASTERED_MIN_BOX = 3;
export const MASTERED_MIN_DISTINCT_DAYS = 2;

export function createInitialProgress(): LearningProgress {
  return {
    masteryByItem: {},
    stageRecords: {},
    pendingGhostItemIds: [],
    totalPlaySeconds: 0,
  };
}

export function getLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysUtc(isoUtc: string, days: number): string {
  const ms = Date.parse(isoUtc);
  const base = Number.isNaN(ms) ? Date.now() : ms;
  return new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
}

export function isItemMastered(record: MasteryRecord | undefined): boolean {
  if (!record) return false;
  return record.box >= MASTERED_MIN_BOX && record.correctDates.length >= MASTERED_MIN_DISTINCT_DAYS;
}

export function getItemAccuracyPercent(record: MasteryRecord | undefined): number {
  if (!record) return 0;
  const total = record.correctCount + record.wrongCount;
  if (total === 0) return 0;
  return Math.round((record.correctCount / total) * 100);
}

/**
 * Pure mastery transition following docs/spec/learning-content.md:
 * - box 0..5
 * - First attempt without hint correct => box + 1, record local date
 * - First attempt wrong/timeout => box - 1 (min 0), wrongCount + 1
 * - Retry correct or hint-assisted correct => no box increment
 */
export function applyAttemptToProgress(
  progress: LearningProgress,
  attempt: AttemptRecord,
  localDateStr: string,
): LearningProgress {
  const prev = progress.masteryByItem[attempt.itemId];
  const prevBox = prev?.box ?? 0;
  const prevDates = prev?.correctDates ?? [];
  let nextBox = prevBox;
  let nextDates = prevDates;
  let nextCorrectCount = prev?.correctCount ?? 0;
  let nextWrongCount = prev?.wrongCount ?? 0;

  if (attempt.isCorrect) {
    nextCorrectCount += 1;
    if (attempt.isFirstAttempt && !attempt.hintUsed) {
      nextBox = Math.min(MAX_MASTERY_BOX, prevBox + 1);
      if (!prevDates.includes(localDateStr)) {
        nextDates = [...prevDates, localDateStr];
      }
    }
  } else {
    nextWrongCount += 1;
    if (attempt.isFirstAttempt) {
      nextBox = Math.max(0, prevBox - 1);
    }
  }

  const intervalDays = LEITNER_INTERVAL_DAYS[nextBox] ?? 0;
  const nextRecord: MasteryRecord = {
    itemId: attempt.itemId,
    box: nextBox,
    dueAtUtc: addDaysUtc(attempt.timestampUtc, intervalDays),
    lastSeenAtUtc: attempt.timestampUtc,
    correctDates: nextDates,
    correctCount: nextCorrectCount,
    wrongCount: nextWrongCount,
  };

  return {
    ...progress,
    masteryByItem: {
      ...progress.masteryByItem,
      [attempt.itemId]: nextRecord,
    },
  };
}

const MEDAL_RANK: Record<MedalTier, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function applyStageClearToProgress(
  progress: LearningProgress,
  stageId: string,
  score: number,
  accuracyPercent: number,
  medal: MedalTier,
  carryOverGhostItemIds: readonly string[],
  nowUtcIso: string,
  reviewedGhostItemIds: readonly string[] = [],
): LearningProgress {
  const prev = progress.stageRecords[stageId];
  const bestMedal: MedalTier =
    prev?.bestMedal && MEDAL_RANK[prev.bestMedal] >= MEDAL_RANK[medal] ? prev.bestMedal : medal;

  const updatedRecord: StageRecord = {
    stageId,
    cleared: true,
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracyPercent),
    bestMedal,
    clearCount: (prev?.clearCount ?? 0) + 1,
    updatedAtUtc: nowUtcIso,
  };

  // Ghosts answered right this time are done; words missed this time wait for the next stage.
  const reviewed = new Set(reviewedGhostItemIds);
  const mergedGhosts = Array.from(
    new Set([...progress.pendingGhostItemIds.filter((id) => !reviewed.has(id)), ...carryOverGhostItemIds]),
  );

  return {
    ...progress,
    stageRecords: {
      ...progress.stageRecords,
      [stageId]: updatedRecord,
    },
    pendingGhostItemIds: mergedGhosts,
  };
}
