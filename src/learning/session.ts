import type { CollectibleKind, EncounterPlacement, LearningItem, PlayMode, StageConfig } from '../content/types';
import { buildEncounterItemQueue, createQuestion, DROPPED_SLOT } from './questionFactory';
import type {
  AttemptRecord,
  EvaluationResult,
  GhostQueueEntry,
  LearningProgress,
  MedalTier,
  Question,
  SavedCheckpoint,
  StageClearSummary,
} from './types';

export const INITIAL_HP = 5;
export const POINTS_CORRECT = 100;
export const POINTS_CORRECT_WITH_HINT = 50;
export const COMBO_STEP = 3;
export const COMBO_BONUS = 50;
export const COLLECTIBLE_POINTS = 20;
export const SCROLL_POINTS = 50;
export const TREASURE_POINTS = 300;
export const INPUT_LOCK_MS = 500;
export const MAX_GHOSTS_PER_STAGE = 4;
export const GHOST_MIN_GAP = 3;

export function calculateMedal(accuracyPercent: number): MedalTier {
  if (accuracyPercent >= 80) return 'gold';
  if (accuracyPercent >= 60) return 'silver';
  return 'bronze';
}

export class StageSession {
  public readonly stage: StageConfig;
  public readonly playMode: PlayMode;
  public readonly seed: number;

  private readonly itemMap: ReadonlyMap<string, LearningItem>;
  private readonly closeDistractors: number;
  private readonly encounterItemQueue: string[];
  private readonly solvedEncounterIds = new Set<string>();
  /** Enemies with no word in this stage: not placed, and not counted in the totals. */
  private readonly droppedEncounterIds = new Set<string>();
  private readonly collectedIds = new Set<string>();
  private readonly processedAttemptIds = new Set<string>();
  private readonly practicedItemIds = new Set<string>();
  private reviewQueue: GhostQueueEntry[] = [];
  /** Words missed in earlier stages: asked once here as Memory Ghosts (never a second time in a stage). */
  private readonly pendingGhostIds: ReadonlySet<string>;
  /** Written form + reading of each pending ghost: the same word may exist as another item (日・にち in W5 and W6). */
  private readonly pendingGhostWords: ReadonlyMap<string, readonly string[]>;
  private ghostsInjectedCount = 0;

  private hp: number = INITIAL_HP;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private firstAttemptTotal = 0;
  private firstAttemptCorrectNoHint = 0;

  private activeQuestion: Question | null = null;
  private activeAttemptCount = 0;
  private activeHintUsed = false;
  private attemptLockedUntilMs = 0;

  constructor(params: {
    stage: StageConfig;
    itemMap: ReadonlyMap<string, LearningItem>;
    progress: LearningProgress;
    playMode: PlayMode;
    seed: number;
    nowUtcIso: string;
    checkpoint?: SavedCheckpoint;
    /** Look-alike wrong choices per question (1–3, ADR-010); 3 when omitted. */
    closeDistractors?: number;
  }) {
    this.closeDistractors = params.closeDistractors ?? 3;
    this.pendingGhostIds = new Set(params.progress.pendingGhostItemIds);
    const ghostWords = new Map<string, string[]>();
    for (const id of params.progress.pendingGhostItemIds) {
      const key = this.wordKey(id, params.itemMap);
      ghostWords.set(key, [...(ghostWords.get(key) ?? []), id]);
    }
    this.pendingGhostWords = ghostWords;
    this.stage = params.stage;
    this.itemMap = params.itemMap;
    this.playMode = params.checkpoint?.playMode ?? params.playMode;
    this.seed = params.checkpoint?.seed ?? params.seed;

    if (params.checkpoint && params.checkpoint.stageId === params.stage.id) {
      this.encounterItemQueue = [...params.checkpoint.encounterItemQueue];
      for (const id of params.checkpoint.solvedEncounterIds) this.solvedEncounterIds.add(id);
      for (const id of params.checkpoint.collectedIds) this.collectedIds.add(id);
      for (const id of params.checkpoint.practicedItemIds) this.practicedItemIds.add(id);
      this.reviewQueue = [...params.checkpoint.reviewQueue];
      this.ghostsInjectedCount = params.checkpoint.ghostsInjectedCount;
      this.hp = params.checkpoint.hp;
      this.score = params.checkpoint.score;
      this.combo = params.checkpoint.combo;
      this.maxCombo = params.checkpoint.maxCombo;
      this.firstAttemptTotal = params.checkpoint.firstAttemptTotal;
      this.firstAttemptCorrectNoHint = params.checkpoint.firstAttemptCorrectNoHint;
      this.activeQuestion = params.checkpoint.activeQuestion;
      this.activeAttemptCount = params.checkpoint.activeAttemptCount;
      this.activeHintUsed = params.checkpoint.activeHintUsed;
    } else {
      this.encounterItemQueue = buildEncounterItemQueue(
        params.stage,
        params.itemMap,
        params.progress,
        this.seed,
        params.nowUtcIso,
      );
      (params.stage.encounters ?? []).forEach((enc, index) => {
        if (this.encounterItemQueue[index] === DROPPED_SLOT) this.solvedEncounterIds.add(enc.id);
      });
    }
    (params.stage.encounters ?? []).forEach((enc, index) => {
      if (this.encounterItemQueue[index] === DROPPED_SLOT) this.droppedEncounterIds.add(enc.id);
    });
  }

