import type { LearningItem, StageConfig } from '../content/types';
import { getAcceptedAnswers } from '../content/validator';
import { isItemMastered } from './mastery';
import { createRng, shuffleWithRng } from './prng';
import type { Choice, LearningProgress, Question } from './types';

/**
 * Generates an ordered list of itemIds for a stage's encounter slots.
 * Rules (docs/spec/learning-content.md):
 * 1. Every new item appears at least once.
 * 2. Remaining slots prioritize: missed last stage -> fewest times asked -> overdue -> wrongCount desc
 *    -> unmastered -> oldest lastSeenAt.
 * 3. Avoid consecutive identical itemIds whenever pool size > 1.
 *    No item repeats until every pool item has been used (repeats spread evenly).
 * 4. Deterministic via seeded PRNG.
 */
export function buildEncounterItemQueue(
  stage: StageConfig,
  itemMap: ReadonlyMap<string, LearningItem>,
  progress: LearningProgress,
  seed: number,
  nowUtcIso: string,
): string[] {
  const slotCount = stage.encounters?.length ?? 0;
  if (slotCount === 0) return [];

  const rng = createRng(seed);
  const newItems = stage.newItemIds.filter((id) => itemMap.has(id));
  const poolSet = new Set<string>(newItems);

  // Include learned/pending ghost items that belong to <= current stage
  if (stage.questionPoolIds) {
    for (const id of stage.questionPoolIds) poolSet.add(id);
  } else {
    for (const [id, item] of itemMap.entries()) {
      if (item.stage <= stage.stageNumber) poolSet.add(id);
    }
  }
  // Too few items for the slots: top up with items learned in earlier stages,
  // most recent first, so the stage does not keep asking the same few words.
  if (poolSet.size < slotCount) {
    const learned = [...itemMap.values()]
      .filter((item) => item.stage < stage.stageNumber && !poolSet.has(item.id))
      .sort((a, b) => b.stage - a.stage);
    const wordsInPool = new Set([...poolSet].map((id) => `${itemMap.get(id)?.surface}|${itemMap.get(id)?.kana}`));
    for (const item of learned) {
      if (poolSet.size >= slotCount) break;
      const key = `${item.surface}|${item.kana}`;
      if (wordsInPool.has(key)) continue;
      wordsInPool.add(key);
      poolSet.add(item.id);
    }
  }
  // One question per written form + reading: 日（にち） exists in World 5 and World 6, but is asked once.
  // poolSet starts with the stage's new items, so those are the ones kept.
  const seenWord = new Set<string>();
  const candidatePool = Array.from(poolSet).filter((id) => {
    const item = itemMap.get(id);
    const key = item ? `${item.surface}|${item.kana}` : id;
    if (seenWord.has(key)) return false;
    seenWord.add(key);
    return true;
  });
  if (candidatePool.length === 0) {
    return [];
  }

  const nowMs = Date.parse(nowUtcIso);

  // Review order: words missed last time, then the words asked the fewest times so far (each question
  // runs until answered right, so correctCount = times asked), so no word is reviewed a second time
  // while another word in range has not been reviewed yet. Then the spaced-repetition order.
  const scoreItemPriority = (itemId: string): [number, number, number, number, number, number] => {
    const m = progress.masteryByItem[itemId];
    const isPendingGhost = progress.pendingGhostItemIds.includes(itemId) ? 1 : 0;
    const timesAsked = m?.correctCount ?? 0;
    const isOverdue = m && Date.parse(m.dueAtUtc) <= nowMs ? 1 : 0;
    const wrongCount = m?.wrongCount ?? 0;
    const unmasteredRank = isItemMastered(m) ? 0 : 1;
    const lastSeenMs = m ? Date.parse(m.lastSeenAtUtc) : 0;
    return [isPendingGhost, -timesAsked, isOverdue, wrongCount, unmasteredRank, -lastSeenMs];
  };

  // Start with shuffled mandatory new items
  const required = shuffleWithRng(newItems, rng);
  const queue: string[] = [];

  for (const id of required) {
    if (queue.length < slotCount) {
      queue.push(id);
    }
  }

  // Fill remaining slots using priority ordering + seeded tie breaking
  const shuffledPool = shuffleWithRng(candidatePool, rng);
  const prioritizedPool = [...shuffledPool].sort((a, b) => {
    const pa = scoreItemPriority(a);
    const pb = scoreItemPriority(b);
    for (let i = 0; i < pa.length; i += 1) {
      if (pa[i]! !== pb[i]!) {
        return pb[i]! - pa[i]!;
      }
    }
    return 0;
  });

  if (newItems.length > 0) {
    return planNewWordStage(stage, itemMap, progress, newItems, required, prioritizedPool);
  }

  if (stage.stageNumber === 10 && newItems.length === 0) {
    const reviewedStages = new Set<number>();
    for (const id of prioritizedPool) {
      const introductionStage = itemMap.get(id)!.stage;
      if (reviewedStages.has(introductionStage)) continue;
      if (queue.length === slotCount) break;
      queue.push(id);
      reviewedStages.add(introductionStage);
    }
  }

  if (stage.stageNumber === 100) {
    const boundaries = [10, 20, 35, 50, 70, 90];
    let lower = 0;
    for (const upper of boundaries) {
      const review = prioritizedPool.find((id) => {
        const lesson = itemMap.get(id)!.stage;
        return lesson > lower && lesson <= upper;
      });
      if (review) queue.push(review);
      lower = upper;
    }
  }

  // Fill the rest without repeating: an item already in the queue comes back only
  // once every item in the pool has been used as often (spread repeats evenly).
  const useCount = new Map<string, number>();
  for (const id of queue) useCount.set(id, (useCount.get(id) ?? 0) + 1);
  let cursor = 0;
  while (queue.length < slotCount) {
    const last = queue[queue.length - 1];
    const eligible = prioritizedPool.filter((id) => id !== last || prioritizedPool.length === 1);
    const fewestUses = Math.min(...eligible.map((id) => useCount.get(id) ?? 0));
    let picked: string | undefined;
    for (let attempt = 0; attempt < prioritizedPool.length; attempt += 1) {
      const candidate = prioritizedPool[(cursor + attempt) % prioritizedPool.length]!;
      if (eligible.includes(candidate) && (useCount.get(candidate) ?? 0) === fewestUses) {
        picked = candidate;
        cursor = (cursor + attempt + 1) % prioritizedPool.length;
        break;
      }
    }
    const id = picked ?? prioritizedPool[0]!;
    queue.push(id);
    useCount.set(id, (useCount.get(id) ?? 0) + 1);
  }

  // Final pass to guarantee no consecutive duplicates when pool > 1
  for (let i = 1; i < queue.length; i += 1) {
    if (queue[i] === queue[i - 1] && candidatePool.length > 1) {
      const swapIdx = queue.findIndex(
        (val, idx) =>
          idx > i &&
          val !== queue[i - 1] &&
          (idx + 1 >= queue.length || queue[i] !== queue[idx + 1]),
      );
      if (swapIdx !== -1) {
        const tmp = queue[i]!;
        queue[i] = queue[swapIdx]!;
        queue[swapIdx] = tmp;
      } else {
        const alt = candidatePool.find((c) => c !== queue[i - 1] && c !== queue[i + 1]);
        if (alt) {
          queue[i] = alt;
        }
      }
    }
  }

  return queue;
}

