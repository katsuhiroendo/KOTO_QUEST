export type ScriptType = 'hiragana' | 'katakana' | 'word' | 'kanji';

export type PlayMode = 'standard' | 'practice' | 'challenge';

export interface LearningItem {
  readonly id: string;
  readonly script: ScriptType;
  readonly surface: string;
  readonly kana: string;
  readonly romaji: string;
  readonly aliases: readonly string[];
  readonly promptKey: string;
  readonly meaningKey: string;
  readonly hintKey: string;
  readonly audio: string | null;
  readonly image: string | null;
  readonly distractorIds: readonly string[];
  readonly tags: readonly string[];
  readonly stage: number;
  readonly readingType: string | null;
  readonly context?: string;
  /** Text the voice reads instead of the kana, so homophones get the right accent (しろ → 白). */
  readonly speech?: string;
}

export interface WordEntry {
  readonly id: string;
  readonly surface: string;
  readonly romaji: string;
  readonly itemIds: readonly string[];
  readonly meaningKey: string;
  /** Text the voice reads when there is no recording (かき → 柿). */
  readonly speech?: string;
}

export interface ContentPack {
  readonly version: string;
  readonly world: string;
  readonly items: readonly LearningItem[];
  readonly words: readonly WordEntry[];
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface CheckpointDef {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface GroundSegment {
  readonly x: number;
  readonly width: number;
  readonly y: number;
}

export interface PlatformDef {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export type EnemySpriteType = 'slime' | 'ink' | 'lantern' | 'sakura';
export type GateGimmickType = 'bridge' | 'torii';

export interface BridgeDef {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export interface EncounterPlacement {
  readonly id: string;
  readonly kind: 'enemy' | 'gate';
  readonly spriteType?: EnemySpriteType;
  readonly gimmickType?: GateGimmickType;
  readonly x: number;
  readonly y: number;
  readonly mandatory: boolean;
  readonly bridge?: BridgeDef;
  readonly bossRound?: number;
}

/** coin: +20. scroll: 言霊の巻物, 3 per stage, +50. treasure: 光る宝玉, 1 per stage in the hardest spot, +300 and +1 HP. */
export type CollectibleKind = 'coin' | 'scroll' | 'treasure';

export interface CollectiblePlacement {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly kind?: CollectibleKind;
}

export interface BouncePadPlacement {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly boostVelocity?: number;
}

export interface StageConfig {
  readonly id: string;
  readonly stageNumber: number;
  readonly nameKey: string;
  readonly charactersPreview: readonly string[];
  readonly newItemIds: readonly string[];
  readonly isBossStage: boolean;
  readonly questionPoolIds?: readonly string[];
  readonly paletteTint?: number;
  readonly boss?: {
    readonly art: string;
    readonly windupMs: number;
    readonly waveSpeed: number;
  };
  readonly playable: boolean;
  readonly mapPos?: Point2D;
  readonly worldWidth?: number;
  readonly worldHeight?: number;
  readonly spawn?: Point2D;
  readonly checkpoints?: readonly CheckpointDef[];
  readonly groundSegments?: readonly GroundSegment[];
  readonly platforms?: readonly PlatformDef[];
  readonly encounters?: readonly EncounterPlacement[];
  readonly collectibles?: readonly CollectiblePlacement[];
  readonly bouncePads?: readonly BouncePadPlacement[];
  readonly goal?: Point2D;
}

export interface WorldConfig {
  readonly id: string;
  readonly nameKey: string;
  readonly subtitleKey: string;
  readonly theme: string;
  readonly tint?: number;
  readonly stages: readonly StageConfig[];
}

export interface StagePack {
  readonly version: string;
  readonly worlds: readonly WorldConfig[];
}
