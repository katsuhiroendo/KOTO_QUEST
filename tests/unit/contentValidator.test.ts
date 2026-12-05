import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildExpansion } from '../../src/content/expansion';
import { romajiFromKana } from '../../src/content/romaji';
import { buildEncounterItemQueue, createQuestion, DROPPED_SLOT } from '../../src/learning/questionFactory';
import { applyAttemptToProgress, createInitialProgress } from '../../src/learning/mastery';
import type { LearningProgress } from '../../src/learning/types';
import { UI_LANGUAGES, type I18nDict } from '../../src/ui/i18n';
import type { ContentPack, StageConfig, StagePack } from '../../src/content/types';
import {
  ContentValidationError,
  validateContentPack,
  validateStagePack,
} from '../../src/content/validator';

function loadPublicJson<T>(relativePath: string): T {
  const fullPath = resolve(process.cwd(), 'public', relativePath);
  return JSON.parse(readFileSync(fullPath, 'utf-8')) as T;
}

describe('Textbook romaji', () => {
  it.each([
    ['けいたい', 'keetai'], ['えいご', 'eego'], ['ぜんてい', 'zentee'], ['ていこう', 'teekoo'], ['せつめい', 'setsumee'],
    ['かんきょう', 'kankyoo'], ['ひょうき', 'hyooki'], ['ひじょう', 'hijoo'], ['こうか', 'kooka'], ['ないよう', 'naiyoo'],
    ['きっぷ', 'kippu'], ['きって', 'kitte'], ['くっし', 'kusshi'], ['カップ', 'kappu'], ['マップ', 'mappu'], ['いっち', 'itchi'],
    ['さむ-い', 'samu-i'], ['を', 'o'], ['ぢ', 'ji'], ['づ', 'zu'], ['しんよう', "shin'yoo"], ['コーヒー', 'koohii'],
  ])('%s → %s', (kana, romaji) => expect(romajiFromKana(kana)).toBe(romaji));

  it('keeps speech in kana while the choices use the textbook spelling', () => {
    const base = loadPublicJson<ContentPack>('content/hiragana-stage1.json').items;
    const items = buildExpansion(base).items;
    const find = (surface: string) => items.find((item) => item.surface === surface);
    expect(find('学校')).toMatchObject({ kana: 'がっこう', romaji: 'gakkoo' });
    expect(find('先生')).toMatchObject({ kana: 'せんせい', romaji: 'sensee' });
    expect(find('大きい')).toMatchObject({ kana: 'おおきい', romaji: 'ooki-i' });
    expect(find('こんにちは')).toMatchObject({ kana: 'こんにちは', romaji: 'konnichiwa' });
    for (const item of base) expect(romajiFromKana(item.kana)).toBe(item.romaji);
  });
});

