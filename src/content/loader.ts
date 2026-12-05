import { buildExpansion } from './expansion';
import type { ContentPack, LearningItem, StagePack } from './types';
import { validateContentPack, validateStagePack } from './validator';

export interface LoadedGameContent {
  readonly contentPack: ContentPack;
  readonly stagePack: StagePack;
  readonly itemMap: ReadonlyMap<string, LearningItem>;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function loadGameContent(): Promise<LoadedGameContent> {
  const [baseContent, baseStages] = await Promise.all([
    fetchJson<ContentPack>('./content/hiragana-stage1.json'),
    fetchJson<StagePack>('./content/stages-world1.json'),
  ]);

  const expansion = buildExpansion(baseContent.items);
  const contentPack = { ...baseContent, items: [...baseContent.items, ...expansion.items] };
  const stagePack = { ...baseStages, worlds: [...baseStages.worlds, ...expansion.worlds] };
  const itemMap = validateContentPack(contentPack);
  validateStagePack(stagePack, itemMap);

  return { contentPack, stagePack, itemMap };
}
