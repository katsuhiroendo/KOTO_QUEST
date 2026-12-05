import type { ContentPack, LearningItem, StagePack } from './types';

export class ContentValidationError extends Error {
  public readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Content validation failed:\n- ${issues.join('\n- ')}`);
    this.name = 'ContentValidationError';
    this.issues = issues;
  }
}

function normalizeAnswer(value: string): string {
  return value.normalize('NFC').trim().toLowerCase();
}

export function getAcceptedAnswers(item: LearningItem): Set<string> {
  const answers = new Set<string>();
  answers.add(normalizeAnswer(item.romaji));
  for (const alias of item.aliases) {
    if (alias.trim().length > 0) {
      answers.add(normalizeAnswer(alias));
    }
  }
  return answers;
}

export function validateContentPack(pack: ContentPack): Map<string, LearningItem> {
  const issues: string[] = [];
  const itemMap = new Map<string, LearningItem>();

  if (!pack.version || pack.version.trim().length === 0) {
    issues.push('ContentPack.version must be non-empty');
  }
  if (!Array.isArray(pack.items) || pack.items.length === 0) {
    issues.push('ContentPack.items must contain at least one item');
  }

  for (const item of pack.items) {
    if (!item.id || item.id.trim().length === 0) {
      issues.push('LearningItem.id must be non-empty');
      continue;
    }
    if (itemMap.has(item.id)) {
      issues.push(`Duplicate LearningItem.id: ${item.id}`);
      continue;
    }
    if (item.surface.normalize('NFC') !== item.surface) {
      issues.push(`LearningItem.surface is not UTF-8 NFC normalized: ${item.id}`);
    }
    if (!item.surface || !item.romaji) {
      issues.push(`LearningItem missing surface or romaji: ${item.id}`);
    }
    itemMap.set(item.id, item);
  }

  for (const item of pack.items) {
    const accepted = getAcceptedAnswers(item);
    const validDistractorReadings = new Set<string>();

    for (const dId of item.distractorIds) {
      if (dId === item.id) {
        issues.push(`Item ${item.id} lists itself as distractor`);
        continue;
      }
      const distractor = itemMap.get(dId);
      if (!distractor) {
        issues.push(`Item ${item.id} references unknown distractorId: ${dId}`);
        continue;
      }
      const distractorAnswers = getAcceptedAnswers(distractor);
      let collides = false;
      for (const ans of distractorAnswers) {
        if (accepted.has(ans)) {
          collides = true;
          break;
        }
      }
      if (collides) {
        issues.push(`Item ${item.id} distractor ${dId} collides with accepted answers/aliases`);
        continue;
      }
      validDistractorReadings.add(normalizeAnswer(distractor.romaji));
    }

    if (validDistractorReadings.size < 3) {
      issues.push(
        `Item ${item.id} has fewer than 3 distinct non-colliding distractors (${validDistractorReadings.size})`,
      );
    }
  }

  for (const word of pack.words) {
    for (const refId of word.itemIds) {
      if (!itemMap.has(refId)) {
        issues.push(`Word ${word.id} references unknown itemId: ${refId}`);
      }
    }
  }

  if (issues.length > 0) {
    throw new ContentValidationError(issues);
  }

  return itemMap;
}

export function validateStagePack(
  stagePack: StagePack,
  itemMap: ReadonlyMap<string, LearningItem>,
): void {
  const issues: string[] = [];

  if (!stagePack.version) {
    issues.push('StagePack.version must be non-empty');
  }

  const stageIds = new Set<string>();
  for (const world of stagePack.worlds) {
    for (const stage of world.stages) {
      if (stageIds.has(stage.id)) {
        issues.push(`Duplicate stage.id: ${stage.id}`);
      }
      stageIds.add(stage.id);

      if (stage.newItemIds.length > 6) {
        issues.push(`Stage ${stage.id} exceeds max 6 new items (${stage.newItemIds.length})`);
      }

      for (const itemId of stage.newItemIds) {
        if (!itemMap.has(itemId)) {
          issues.push(`Stage ${stage.id} references unknown newItemId: ${itemId}`);
        }
      }

      for (const itemId of stage.questionPoolIds ?? []) {
        const item = itemMap.get(itemId);
        if (!item || item.stage > stage.stageNumber) {
          issues.push(`Stage ${stage.id} has an unavailable review item: ${itemId}`);
        }
      }

      if (stage.playable) {
        if (!stage.spawn || !stage.goal || !stage.encounters || stage.encounters.length === 0) {
          issues.push(`Playable stage ${stage.id} is missing spawn, goal, or encounters`);
        }
        if (!stage.groundSegments || stage.groundSegments.length === 0) {
          issues.push(`Playable stage ${stage.id} must define groundSegments`);
        }
      }
    }
  }

  if (issues.length > 0) {
    throw new ContentValidationError(issues);
  }
}