describe('ContentPack & StagePack Validator', () => {
  it('validates all 46 hiragana and the ten World 1 levels', () => {
    const contentPack = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
    const stagePack = loadPublicJson<StagePack>('content/stages-world1.json');

    const itemMap = validateContentPack(contentPack);
    expect(itemMap.size).toBe(46);
    expect(() => validateStagePack(stagePack, itemMap)).not.toThrow();

    const stage1 = stagePack.worlds[0]?.stages[0];
    expect(stage1?.playable).toBe(true);
    expect(stage1?.encounters?.length).toBe(10); // 8 enemies + 2 gates per spec
    expect(stage1?.newItemIds).toEqual([
      'hiragana-a',
      'hiragana-i',
      'hiragana-u',
      'hiragana-e',
      'hiragana-o',
    ]);
  });

  it('builds a complete teaching queue for every stage and reviews all introduction groups', () => {
    const itemMap = validateContentPack(loadPublicJson<ContentPack>('content/hiragana-stage1.json'));
    const stages = loadPublicJson<StagePack>('content/stages-world1.json').worlds[0]!.stages;
    expect(stages).toHaveLength(10);
    expect(new Set(stages.flatMap((stage) => stage.newItemIds))).toEqual(new Set(itemMap.keys()));

    for (const stage of stages) {
      expect(stage.playable).toBe(true);
      const fullQueue = buildEncounterItemQueue(stage, itemMap, createInitialProgress(), 42, '2026-12-05T00:00:00Z');
      expect(fullQueue).toHaveLength(stage.encounters!.length);
      const queue = fullQueue.filter((id) => id !== DROPPED_SLOT);
      expect(queue).toEqual(expect.arrayContaining([...stage.newItemIds]));
      expect(queue.every((id) => itemMap.get(id)!.stage <= stage.stageNumber)).toBe(true);
      if (stage.isBossStage) {
        const rounds = stage.encounters!.filter((encounter) => encounter.bossRound);
        expect(rounds.map((encounter) => encounter.bossRound)).toEqual([1, 2, 3, 4, 5]);
        expect(rounds.every((encounter) => encounter.mandatory && encounter.x === rounds[0]!.x)).toBe(true);
      }
      if (stage.stageNumber === 10) {
        expect(new Set(queue.map((id) => itemMap.get(id)!.stage))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]));
      }
    }
  });

  it('validates 100 consecutive stages and their playable question pools and bosses', () => {
    const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
    const baseStages = loadPublicJson<StagePack>('content/stages-world1.json');
    const expansion = buildExpansion(baseContent.items);
    const worlds = [...baseStages.worlds, ...expansion.worlds];
    const stages = worlds.flatMap((world) => world.stages);
    const items = validateContentPack({ ...baseContent, items: [...baseContent.items, ...expansion.items] });
    expect(() => validateStagePack({ ...baseStages, worlds }, items)).not.toThrow();
    expect(worlds.map((world) => world.stages.length)).toEqual([10, 10, 15, 15, 20, 20, 10]);
    expect(stages.map((stage) => stage.stageNumber)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    for (const world of worlds) {
      const bossStage = world.stages.at(-1)!;
      expect(bossStage.boss).toBeDefined();
      for (const pose of ['', '-charge', '-strike']) {
        const file = `${bossStage.boss!.art}${pose}.webp`;
        expect(readFileSync(resolve('public/assets/art/bosses', file)).length).toBeGreaterThan(1000);
      }
      const rounds = bossStage.encounters!.filter((encounter) => encounter.bossRound);
      expect(rounds.map((encounter) => encounter.bossRound)).toEqual([1, 2, 3, 4, 5]);
      expect(new Set(rounds.map((encounter) => encounter.x)).size).toBe(1);
    }
    for (const stage of stages) {
      const queue = buildEncounterItemQueue(stage, items, createInitialProgress(), 23, '2026-12-05T00:00:00Z');
      expect(queue).toHaveLength(stage.encounters!.length);
      expect(queue).toEqual(expect.arrayContaining([...stage.newItemIds]));
      for (const [index, itemId] of queue.entries()) {
        if (itemId === DROPPED_SLOT) continue;
        expect(items.get(itemId)!.stage).toBeLessThanOrEqual(stage.stageNumber);
        const question = createQuestion({ encounterId: String(index), itemId, itemMap: items, seed: 4, isGhost: false });
        expect(question.choices).toHaveLength(4);
        expect(question.choices.filter((choice) => choice.isCorrect)).toHaveLength(1);
      }
      if (stage.stageNumber === 100) {
        const bands = [10, 20, 35, 50, 70, 90];
        expect(new Set(queue.slice(0, 6).map((id) => bands.find((end) => items.get(id)!.stage <= end)))).toEqual(new Set(bands));
      }
    }
    const readings = expansion.items.filter((item) => item.stage === 71 && item.surface === '日');
    expect(readings.map((item) => item.kana)).toEqual(['ひ', 'にち']);
    expect(readings.every((item) => item.context?.includes('［日］'))).toBe(true);
  });

  it('ships all seven UI dictionaries with matching interpolation parameters', () => {
    const source = loadPublicJson<I18nDict>('i18n/en.json');
    for (const language of Object.keys(UI_LANGUAGES)) {
      const dictionary = loadPublicJson<I18nDict>(`i18n/${language}.json`);
      expect(Object.keys(dictionary).sort()).toEqual(Object.keys(source).sort());
      for (const [key, text] of Object.entries(source)) {
        const tokens = (value: string) => [...value.matchAll(/\{\w+\}/g)].map((match) => match[0]).sort();
        expect(tokens(dictionary[key]!), `${language}: ${key}`).toEqual(tokens(text));
      }
    }
  });

  it('rejects distractor alias collisions and insufficient distractor counts', () => {
    const brokenPack: ContentPack = {
      version: '1.0.0',
      world: 'world-test',
      items: [
        {
          id: 'item-si',
          script: 'hiragana',
          surface: 'し',
          kana: 'し',
          romaji: 'shi',
          aliases: ['si'],
          promptKey: 'prompt.readHiragana',
          meaningKey: 'm',
          hintKey: 'h',
          audio: null,
          image: null,
          distractorIds: ['item-collide', 'item-a', 'item-i'],
          tags: [],
          stage: 3,
          readingType: null,
        },
        {
          id: 'item-collide',
          script: 'hiragana',
          surface: 'し2',
          kana: 'し2',
          romaji: 'si',
          aliases: [],
          promptKey: 'p',
          meaningKey: 'm',
          hintKey: 'h',
          audio: null,
          image: null,
          distractorIds: ['item-a', 'item-i', 'item-u'],
          tags: [],
          stage: 3,
          readingType: null,
        },
        {
          id: 'item-a',
          script: 'hiragana',
          surface: 'あ',
          kana: 'あ',
          romaji: 'a',
          aliases: [],
          promptKey: 'p',
          meaningKey: 'm',
          hintKey: 'h',
          audio: null,
          image: null,
          distractorIds: ['item-i', 'item-u', 'item-si'],
          tags: [],
          stage: 1,
          readingType: null,
        },
        {
          id: 'item-i',
          script: 'hiragana',
          surface: 'い',
          kana: 'い',
          romaji: 'i',
          aliases: [],
          promptKey: 'p',
          meaningKey: 'm',
          hintKey: 'h',
          audio: null,
          image: null,
          distractorIds: ['item-a', 'item-u', 'item-si'],
          tags: [],
          stage: 1,
          readingType: null,
        },
        {
          id: 'item-u',
          script: 'hiragana',
          surface: 'う',
          kana: 'う',
          romaji: 'u',
          aliases: [],
          promptKey: 'p',
          meaningKey: 'm',
          hintKey: 'h',
          audio: null,
          image: null,
          distractorIds: ['item-a', 'item-i', 'item-si'],
          tags: [],
          stage: 1,
          readingType: null,
        },
      ],
      words: [],
    };

    expect(() => validateContentPack(brokenPack)).toThrow(ContentValidationError);
  });
});

