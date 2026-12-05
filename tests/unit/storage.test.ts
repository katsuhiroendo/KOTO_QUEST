import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, KotoStorage } from '../../src/storage/storage';
import type { AttemptRecord, MasteryRecord, SavedCheckpoint } from '../../src/learning/types';

describe('KotoStorage IndexedDB persistence (T08 foundation)', () => {
  it('atomically commits attempt, mastery, and checkpoint while deduplicating attemptId', async () => {
    const dbName = `koto-test-db-${Date.now()}`;
    const storage = new KotoStorage(dbName);

    const attempt: AttemptRecord = {
      attemptId: 'att-unique-1',
      itemId: 'hiragana-a',
      stageId: 'stage-1-1',
      isFirstAttempt: true,
      hintUsed: false,
      isCorrect: true,
      timedOut: false,
      chosenChoiceId: 'choice-enc-1-hiragana-a',
      timestampUtc: '2026-12-04T08:00:00.000Z',
    };
    const mastery: MasteryRecord = {
      itemId: 'hiragana-a',
      box: 1,
      dueAtUtc: '2026-12-05T08:00:00.000Z',
      lastSeenAtUtc: '2026-12-04T08:00:00.000Z',
      correctDates: ['2026-12-04'],
      correctCount: 1,
      wrongCount: 0,
    };
    const checkpoint: SavedCheckpoint = {
      stageId: 'stage-1-1',
      playMode: 'standard',
      seed: 1234,
      playerX: 400,
      playerY: 380,
      checkpointX: 96,
      checkpointY: 380,
      hp: 5,
      score: 100,
      combo: 1,
      maxCombo: 1,
      solvedEncounterIds: ['enc-1'],
      collectedIds: [],
      encounterItemQueue: ['hiragana-a', 'hiragana-i'],
      reviewQueue: [],
      ghostsInjectedCount: 0,
      firstAttemptTotal: 1,
      firstAttemptCorrectNoHint: 1,
      practicedItemIds: ['hiragana-a'],
      activeQuestion: null,
      activeAttemptCount: 0,
      activeHintUsed: false,
      savedAtUtc: '2026-12-04T08:00:00.000Z',
    };

    await storage.commitAnswer({ attempt, mastery, checkpoint });
    // Commit exact same attemptId again -> should be deduplicated
    await storage.commitAnswer({ attempt, mastery, checkpoint });

    expect(await storage.getAttemptCount()).toBe(1);

    await storage.saveSettings({ ...DEFAULT_SETTINGS, language: 'en', bgmVolume: 0.2 });

    const loaded = await storage.loadState();
    expect(loaded.progress.masteryByItem['hiragana-a']?.box).toBe(1);
    expect(loaded.checkpoint?.playerX).toBe(400);
    expect(loaded.checkpoint?.solvedEncounterIds).toEqual(['enc-1']);
    expect(loaded.settings.language).toBe('en');
    expect(loaded.settings.bgmVolume).toBe(0.2);

    storage.close();
  });

  it('writes nothing once another tab has taken over (read-only)', async () => {
    const dbName = `koto-readonly-${Math.random()}`;
    const playing = new KotoStorage(dbName);
    await playing.saveSettings({ ...DEFAULT_SETTINGS, bgmVolume: 0.2 });
    const other = new KotoStorage(dbName);
    other.setReadOnly();
    await other.saveSettings({ ...DEFAULT_SETTINGS, bgmVolume: 0.9 });
    await other.commitStageClear({
      stageRecord: { stageId: 'stage-1-1', cleared: true, bestScore: 1, bestAccuracy: 1, bestMedal: null, clearCount: 1, updatedAtUtc: '2026-12-05T00:00:00Z' },
      pendingGhostItemIds: [],
    });
    const state = await new KotoStorage(dbName).loadState();
    expect(state.settings.bgmVolume).toBe(0.2);
    expect(state.progress.stageRecords['stage-1-1']).toBeUndefined();
  });
});
