import type { LearningProgress } from '../learning/types';
import { JLS_URL } from './jlsGate';

export interface RankingEntry {
  readonly rank: number;
  readonly name: string;
  readonly stages: number;
  readonly score: number;
  readonly isMe: boolean;
}

export interface Ranking {
  readonly top3: readonly RankingEntry[];
  readonly myBest: { readonly rank: number; readonly stages: number; readonly score: number } | null;
}

export interface TotalScore {
  readonly stages: number;
  readonly score: number;
}

/** The ranking compares the sum of each cleared stage's best score, so replaying one stage cannot add up. */
export function getTotalScore(progress: Pick<LearningProgress, 'stageRecords'>): TotalScore {
  const cleared = Object.values(progress.stageRecords).filter((record) => record.cleared);
  return { stages: cleared.length, score: cleared.reduce((sum, record) => sum + record.bestScore, 0) };
}

/** Records the total in JLS and returns the current TOP 3; null when JLS cannot be reached. */
export async function syncRanking(ticket: string, total: TotalScore): Promise<Ranking | null> {
  try {
    const response = await fetch(`${JLS_URL}/api/v1/koto-quest/ranking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket, ...total }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<Ranking>;
    return Array.isArray(data.top3) ? { top3: data.top3, myBest: data.myBest ?? null } : null;
  } catch {
    return null;
  }
}