describe('Encounter queue without repeated words', () => {
  it('never puts the same kanji with the same reading twice in a stage that draws from every word', () => {
    const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
    const baseStages = loadPublicJson<StagePack>('content/stages-world1.json');
    const expansion = buildExpansion(baseContent.items);
    const items = validateContentPack({ ...baseContent, items: [...baseContent.items, ...expansion.items] });
    const finale = expansion.worlds.at(-1)!.stages.at(-1)!;
    // Without the rule both 日（にち） items could be drawn into the finale.
    const twins = [...items.values()].filter((item) => item.surface === '日' && item.kana === 'にち');
    expect(twins).toHaveLength(2);
    for (let seed = 1; seed <= 400; seed += 1) {
      const queue = buildEncounterItemQueue(finale, items, createInitialProgress(), seed, '2026-12-05T00:00:00Z');
      const written = queue.map((id) => `${items.get(id)!.surface}|${items.get(id)!.kana}`);
      expect(new Set(written).size, `seed ${seed}`).toBe(written.length);
    }
    expect(baseStages.worlds).toHaveLength(1);
  });

  it('asks a different word in every encounter of every stage', () => {
    const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
    const baseStages = loadPublicJson<StagePack>('content/stages-world1.json');
    const expansion = buildExpansion(baseContent.items);
    const items = validateContentPack({ ...baseContent, items: [...baseContent.items, ...expansion.items] });
    const stages = [...baseStages.worlds, ...expansion.worlds].flatMap((world) => world.stages);
    for (const seed of [1234, 98765]) {
      for (const stage of stages) {
        const queue = buildEncounterItemQueue(stage, items, createInitialProgress(), seed, '2026-12-05T00:00:00Z');
        const asked = queue.filter((id) => id !== DROPPED_SLOT);
        for (const id of stage.newItemIds) expect(asked, stage.id).toContain(id);
        // Same kanji + same reading counts as the same word, even as two items (日・にち in W5 and W6).
        const written = asked.map((id) => `${items.get(id)!.surface}|${items.get(id)!.kana}`);
        expect(new Set(written).size, `${stage.id}: ${written.join(' ')}`).toBe(written.length);
      }
    }
  });
});