  public takeBossHit(): boolean {
    if (this.playMode === 'practice' || this.hp === 0) return false;
    this.hp -= 1;
    this.combo = 0;
    return true;
  }

  public getHp(): number {
    return this.hp;
  }

  public getScore(): number {
    return this.score;
  }

  public getCombo(): number {
    return this.combo;
  }

  public getMaxCombo(): number {
    return this.maxCombo;
  }

  public getActiveQuestion(): Question | null {
    return this.activeQuestion;
  }

  public isHintUsed(): boolean {
    return this.activeHintUsed;
  }

  public isEncounterSolved(encounterId: string): boolean {
    return this.solvedEncounterIds.has(encounterId);
  }

  public getSolvedCount(): number {
    return [...this.solvedEncounterIds].filter((id) => !this.droppedEncounterIds.has(id)).length;
  }

  public getTotalEncounters(): number {
    return (this.stage.encounters?.length ?? 0) - this.droppedEncounterIds.size;
  }

  public getRemainingMandatoryCount(): number {
    const encounters = this.stage.encounters ?? [];
    return encounters.filter((e) => e.mandatory && !this.solvedEncounterIds.has(e.id)).length;
  }

  public isCollected(collectibleId: string): boolean {
    return this.collectedIds.has(collectibleId);
  }

  public collectItem(collectibleId: string, kind: CollectibleKind = 'coin'): boolean {
    if (this.collectedIds.has(collectibleId)) return false;
    this.collectedIds.add(collectibleId);
    if (kind === 'treasure') {
      this.score += TREASURE_POINTS;
      this.hp = Math.min(INITIAL_HP, this.hp + 1);
      return true;
    }
    this.score += kind === 'scroll' ? SCROLL_POINTS : COLLECTIBLE_POINTS;
    return true;
  }

  public getTotalScrolls(): number {
    return (this.stage.collectibles ?? []).filter((c) => c.kind === 'scroll').length;
  }

  public getScrollsCollected(): number {
    return (this.stage.collectibles ?? []).filter(
      (c) => c.kind === 'scroll' && this.collectedIds.has(c.id),
    ).length;
  }

  private wordKey(itemId: string, itemMap: ReadonlyMap<string, LearningItem> = this.itemMap): string {
    const item = itemMap.get(itemId);
    return item ? `${item.surface}|${item.kana}` : itemId;
  }

  public isPendingGhost(itemId: string): boolean {
    return this.pendingGhostIds.has(itemId) || this.pendingGhostWords.has(this.wordKey(itemId));
  }

  public getEncounterAssignedItemId(encounterIndex: number): string {
    return this.encounterItemQueue[encounterIndex] || this.stage.newItemIds[0] || 'hiragana-a';
  }

