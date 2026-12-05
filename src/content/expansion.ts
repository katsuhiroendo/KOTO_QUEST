import { romajiFromKana } from './romaji';
import { EXPANSION_CURRICULUM } from './expansionCurriculum';
import type { EncounterPlacement, LearningItem, ScriptType, StageConfig, WorldConfig } from './types';

const WORLD_SPECS: ReadonlyArray<{
  start: number;
  boss: string;
  tint: number;
  script: ScriptType;
  windupMs: number;
  waveSpeed: number;
}> = [
  { start: 11, boss: 'thunder-tanuki', tint: 0x97e9c5, script: 'hiragana', windupMs: 1250, waveSpeed: 390 },
  { start: 21, boss: 'paper-raven', tint: 0xaabef7, script: 'katakana', windupMs: 1150, waveSpeed: 425 },
  { start: 36, boss: 'harvest-fox', tint: 0xffcc90, script: 'word', windupMs: 1080, waveSpeed: 460 },
  { start: 51, boss: 'stone-lion', tint: 0xf9a386, script: 'kanji', windupMs: 1020, waveSpeed: 500 },
  { start: 71, boss: 'scroll-serpent', tint: 0xafedfa, script: 'kanji', windupMs: 960, waveSpeed: 540 },
  { start: 91, boss: 'star-dragon', tint: 0xcbadf9, script: 'kanji', windupMs: 900, waveSpeed: 585 },
];

const ENEMIES = ['slime', 'ink', 'lantern', 'sakura'] as const;

function makeStage(
  world: number, index: number, count: number, stageNumber: number,
  newItems: readonly LearningItem[], pool: readonly LearningItem[],
): StageConfig {
  const spec = WORLD_SPECS[world - 2]!;
  const finalStage = index === count - 1;
  const row = Math.floor(index / 5);
  const column = index % 5;
  const length = finalStage ? 6 : 8;
  const interval = 235 + ((index + world) % 4) * 19;
  const gapWidth = 160 + (index % 4) * 12;
  const positions = Array.from({ length }, (_, i) => {
    const bridgeOffset = !finalStage && i >= 3 ? gapWidth : 0;
    return 345 + i * interval + (i % 3) * ((index % 4) * 9) + bridgeOffset;
  });
  const arena = positions[length - 1]! + 370;
  const finish = finalStage ? arena + 300 : positions[length - 1]! + 430;
  const width = finish + 145;
  const gapStart = positions[2]! + 100;
  const encounters: EncounterPlacement[] = positions.map((x, i) => ({
    id: `enc-${i + 1}`, kind: 'enemy', spriteType: ENEMIES[(i + index + world) % ENEMIES.length]!,
    x, y: 420, mandatory: true,
  }));
  if (finalStage) {
    for (let round = 1; round <= 5; round += 1) {
      encounters.push({
        id: `boss-${round}`, kind: 'enemy', x: arena, y: 420, mandatory: true, bossRound: round,
      });
    }
  } else {
    encounters.splice(3, 0, {
      id: 'bridge', kind: 'gate', gimmickType: 'bridge', x: gapStart - 32, y: 420,
      mandatory: true, bridge: { x: gapStart, y: 460, width: gapWidth },
    });
    const gateX = positions[length - 1]! + 220;
    encounters.push({ id: 'gate', kind: 'gate', gimmickType: 'torii', x: gateX, y: 420, mandatory: true });
  }
  return {
    id: `stage-${world}-${index + 1}`,
    stageNumber,
    nameKey: 'stage.numbered',
    charactersPreview: (newItems.length ? newItems : pool).slice(0, 6).map((item) => item.surface),
    newItemIds: newItems.map((item) => item.id),
    questionPoolIds: pool.map((item) => item.id),
    paletteTint: spec.tint,
    ...(finalStage ? { boss: { art: spec.boss, windupMs: spec.windupMs, waveSpeed: spec.waveSpeed } } : {}),
    isBossStage: finalStage,
    playable: true,
    mapPos: { x: 12 + (row % 2 ? 4 - column : column) * 19, y: 80 - row * 19 },
    worldWidth: width,
    worldHeight: 540,
    spawn: { x: 96, y: 380 },
    checkpoints: [{ id: 'cp-start', x: 96, y: 380 }, {
      id: 'cp-mid', x: finalStage ? positions[3]! - 45 : gapStart + gapWidth + 55, y: 380,
    }],
    groundSegments: finalStage ? [{ x: 0, y: 460, width }] : [
      { x: 0, y: 460, width: gapStart },
      { x: gapStart + gapWidth, y: 460, width: width - gapStart - gapWidth },
    ],
    platforms: [positions[1]!, positions[4]!, positions[5]!].map((x, i) => ({
      x: x - 35, y: 365 - ((world + index + i) % 3) * 16, width: 124 + (i % 2) * 20,
    })),
    collectibles: positions.map((x, i) => ({ id: `coin-${i}`, x: x - 65, y: 414, kind: 'coin' })),
    encounters,
    goal: { x: finish, y: 460 },
  };
}