describe('Voice text matches the answer romaji', () => {
  // The voice misread kanji (卵 → らん, 雲 → うん, 雨 → あま, 二 → じ) and whole sentences (雨の音),
  // so it is given kana only, and that kana must spell exactly the romaji the player answers.
  const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
  const items = [...baseContent.items, ...buildExpansion(baseContent.items).items];

  it('every item and word reaches the voice as kana that spells its answer romaji', () => {
    const plain = (romaji: string) => romaji.replace(/-/g, '');
    const wrong = [
      ...items.map((item) => ({ name: item.id, voice: item.speech ?? item.kana, romaji: item.romaji })),
      ...baseContent.words.map((word) => ({ name: word.id, voice: word.speech ?? word.surface, romaji: word.romaji })),
    ]
      .filter(({ voice, romaji }) => /[\u4e00-\u9fff]/.test(voice) || plain(romajiFromKana(voice)) !== plain(romaji))
      .map(({ name, voice, romaji }) => `${name}: ${voice} ≠ ${romaji}`);
    expect(wrong).toEqual([]);
    expect(items.find((item) => item.surface === 'こんにちは')?.speech).toBe('こんにちわ');
    expect(items.filter((item) => item.speech).map((item) => item.speech)).toEqual(['こんにちわ']);
  });
});

describe('Weekday kanji readings', () => {
  it('asks 日月火水木金土 with the weekday readings', () => {
    const base = loadPublicJson<ContentPack>('content/hiragana-stage1.json').items;
    const items = buildExpansion(base).items.filter((item) => item.script === 'kanji' && !item.context);
    const reading = (surface: string) => items.find((item) => item.surface === surface);
    expect(['日', '月', '火', '水', '木', '金', '土'].map((s) => `${s}:${reading(s)?.kana}:${reading(s)?.romaji}`)).toEqual([
      '日:にち:nichi', '月:げつ:getsu', '火:か:ka', '水:すい:sui', '木:もく:moku', '金:きん:kin', '土:ど:do',
    ]);
  });
});