/** Queue entry for an enemy slot that is not used in this stage (the enemy is not placed). */
export const DROPPED_SLOT = '';

/**
 * A stage that teaches new words asks only its new words and the words missed earlier
 * (pending Memory Ghosts). Earlier words that were answered right are not asked again.
 * Enemy slots left over are DROPPED_SLOT. Gates and boss rounds always get a word; when the new
 * words and missed words do not cover them, they take the earlier words asked the fewest times.
 */
function planNewWordStage(
  stage: StageConfig,
  itemMap: ReadonlyMap<string, LearningItem>,
  progress: LearningProgress,
  newItems: readonly string[],
  shuffledNewItems: readonly string[],
  prioritizedPool: readonly string[],
): string[] {
  const encounters = stage.encounters ?? [];
  const keyOf = (id: string): string => {
    const item = itemMap.get(id);
    return item ? `${item.surface}|${item.kana}` : id;
  };
  const used = new Set<string>(newItems.map(keyOf));
  const words = [...shuffledNewItems];
  const pending = new Set(progress.pendingGhostItemIds);
  for (const id of prioritizedPool) {
    if (!pending.has(id) || used.has(keyOf(id))) continue;
    used.add(keyOf(id));
    words.push(id);
  }

  const requiredSlots = encounters
    .map((enc, index) => ({ enc, index }))
    .filter(({ enc }) => enc.kind === 'gate' || enc.bossRound)
    .map(({ index }) => index);
  const enemySlots = encounters
    .map((enc, index) => ({ enc, index }))
    .filter(({ enc }) => !(enc.kind === 'gate' || enc.bossRound))
    .map(({ index }) => index);

  // Gates and boss rounds need a word each: fill from the least-asked earlier words.
  if (words.length < requiredSlots.length) {
    const fillers = prioritizedPool.filter((id) => !used.has(keyOf(id)));
    for (const id of fillers) {
      if (words.length >= requiredSlots.length) break;
      used.add(keyOf(id));
      words.push(id);
    }
    // Pool too small even for the gates: reuse words, never twice in a row.
    for (let i = 0; words.length < requiredSlots.length && words.length > 0; i += 1) {
      words.push(words[i % words.length]!);
    }
  }

  const activeEnemyCount = Math.min(enemySlots.length, Math.max(0, words.length - requiredSlots.length));
  // Spread the used enemies evenly over the course.
  const activeEnemies = new Set<number>();
  for (let k = 0; k < activeEnemyCount; k += 1) {
    activeEnemies.add(enemySlots[Math.floor((k * enemySlots.length) / activeEnemyCount)]!);
  }
  const queue: string[] = [];
  let next = 0;
  for (let index = 0; index < encounters.length; index += 1) {
    if (requiredSlots.includes(index) || activeEnemies.has(index)) {
      queue.push(words[next] ?? words[0] ?? DROPPED_SLOT);
      next += 1;
    } else {
      queue.push(DROPPED_SLOT);
    }
  }
  return queue;
}