  /**
   * Starts an encounter and produces its Question (or returns restored activeQuestion).
   */
  public startEncounter(encounter: EncounterPlacement, encounterIndex: number): Question {
    if (this.activeQuestion && this.activeQuestion.encounterId === encounter.id) {
      return this.activeQuestion;
    }

    // Each word is asked once per stage. A word missed in an earlier stage is already placed in the
    // queue (it has priority there) and is shown as a Memory Ghost; a word missed in this stage is
    // carried over to the next stage instead of being asked again here.
    const itemId = this.getEncounterAssignedItemId(encounterIndex);
    const isGhost = this.isPendingGhost(itemId) && !encounter.bossRound;

    let promptKeyOverride: string | undefined;
    if (encounter.kind === 'gate') {
      promptKeyOverride =
        encounter.gimmickType === 'bridge' ? 'prompt.gate.bridge' : 'prompt.gate.torii';
    }

    const questionSeed = (this.seed + (encounterIndex + 1) * 7919) >>> 0;
    const question = createQuestion({
      encounterId: encounter.id,
      itemId,
      itemMap: this.itemMap,
      seed: questionSeed,
      isGhost,
      closeDistractors: this.closeDistractors,
      ...(promptKeyOverride !== undefined ? { promptKeyOverride } : {}),
    });

    this.activeQuestion = question;
    this.activeAttemptCount = 0;
    this.activeHintUsed = false;
    this.attemptLockedUntilMs = 0;
    return question;
  }

  public activateHint(): boolean {
    if (!this.activeQuestion) return false;
    if (this.activeHintUsed) return false;
    this.activeHintUsed = true;
    return true;
  }

  /**
   * Evaluates a submitted answer or timeout with strict attemptId deduplication & 500ms input lock.
   */
  public evaluateAnswer(params: {
    questionId: string;
    choiceId: string | null;
    attemptId: string;
    nowMs: number;
    nowUtcIso: string;
    timedOut?: boolean;
  }): EvaluationResult {
    const q = this.activeQuestion;
    if (!q || q.questionId !== params.questionId) {
      return {
        duplicate: true,
        locked: false,
        isCorrect: false,
        timedOut: false,
        isFirstAttempt: false,
        hintUsed: false,
        itemId: '',
        surface: '',
        correctRomaji: '',
        pointsAwarded: 0,
        comboBonus: 0,
        hpAfter: this.hp,
        scoreAfter: this.score,
        comboAfter: this.combo,
        shouldRetry: false,
        isGameOver: this.hp <= 0,
        attemptRecord: null,
      };
    }

    if (this.processedAttemptIds.has(params.attemptId)) {
      return {
        duplicate: true,
        locked: false,
        isCorrect: false,
        timedOut: false,
        isFirstAttempt: false,
        hintUsed: this.activeHintUsed,
        itemId: q.itemId,
        surface: q.surface,
        correctRomaji: q.romaji,
        pointsAwarded: 0,
        comboBonus: 0,
        hpAfter: this.hp,
        scoreAfter: this.score,
        comboAfter: this.combo,
        shouldRetry: false,
        isGameOver: this.hp <= 0,
        attemptRecord: null,
      };
    }

    if (params.nowMs < this.attemptLockedUntilMs) {
      return {
        duplicate: false,
        locked: true,
        isCorrect: false,
        timedOut: false,
        isFirstAttempt: false,
        hintUsed: this.activeHintUsed,
        itemId: q.itemId,
        surface: q.surface,
        correctRomaji: q.romaji,
        pointsAwarded: 0,
        comboBonus: 0,
        hpAfter: this.hp,
        scoreAfter: this.score,
        comboAfter: this.combo,
        shouldRetry: false,
        isGameOver: this.hp <= 0,
        attemptRecord: null,
      };
    }

    this.processedAttemptIds.add(params.attemptId);
    this.attemptLockedUntilMs = params.nowMs + INPUT_LOCK_MS;

    const timedOut = params.timedOut === true;
    const chosen = timedOut ? undefined : q.choices.find((c) => c.id === params.choiceId);
    const isCorrect = !timedOut && chosen?.isCorrect === true;
    const isFirstAttempt = this.activeAttemptCount === 0;
    const hintUsed = this.activeHintUsed;

    this.activeAttemptCount += 1;
    this.practicedItemIds.add(q.itemId);

    if (isFirstAttempt) {
      this.firstAttemptTotal += 1;
      if (isCorrect && !hintUsed) {
        this.firstAttemptCorrectNoHint += 1;
      }
      if (!isCorrect || hintUsed || timedOut) {
        const currentIdx = this.stage.encounters?.findIndex((e) => e.id === q.encounterId) ?? 0;
        const alreadyQueued = this.reviewQueue.some((g) => g.itemId === q.itemId);
        if (!alreadyQueued) {
          this.reviewQueue.push({
            itemId: q.itemId,
            earliestSlotIndex: currentIdx + GHOST_MIN_GAP,
          });
        }
      }
    }

    let pointsAwarded = 0;
    let comboBonus = 0;
    let shouldRetry = false;

    if (isCorrect) {
      pointsAwarded = hintUsed ? POINTS_CORRECT_WITH_HINT : POINTS_CORRECT;
      this.combo += 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      if (this.combo % COMBO_STEP === 0) {
        comboBonus = COMBO_BONUS;
      }
      this.score += pointsAwarded + comboBonus;
      this.solvedEncounterIds.add(q.encounterId);
      this.activeQuestion = null;
      this.activeAttemptCount = 0;
      this.activeHintUsed = false;
    } else {
      this.combo = 0;
      if (this.playMode !== 'practice') {
        this.hp = Math.max(0, this.hp - 1);
      }
      shouldRetry = this.hp > 0;
    }

    const attemptRecord: AttemptRecord = {
      attemptId: params.attemptId,
      itemId: q.itemId,
      stageId: this.stage.id,
      isFirstAttempt,
      hintUsed,
      isCorrect,
      timedOut,
      chosenChoiceId: params.choiceId,
      timestampUtc: params.nowUtcIso,
    };

    return {
      duplicate: false,
      locked: false,
      isCorrect,
      timedOut,
      isFirstAttempt,
      hintUsed,
      itemId: q.itemId,
      surface: q.surface,
      correctRomaji: q.romaji,
      pointsAwarded,
      comboBonus,
      hpAfter: this.hp,
      scoreAfter: this.score,
      comboAfter: this.combo,
      shouldRetry,
      isGameOver: this.hp <= 0,
      attemptRecord,
    };
  }

