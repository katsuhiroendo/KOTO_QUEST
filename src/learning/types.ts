import type { UiLanguage } from '../ui/i18n';
import type { PlayMode } from '../content/types';

export type GameState =
  | 'BOOT'
  | 'HOME'
  | 'WORLD_SELECT'
  | 'LOADING'
  | 'PLAYING'
  | 'ENCOUNTER'
  | 'FEEDBACK'
  | 'PAUSED'
  | 'RESULT'
  | 'GAME_OVER';

export type MedalTier = 'gold' | 'silver' | 'bronze';

export interface Choice {
  readonly id: string;
  readonly label: string;
  readonly itemId: string;
  readonly isCorrect: boolean;
}

export interface Question {
  readonly context?: string;
  readonly questionId: string;
  readonly encounterId: string;
  readonly itemId: string;
  readonly surface: string;
  readonly romaji: string;
  readonly promptKey: string;
  readonly meaningKey: string;
  readonly hintKey: string;
  readonly audio: string | null;
  readonly isGhost: boolean;
  readonly choices: readonly Choice[];
}

export interface MasteryRecord {
  readonly itemId: string;
  readonly box: number; // 0..5
  readonly dueAtUtc: string;
  readonly lastSeenAtUtc: string;
  readonly correctDates: readonly string[]; // distinct local YYYY-MM-DD dates
  readonly correctCount: number;
  readonly wrongCount: number;
}

export interface AttemptRecord {
  readonly attemptId: string;
  readonly itemId: string;
  readonly stageId: string;
  readonly isFirstAttempt: boolean;
  readonly hintUsed: boolean;
  readonly isCorrect: boolean;
  readonly timedOut: boolean;
  readonly chosenChoiceId: string | null;
  readonly timestampUtc: string;
}

export interface StageRecord {
  readonly stageId: string;
  readonly cleared: boolean;
  readonly bestScore: number;
  readonly bestAccuracy: number; // 0..100
  readonly bestMedal: MedalTier | null;
  readonly clearCount: number;
  readonly updatedAtUtc: string;
}

export interface LearningProgress {
  readonly masteryByItem: Readonly<Record<string, MasteryRecord>>;
  readonly stageRecords: Readonly<Record<string, StageRecord>>;
  readonly pendingGhostItemIds: readonly string[];
  readonly totalPlaySeconds: number;
}

export interface GhostQueueEntry {
  readonly itemId: string;
  readonly earliestSlotIndex: number;
}

export interface EvaluationResult {
  readonly duplicate: boolean;
  readonly locked: boolean;
  readonly isCorrect: boolean;
  readonly timedOut: boolean;
  readonly isFirstAttempt: boolean;
  readonly hintUsed: boolean;
  readonly itemId: string;
  readonly surface: string;
  readonly correctRomaji: string;
  readonly pointsAwarded: number;
  readonly comboBonus: number;
  readonly hpAfter: number;
  readonly scoreAfter: number;
  readonly comboAfter: number;
  readonly shouldRetry: boolean;
  readonly isGameOver: boolean;
  readonly attemptRecord: AttemptRecord | null;
}

export interface StageClearSummary {
  readonly stageId: string;
  readonly score: number;
  readonly firstAttemptCorrectNoHint: number;
  readonly firstAttemptTotal: number;
  readonly accuracyPercent: number;
  readonly medal: MedalTier;
  readonly maxCombo: number;
  readonly scrollsCollected: number;
  readonly totalScrolls: number;
  readonly practicedItemIds: readonly string[];
  readonly carryOverGhostItemIds: readonly string[];
  /** Ghosts from earlier stages answered right first time here: no longer pending. */
  readonly reviewedGhostItemIds: readonly string[];
}

export interface SavedCheckpoint {
  readonly stageId: string;
  readonly playMode: PlayMode;
  readonly seed: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly checkpointX: number;
  readonly checkpointY: number;
  readonly hp: number;
  readonly score: number;
  readonly combo: number;
  readonly maxCombo: number;
  readonly solvedEncounterIds: readonly string[];
  readonly collectedIds: readonly string[];
  readonly encounterItemQueue: readonly string[];
  readonly reviewQueue: readonly GhostQueueEntry[];
  readonly ghostsInjectedCount: number;
  readonly firstAttemptTotal: number;
  readonly firstAttemptCorrectNoHint: number;
  readonly practicedItemIds: readonly string[];
  readonly activeQuestion: Question | null;
  readonly activeAttemptCount: number;
  readonly activeHintUsed: boolean;
  readonly savedAtUtc: string;
}

export interface UserSettings {
  readonly language: UiLanguage;
  readonly bgmVolume: number; // 0..1
  readonly sfxVolume: number; // 0..1
  readonly voiceVolume: number; // 0..1
  readonly reducedMotion: boolean;
  readonly playMode: PlayMode;
  readonly showTouchControls?: boolean;
}