export function buildExpansion(baseItems: readonly LearningItem[]): {
  items: readonly LearningItem[];
  worlds: readonly WorldConfig[];
} {
  const lessonRows = EXPANSION_CURRICULUM.map((world, worldIndex) =>
    world.map((lesson, stageIndex) => lesson.split('|').map((entry, index): LearningItem => {
      const [entryText, speechMark] = entry.split('@');
      const [written, context] = entryText!.split('~');
      const [surface, reading = surface!] = written!.split(' ');
      // Voice text: `@表記`, `@` = the surface itself. Context items are voiced from kana only:
      // a whole sentence lets the voice misread its kanji (雨の音 → あまのおと).
      const speech = context || speechMark === undefined ? undefined : speechMark || surface!;
      const spec = WORLD_SPECS[worldIndex]!;
      return {
        id: `lesson-${spec.start + stageIndex}-${index + 1}`,
        script: spec.script,
        surface: surface!,
        kana: spec.script === 'kanji' ? reading.replace('-', '') : surface!,
        romaji: romajiFromKana(reading),
        aliases: [],
        promptKey: context ? 'prompt.readContext' : 'prompt.readTarget',
        meaningKey: 'pronunciation.kana',
        hintKey: 'hint.kana',
        audio: null,
        image: null,
        distractorIds: [],
        tags: [],
        stage: spec.start + stageIndex,
        readingType: null,
        ...(context ? { context } : {}),
        ...(speech ? { speech } : {}),
      };
    })),
  );
  const expandedItems = lessonRows.flat(2);
  const allItems = [...baseItems, ...expandedItems];
  const items = expandedItems.map((item) => {
    const candidates = allItems.filter((other) => other.romaji !== item.romaji &&
      !other.aliases.includes(item.romaji));
    candidates.sort((a, b) =>
      Number(b.surface === item.surface) - Number(a.surface === item.surface) ||
      Number(b.script === item.script) - Number(a.script === item.script) ||
      Math.abs(a.stage - item.stage) - Math.abs(b.stage - item.stage),
    );
    const byReading = new Map<string, string>();
    for (const candidate of candidates) {
      if (!byReading.has(candidate.romaji)) byReading.set(candidate.romaji, candidate.id);
      if (byReading.size === 5) break;
    }
    return { ...item, distractorIds: [...byReading.values()] };
  });
  const worlds = WORLD_SPECS.map((spec, worldIndex): WorldConfig => {
    const world = worldIndex + 2;
    const rows = lessonRows[worldIndex];
    const count = rows?.length ?? 10;
    return {
      id: `world-${world}`,
      nameKey: `world.${world}.name`,
      subtitleKey: `world.${world}.subtitle`,
      theme: spec.boss,
      tint: spec.tint,
      stages: Array.from({ length: count }, (_, index) => {
        const stageNumber = spec.start + index;
        const pool = rows
          ? rows.slice(0, index + 1).flat()
          : allItems.filter((item) => index === count - 1 || Math.floor((item.stage - 1) / 10) === index);
        return makeStage(world, index, count, stageNumber, rows?.[index] ?? [], pool);
      }),
    };
  });
  return { items, worlds };
}