/**
 * Generates a single 4-choice Question (1 correct + 3 distinct non-colliding distractors).
 */
export function createQuestion(params: {
  encounterId: string;
  itemId: string;
  itemMap: ReadonlyMap<string, LearningItem>;
  seed: number;
  isGhost: boolean;
  promptKeyOverride?: string;
  /** How many wrong choices are look-alikes (1–3); 3, the default, uses the three closest. */
  closeDistractors?: number;
}): Question {
  const { encounterId, itemId, itemMap, seed, isGhost, promptKeyOverride } = params;
  const item = itemMap.get(itemId);
  if (!item) {
    throw new Error(`Unknown learning itemId: ${itemId}`);
  }

  const rng = createRng(seed);
  const accepted = getAcceptedAnswers(item);
  const usedLabels = new Set<string>([item.romaji.normalize('NFC').trim().toLowerCase()]);
  // Valid wrong answers, in the item's own order: most confusable first (docs/spec/game-design.md).
  const valid: LearningItem[] = [];
  for (const dId of item.distractorIds) {
    const distractor = itemMap.get(dId);
    if (!distractor) continue;

    const dAnswers = getAcceptedAnswers(distractor);
    let collides = false;
    for (const ans of dAnswers) {
      if (accepted.has(ans)) {
        collides = true;
        break;
      }
    }
    const labelNorm = distractor.romaji.normalize('NFC').trim().toLowerCase();
    if (collides || usedLabels.has(labelNorm)) continue;

    usedLabels.add(labelNorm);
    valid.push(distractor);
  }

  // The closest `closeDistractors` come first in the list; the rest are drawn from its far half.
  const close = Math.min(3, Math.max(0, params.closeDistractors ?? 3));
  const picked = valid.slice(0, close);
  // Only draw from the random generator when needed, so the default keeps earlier questions unchanged.
  const farHalf = close < 3 ? shuffleWithRng(valid.slice(Math.max(close, Math.ceil(valid.length / 2))), rng) : [];
  for (const distractor of [...farHalf, ...valid.slice(close)]) {
    if (picked.length >= 3) break;
    if (!picked.includes(distractor)) picked.push(distractor);
  }
  const distractorChoices: Choice[] = picked.map((distractor) => ({
    id: `choice-${encounterId}-${distractor.id}`,
    label: distractor.romaji,
    itemId: distractor.id,
    isCorrect: false,
  }));

  if (distractorChoices.length < 3) {
    throw new Error(`Insufficient valid distractors for item ${item.id}`);
  }

  const correctChoice: Choice = {
    id: `choice-${encounterId}-${item.id}`,
    label: item.romaji,
    itemId: item.id,
    isCorrect: true,
  };

  const choices = shuffleWithRng([correctChoice, ...distractorChoices], rng);

  return {
    questionId: `q-${encounterId}-${item.id}-${seed}`,
    encounterId,
    itemId: item.id,
    surface: item.surface,
    ...(item.context ? { context: item.context } : {}),
    romaji: item.romaji,
    promptKey: promptKeyOverride ?? (isGhost ? 'prompt.ghost' : item.promptKey),
    meaningKey: item.meaningKey,
    hintKey: item.hintKey,
    audio: item.audio,
    isGhost,
    choices,
  };
}
