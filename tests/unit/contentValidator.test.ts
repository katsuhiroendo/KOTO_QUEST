import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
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

describe('ContentPack & StagePack Validator', () => {
  it('validates Stage 1 hiragana content and world 1 stage definitions cleanly', () => {
    const contentPack = loadPublicJson<ContentPack>('content/hiragana-stage1.json');
    const stagePack = loadPublicJson<StagePack>('content/stages-world1.json');

    const itemMap = validateContentPack(contentPack);
    expect(itemMap.size).toBe(5);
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