describe('Context words with okurigana', () => {
  it('asks 上がる・下がる・大きい・小さい・楽しい as whole words, not the bare kanji readings', () => {
    const base = loadPublicJson<ContentPack>('content/hiragana-stage1.json').items;
    const items = buildExpansion(base).items.filter((item) => item.context);
    expect(items.find((item) => item.surface === '上がる')).toMatchObject({ kana: 'あがる', romaji: 'agaru' });
    expect(items.find((item) => item.surface === '下がる')).toMatchObject({ kana: 'さがる', romaji: 'sagaru' });
    expect(items.find((item) => item.surface === '大きい')).toMatchObject({ kana: 'おおきい', romaji: 'ooki-i' });
    expect(items.find((item) => item.surface === '小さい')).toMatchObject({ kana: 'ちいさい', romaji: 'chiisa-i' });
    expect(items.find((item) => item.surface === '楽しい')).toMatchObject({ kana: 'たのしい', romaji: 'tanoshi-i' });
    // No context item is answered with only the kanji part of a word that has okurigana.
    expect(items.filter((item) => ['あ', 'さ', 'おお', 'ちい', 'たの'].includes(item.kana))).toEqual([]);
  });
});

describe('Review across stages', () => {
  const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
  const baseStages = loadPublicJson<StagePack>('content/stages-world1.json');
  const expansion = buildExpansion(baseContent.items);
  const items = validateContentPack({ ...baseContent, items: [...baseContent.items, ...expansion.items] });
  const stages = [...baseStages.worlds, ...expansion.worlds].flatMap((world) => world.stages);
  const keyOf = (id: string) => `${items.get(id)!.surface}|${items.get(id)!.kana}`;
  const answer = (progress: LearningProgress, stageId: string, id: string, isCorrect: boolean, now: string) =>
    applyAttemptToProgress(progress, {
      attemptId: `${stageId}-${id}-${isCorrect}`, itemId: id, stageId, isFirstAttempt: isCorrect, hintUsed: false,
      isCorrect, timedOut: false, chosenChoiceId: 'c', timestampUtc: now,
    }, now.slice(0, 10));

  it('a stage with new words asks only its new words and the words missed before; unused enemies are dropped', () => {
    let progress = createInitialProgress();
    const askedBefore = new Set<string>();
    stages.forEach((stage, n) => {
      const now = new Date(Date.UTC(2026, 0, 1 + n)).toISOString();
      const missedBefore = new Set(progress.pendingGhostItemIds.map(keyOf));
      const queue = buildEncounterItemQueue(stage, items, progress, 77 + n, now);
      const encounters = stage.encounters ?? [];
      const newWords = new Set(stage.newItemIds.map(keyOf));
      if (stage.newItemIds.length > 0) {
        const enemyWords = queue.filter((id, i) => id !== DROPPED_SLOT && encounters[i]!.kind !== 'gate' && !encounters[i]!.bossRound);
        for (const id of enemyWords) {
          expect(newWords.has(keyOf(id)) || missedBefore.has(keyOf(id)), `${stage.id}: ${items.get(id)!.surface}`).toBe(true);
        }
        // Gates and boss rounds always have a word; enemies only when there is a word for them.
        encounters.forEach((enc, i) => {
          if (enc.kind === 'gate' || enc.bossRound) expect(queue[i], `${stage.id} ${enc.id}`).not.toBe(DROPPED_SLOT);
        });
        // A word answered right earlier comes back only to fill a gate or a boss round.
        const repeats = queue.filter((id) => id !== DROPPED_SLOT && askedBefore.has(keyOf(id)) && !newWords.has(keyOf(id)) && !missedBefore.has(keyOf(id)));
        const requiredSlots = encounters.filter((enc) => enc.kind === 'gate' || enc.bossRound).length;
        const fresh = new Set(queue.filter((id) => id !== DROPPED_SLOT).map(keyOf)).size - repeats.length;
        if (repeats.length > 0) expect(fresh, stage.id).toBeLessThan(requiredSlots);
      }
      // Miss the first word of every third stage once; it must come back as a review.
      queue.filter((id) => id !== DROPPED_SLOT).forEach((id, k) => {
        if (k === 0 && n % 3 === 0) progress = answer(progress, stage.id, id, false, now);
        progress = answer(progress, stage.id, id, true, now);
        askedBefore.add(keyOf(id));
      });
      const missed = n % 3 === 0 ? queue.filter((id) => id !== DROPPED_SLOT).slice(0, 1) : [];
      progress = { ...progress, pendingGhostItemIds: [...progress.pendingGhostItemIds.filter((id) => !queue.includes(id)), ...missed] };
    });
  });

  it('brings back a word missed in the previous stage', () => {
    const stage = stages.find((s) => s.id === 'stage-3-2')!;
    const missed = stages.find((s) => s.id === 'stage-3-1')!.newItemIds[0]!;
    const progress = { ...createInitialProgress(), pendingGhostItemIds: [missed] };
    const queue = buildEncounterItemQueue(stage, items, progress, 5, '2026-12-05T00:00:00Z');
    expect(queue).toContain(missed);
    for (const id of stage.newItemIds) expect(queue).toContain(id);
    expect(queue.filter((id) => id !== DROPPED_SLOT)).toHaveLength(Math.max(stage.newItemIds.length + 1, 2));
  });
});

