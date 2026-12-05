import { isUiLanguage } from '../ui/i18n';
import { createInitialProgress } from '../learning/mastery';
import type {
  AttemptRecord,
  LearningProgress,
  MasteryRecord,
  SavedCheckpoint,
  StageRecord,
  UserSettings,
} from '../learning/types';

export const DB_NAME = 'koto-quest-db';
export const DB_VERSION = 1;

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'ja',
  bgmVolume: 0.45,
  sfxVolume: 0.75,
  voiceVolume: 0.95,
  reducedMotion: false,
  playMode: 'standard',
};

interface MetaRecord {
  readonly key: string;
  readonly value: unknown;
}

export interface PersistedAppState {
  readonly progress: LearningProgress;
  readonly checkpoint: SavedCheckpoint | null;
  readonly settings: UserSettings;
}

interface ReadableIdbRequest extends EventTarget {
  readonly result: unknown;
  readonly error: DOMException | null;
}

function requestToPromise<T>(request: ReadableIdbRequest): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result as T), { once: true });
    request.addEventListener(
      'error',
      () => reject(request.error ?? new Error('IndexedDB request failed')),
      { once: true },
    );
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export class KotoStorage {
  private db: IDBDatabase | null = null;
  private writeChain: Promise<void> = Promise.resolve();
  readonly dbName: string;
  /** Another tab plays this save: nothing is written (docs/spec/data-design.md「複数タブ」). */
  private readOnly = false;

  public setReadOnly(): void {
    this.readOnly = true;
  }

  constructor(dbName: string = DB_NAME) {
    this.dbName = dbName;
  }

  private async open(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (typeof indexedDB === 'undefined') {
      throw new Error('IndexedDB is unavailable in this environment');
    }

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(this.dbName, DB_VERSION);

      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains('attempts')) {
          database.createObjectStore('attempts', { keyPath: 'attemptId' });
        }
        if (!database.objectStoreNames.contains('mastery')) {
          database.createObjectStore('mastery', { keyPath: 'itemId' });
        }
        if (!database.objectStoreNames.contains('checkpoint')) {
          database.createObjectStore('checkpoint', { keyPath: 'key' });
        }
        if (!database.objectStoreNames.contains('settings')) {
          database.createObjectStore('settings', { keyPath: 'key' });
        }
        if (!database.objectStoreNames.contains('stageRecords')) {
          database.createObjectStore('stageRecords', { keyPath: 'stageId' });
        }
        if (!database.objectStoreNames.contains('meta')) {
          database.createObjectStore('meta', { keyPath: 'key' });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });

    this.db = db;
    return db;
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.writeChain.then(fn, fn);
    this.writeChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  public async loadState(): Promise<PersistedAppState> {
    const db = await this.open();
    const tx = db.transaction(
      ['mastery', 'stageRecords', 'checkpoint', 'settings', 'meta'],
      'readonly',
    );

    const [masteryList, stageList, cpEntry, settingsEntry, ghostEntry, playSecEntry] =
      await Promise.all([
        requestToPromise<MasteryRecord[]>(tx.objectStore('mastery').getAll()),
        requestToPromise<StageRecord[]>(tx.objectStore('stageRecords').getAll()),
        requestToPromise<MetaRecord | undefined>(tx.objectStore('checkpoint').get('active')),
        requestToPromise<MetaRecord | undefined>(tx.objectStore('settings').get('user')),
        requestToPromise<MetaRecord | undefined>(tx.objectStore('meta').get('pendingGhosts')),
        requestToPromise<MetaRecord | undefined>(tx.objectStore('meta').get('totalPlaySeconds')),
      ]);

    await txDone(tx);

    const masteryByItem: Record<string, MasteryRecord> = {};
    for (const m of masteryList) {
      masteryByItem[m.itemId] = m;
    }

    const stageRecords: Record<string, StageRecord> = {};
    for (const s of stageList) {
      stageRecords[s.stageId] = s;
    }

    const initial = createInitialProgress();
    const progress: LearningProgress = {
      masteryByItem,
      stageRecords,
      pendingGhostItemIds: Array.isArray(ghostEntry?.value)
        ? (ghostEntry.value as string[])
        : initial.pendingGhostItemIds,
      totalPlaySeconds:
        typeof playSecEntry?.value === 'number' ? playSecEntry.value : initial.totalPlaySeconds,
    };

    const checkpoint = (cpEntry?.value as SavedCheckpoint | undefined) ?? null;
    const savedSettings = (settingsEntry?.value as Partial<UserSettings> | undefined) ?? {};
    const settings: UserSettings = {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      language: isUiLanguage(savedSettings.language) ? savedSettings.language : DEFAULT_SETTINGS.language,
    };

    return { progress, checkpoint, settings };
  }

  /**
   * Atomically commits attempt + mastery + checkpoint in one transaction (deduplicating attemptId).
   */
  public commitAnswer(params: {
    attempt: AttemptRecord;
    mastery: MasteryRecord;
    checkpoint: SavedCheckpoint | null;
  }): Promise<void> {
    if (this.readOnly) return Promise.resolve();
    return this.enqueue(async () => {
      const db = await this.open();
      const tx = db.transaction(['attempts', 'mastery', 'checkpoint'], 'readwrite');
      const attemptsStore = tx.objectStore('attempts');
      const existing = await requestToPromise<AttemptRecord | undefined>(
        attemptsStore.get(params.attempt.attemptId),
      );
      if (!existing) {
        attemptsStore.put(params.attempt);
      }
      tx.objectStore('mastery').put(params.mastery);
      if (params.checkpoint) {
        tx.objectStore('checkpoint').put({ key: 'active', value: params.checkpoint });
      } else {
        tx.objectStore('checkpoint').delete('active');
      }
      await txDone(tx);
    });
  }

  public saveCheckpoint(checkpoint: SavedCheckpoint | null): Promise<void> {
    if (this.readOnly) return Promise.resolve();
    return this.enqueue(async () => {
      const db = await this.open();
      const tx = db.transaction(['checkpoint'], 'readwrite');
      if (checkpoint) {
        tx.objectStore('checkpoint').put({ key: 'active', value: checkpoint });
      } else {
        tx.objectStore('checkpoint').delete('active');
      }
      await txDone(tx);
    });
  }

  public commitStageClear(params: {
    stageRecord: StageRecord;
    pendingGhostItemIds: readonly string[];
  }): Promise<void> {
    if (this.readOnly) return Promise.resolve();
    return this.enqueue(async () => {
      const db = await this.open();
      const tx = db.transaction(['stageRecords', 'meta', 'checkpoint'], 'readwrite');
      tx.objectStore('stageRecords').put(params.stageRecord);
      tx.objectStore('meta').put({ key: 'pendingGhosts', value: [...params.pendingGhostItemIds] });
      tx.objectStore('checkpoint').delete('active');
      await txDone(tx);
    });
  }

  public saveSettings(settings: UserSettings): Promise<void> {
    if (this.readOnly) return Promise.resolve();
    return this.enqueue(async () => {
      const db = await this.open();
      const tx = db.transaction(['settings'], 'readwrite');
      tx.objectStore('settings').put({ key: 'user', value: settings });
      await txDone(tx);
    });
  }

  public async getAttemptCount(): Promise<number> {
    const db = await this.open();
    const tx = db.transaction(['attempts'], 'readonly');
    const count = await requestToPromise<number>(tx.objectStore('attempts').count());
    await txDone(tx);
    return count;
  }

  public close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}
