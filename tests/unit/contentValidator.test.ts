import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildExpansion } from '../../src/content/expansion';
import { romajiFromKana } from '../../src/content/romaji';
import { buildEncounterItemQueue, createQuestion } from '../../src/learning/questionFactory';
import { createInitialProgress } from '../../src/learning/mastery';
import { UI_LANGUAGES, type I18nDict } from '../../src/ui/i18n';
import type { ContentPack, StagePack } from '../../src/content/types';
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
      const queue = buildEncounterItemQueue(stage, itemMap, createInitialProgress(), 42, '2026-12-05T00:00:00Z');
      expect(queue).toHaveLength(stage.encounters!.length);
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
  it('asks a different word in every encounter of every stage except the very first', () => {
    const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
    const baseStages = loadPublicJson<StagePack>('content/stages-world1.json');
    const expansion = buildExpansion(baseContent.items);
    const items = validateContentPack({ ...baseContent, items: [...baseContent.items, ...expansion.items] });
    const stages = [...baseStages.worlds, ...expansion.worlds].flatMap((world) => world.stages);
    for (const seed of [1234, 98765]) {
      for (const stage of stages) {
        const queue = buildEncounterItemQueue(stage, items, createInitialProgress(), seed, '2026-12-05T00:00:00Z');
        const words = queue.slice(0, (stage.encounters ?? []).filter((e) => !e.bossRound).length);
        for (const id of stage.newItemIds) expect(words, stage.id).toContain(id);
        if (stage.id === 'stage-1-1') {
          // Only 5 kana exist yet: each is asked exactly twice, never twice in a row.
          expect(new Set(words).size).toBe(5);
          for (let i = 1; i < words.length; i += 1) expect(words[i]).not.toBe(words[i - 1]);
        } else {
          expect(new Set(words).size, `${stage.id}: ${words.join(' ')}`).toBe(words.length);
        }
      }
    }
  });
});

describe('Voice text for homophones', () => {
  // Kana with common homophones whose accent differs (しろ 白/城, あめ 雨/飴, はな 花/鼻 …).
  // A word or kanji read with one of these must give the voice a spelling that fixes the accent.
  const HOMOPHONES = [
    'しろ', 'あめ', 'はし', 'かき', 'もも', 'あか', 'くろ', 'いま', 'あさ', 'ひる', 'よる', 'はち', 'きゅう',
    'じゅう', 'いち', 'に', 'ご', 'ぶどう', 'ほし', 'いえ', 'うえ', 'した', 'はな', 'め', 'くも', 'かわ',
    'ゆき', 'もり', 'えき', 'きく', 'とり', 'さけ', 'かみ', 'あい', 'はれ',
    'つき', 'ちち', 'はは', 'みみ', 'くち', 'て', 'あし', 'そと', 'にし', 'きた', 'まえ', 'いし', 'くさ',
    'ひ', 'き', 'こ', 'た', 'かね', 'とし', 'つち', 'なか', 'あと',
  ];
  // Single kanji that a voice reads on'yomi when shown alone (日 → にち, 金 → きん), so they stay kana.
  // Their accent is NOT fixed yet: a teacher must listen to them (docs/spec/learning-content.md).
  const KANA_ONLY = ['日', '火', '木', '子', '田', '金', '年', '土', '中', '後'];
  const baseContent = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
  const expansionItems = buildExpansion(baseContent.items).items;

  it('every word or kanji read as a homophone has voice text', () => {
    const missing = expansionItems
      .filter((item) => item.script === 'word' || item.script === 'kanji')
      .filter((item) => !item.context && HOMOPHONES.includes(item.kana) && !item.speech)
      .filter((item) => !KANA_ONLY.includes(item.surface))
      .map((item) => `${item.surface} (${item.kana})`);
    // Words with a recorded voice (public/assets/audio/voice/<id>.mp3) never reach the synthesizer.
    const recorded = (id: string): boolean => existsSync(resolve('public/assets/audio/voice', `${id}.mp3`));
    const missingWords = baseContent.words
      .filter((word) => HOMOPHONES.includes(word.surface) && !word.speech && !recorded(word.id))
      .map((word) => word.surface);
    expect([...missing, ...missingWords]).toEqual([]);
  });

  it('gives voice text only to homophones: a kanji alone can be misread (卵 → らん)', () => {
    const extra = [
      ...expansionItems.filter((item) => item.speech && !item.context && !HOMOPHONES.includes(item.kana)),
      ...baseContent.words.filter((word) => word.speech && !HOMOPHONES.includes(word.surface)),
    ].map((entry) => `${entry.surface} → ${entry.speech}`);
    expect(extra).toEqual([]);
    expect(expansionItems.find((item) => item.surface === 'たまご')?.speech).toBeUndefined();
  });

  it('reads しろ as 白, keeps the screen text, and reads context items as the whole sentence', () => {
    const shiro = expansionItems.find((item) => item.surface === 'しろ')!;
    expect(shiro).toMatchObject({ kana: 'しろ', speech: '白' });
    expect(expansionItems.find((item) => item.surface === '花')).toMatchObject({ kana: 'はな', speech: '花' });
    const sun = expansionItems.find((item) => item.context === '［日］に当たると暖かい。')!;
    expect(sun.speech).toBe('日に当たると暖かい。');
    for (const item of expansionItems) {
      if (item.speech) expect(item.speech, item.id).not.toMatch(/[［］@~]/);
    }
    expect(baseContent.words.find((word) => word.surface === 'かき')?.speech).toBe('柿');
  });
});