describe('Scrolls and treasure', () => {
  const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
  const baseStages = loadPublicJson<StagePack>('content/stages-world1.json');
  const expansion = buildExpansion(baseContent.items);
  const items = validateContentPack({ ...baseContent, items: [...baseContent.items, ...expansion.items] });
  const stages = [...baseStages.worlds, ...expansion.worlds].flatMap((world) => world.stages);
  // Measured in the game: a jump lifts the hero 112 px, the hero's centre is 38 px above the feet, ground is y 460,
  // pickup radius 40 px. A platform can be landed on when its top is at least 12 px below the highest feet.
  const RISE = 112;
  const CENTRE = 38;
  const groundApex = 460 - CENTRE - RISE;
  const landable = (p: { y: number }) => p.y >= 460 - RISE + 12;
  // Platforms the hero can stand on: from the ground, from a bounce pad nearby, or from another such platform
  // (up to RISE − 12 px higher and at most 140 px across).
  const standable = (stage: StageConfig) => {
    const all = stage.platforms ?? [];
    const pads = stage.bouncePads ?? [];
    const ok = new Set(all.filter((p) => landable(p) || pads.some((pd) =>
      pd.x > p.x - 200 && pd.x < p.x + p.width + 200 && 460 - RISE * ((pd.boostVelocity ?? -650) / -650) ** 2 <= p.y - 12)));
    for (let changed = true; changed;) {
      changed = false;
      for (const p of all) {
        if (ok.has(p)) continue;
        const gap = (q: typeof p) => Math.max(0, p.x - (q.x + q.width), q.x - (p.x + p.width));
        if ([...ok].some((q) => q.y - p.y <= RISE - 12 && gap(q) <= 140)) { ok.add(p); changed = true; }
      }
    }
    return [...ok];
  };
  const reachableFrom = (stage: StageConfig, c: { x: number; y: number }) => {
    const ground = c.y >= groundApex - 30;
    const pad = (stage.bouncePads ?? []).some((pd) =>
      Math.abs(c.x - pd.x) < 120 && c.y >= 460 - CENTRE - RISE * ((pd.boostVelocity ?? -650) / -650) ** 2 - 30);
    const platform = standable(stage).some((p) =>
      c.x >= p.x - 90 && c.x <= p.x + p.width + 90 && c.y >= p.y - CENTRE - RISE - 30 + 8);
    return { ground, pad, platform };
  };

  it('puts 3 scrolls and 1 treasure in every stage of every world', () => {
    for (const stage of stages) {
      const kinds = (stage.collectibles ?? []).map((c) => c.kind ?? 'coin');
      expect(kinds.filter((k) => k === 'scroll'), stage.id).toHaveLength(3);
      expect(kinds.filter((k) => k === 'treasure'), stage.id).toHaveLength(1);
      expect(new Set((stage.collectibles ?? []).map((c) => c.id)).size, stage.id).toBe(stage.collectibles!.length);
    }
  });

  it('every World 2–7 platform can be landed on from the ground', () => {
    for (const stage of expansion.worlds.flatMap((world) => world.stages)) {
      for (const p of stage.platforms ?? []) expect(landable(p), `${stage.id} platform at y ${p.y}`).toBe(true);
    }
  });

  it('every scroll and treasure can be taken; in Worlds 2–7 only from a platform, not from the ground', () => {
    const expansionIds = new Set(expansion.worlds.flatMap((world) => world.stages).map((stage) => stage.id));
    for (const stage of stages) {
      for (const c of (stage.collectibles ?? []).filter((c) => c.kind !== 'coin')) {
        const way = reachableFrom(stage, c);
        expect(way.ground || way.pad || way.platform, `${stage.id} ${c.id} at (${c.x}, ${c.y}) cannot be reached`).toBe(true);
        if (expansionIds.has(stage.id)) {
          expect(way.ground, `${stage.id} ${c.id} is reachable from the ground`).toBe(false);
          expect(groundApex - c.y, `${stage.id} ${c.id}`).toBeGreaterThan(45);
        }
      }
    }
    expect(items.size).toBeGreaterThan(0);
  });
});