  public getFirstAttemptAccuracyPercent(): number {
    if (this.firstAttemptTotal === 0) return 100;
    return Math.round((this.firstAttemptCorrectNoHint / this.firstAttemptTotal) * 100);
  }

  public canClearStage(): boolean {
    return this.getRemainingMandatoryCount() === 0 && this.hp > 0;
  }

  public buildClearSummary(): StageClearSummary {
    const accuracyPercent = this.getFirstAttemptAccuracyPercent();
    return {
      stageId: this.stage.id,
      score: this.score,
      firstAttemptCorrectNoHint: this.firstAttemptCorrectNoHint,
      firstAttemptTotal: this.firstAttemptTotal,
      accuracyPercent,
      medal: calculateMedal(accuracyPercent),
      maxCombo: this.maxCombo,
      scrollsCollected: this.getScrollsCollected(),
      totalScrolls: this.getTotalScrolls(),
      practicedItemIds: Array.from(this.practicedItemIds),
      carryOverGhostItemIds: this.reviewQueue.map((g) => g.itemId),
      reviewedGhostItemIds: [...this.practicedItemIds]
        .filter((id) => this.isPendingGhost(id) && !this.reviewQueue.some((g) => g.itemId === id))
        .flatMap((id) => this.pendingGhostWords.get(this.wordKey(id)) ?? [id]),
    };
  }

  public createCheckpointSnapshot(params: {
    playerX: number;
    playerY: number;
    checkpointX: number;
    checkpointY: number;
    nowUtcIso: string;
  }): SavedCheckpoint {
    return {
      stageId: this.stage.id,
      playMode: this.playMode,
      seed: this.seed,
      playerX: params.playerX,
      playerY: params.playerY,
      checkpointX: params.checkpointX,
      checkpointY: params.checkpointY,
      hp: this.hp,
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      solvedEncounterIds: Array.from(this.solvedEncounterIds),
      collectedIds: Array.from(this.collectedIds),
      encounterItemQueue: [...this.encounterItemQueue],
      reviewQueue: [...this.reviewQueue],
      ghostsInjectedCount: this.ghostsInjectedCount,
      firstAttemptTotal: this.firstAttemptTotal,
      firstAttemptCorrectNoHint: this.firstAttemptCorrectNoHint,
      practicedItemIds: Array.from(this.practicedItemIds),
      activeQuestion: this.activeQuestion,
      activeAttemptCount: this.activeAttemptCount,
      activeHintUsed: this.activeHintUsed,
      savedAtUtc: params.nowUtcIso,
    };
  }
}
