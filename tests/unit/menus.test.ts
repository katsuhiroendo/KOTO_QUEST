import { describe, expect, it } from 'vitest';
import { getTotalScore } from '../../src/app/ranking';
import { createInitialProgress, applyStageClearToProgress } from '../../src/learning/mastery';
import { nextFocusIndex } from '../../src/ui/dialogKeys';

describe('ranking total', () => {
  it('adds the best score of each cleared stage; replaying a stage does not add up', () => {
    let progress = createInitialProgress();
    expect(getTotalScore(progress)).toEqual({ stages: 0, score: 0 });
    for (const [stage, score] of [['stage-1-1', 1300], ['stage-1-1', 900], ['stage-1-2', 1000]] as const) {
      progress = applyStageClearToProgress(progress, stage, score, 90, 'gold', [], '2026-12-05T00:00:00.000Z');
    }
    expect(getTotalScore(progress)).toEqual({ stages: 2, score: 2300 });
  });
});

describe('dialog cursor keys', () => {
  // next | retry | stages
  // home | settings
  const box = (left: number, top: number) => ({ left, top, width: 100, height: 40 });
  const boxes = [box(0, 0), box(110, 0), box(220, 0), box(0, 50), box(110, 50)];

  it('steps through the order and wraps', () => {
    expect(nextFocusIndex(boxes, 0, 'ArrowRight')).toBe(1);
    expect(nextFocusIndex(boxes, 2, 'ArrowRight')).toBe(3);
    expect(nextFocusIndex(boxes, 0, 'ArrowLeft')).toBe(4);
    expect(nextFocusIndex(boxes, 4, 'ArrowRight')).toBe(0);
  });

  it('moves between rows to the nearest button and stays at the edge', () => {
    expect(nextFocusIndex(boxes, 0, 'ArrowDown')).toBe(3);
    expect(nextFocusIndex(boxes, 2, 'ArrowDown')).toBe(4);
    expect(nextFocusIndex(boxes, 4, 'ArrowUp')).toBe(1);
    expect(nextFocusIndex(boxes, 0, 'ArrowUp')).toBe(0);
    expect(nextFocusIndex([], 0, 'ArrowUp')).toBe(-1);
  });
});