describe('Voice files with the intended accent (KI-011)', () => {
  const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
  const items = [...baseContent.items, ...buildExpansion(baseContent.items).items];
  const report = readFileSync(resolve('docs/content/VOICE_ACCENTS.md'), 'utf8');
  const rowOf = (id: string) => report.split('\n').find((line) => line.startsWith(`| ${id} |`))?.split('|').map((c) => c.trim());

  it('every question has its own voice file on disk and a row in the accent list', () => {
    const missing = items.filter((item) => !item.audio || readFileSync(resolve('public', item.audio)).length < 2000);
    expect(missing.map((item) => item.id)).toEqual([]);
    expect(new Set(items.map((item) => item.audio)).size).toBe(items.length);
    expect(items.filter((item) => !rowOf(item.id)).map((item) => item.id)).toEqual([]);
  });

  it('speaks the reported homophones with the accent of the intended word', () => {
    const accent = (surface: string, script: string) => rowOf(items.find((i) => i.surface === surface && i.script === script)!.id)![4];
    expect(accent('しろ', 'word')).toBe('シ↘ロ'); // 白, not 城
    expect(accent('もも', 'word')).toBe('モ↗モ'); // 桃, not 腿
    expect(accent('あめ', 'word')).toBe('ア↘メ'); // 雨, not 飴
    expect(accent('くも', 'word')).toBe('ク↘モ'); // 雲
    expect(accent('たまご', 'word')).toBe('タ↗マ↘ゴ');
  });
});

describe('Ending video', () => {
  it('lists the init file and every piece, all present and under the 25 MiB Pages limit', async () => {
    const { parseFmp4Playlist, ENDING_PLAYLIST } = await import('../../src/ui/endingPlayer');
    const text = readFileSync(resolve('public', ENDING_PLAYLIST.replace('./', '')), 'utf8');
    const playlist = parseFmp4Playlist(text, ENDING_PLAYLIST);
    expect(playlist.init).toBe('./assets/video/ending/init.mp4');
    expect(playlist.segments.length).toBeGreaterThan(30);
    const total = [playlist.init, ...playlist.segments].reduce((sum, url) => {
      const size = readFileSync(resolve('public', url.replace('./', ''))).length;
      expect(size, url).toBeLessThan(25 * 1024 * 1024);
      return sum + size;
    }, 0);
    expect(total).toBeGreaterThan(60_000_000); // the whole 6 min 26 s video, not re-encoded
    const seconds = [...text.matchAll(/#EXTINF:([\d.]+)/g)].reduce((sum, m) => sum + Number(m[1]), 0);
    expect(Math.round(seconds)).toBe(386);
  });
});
