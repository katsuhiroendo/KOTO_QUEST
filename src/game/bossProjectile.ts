import Phaser from 'phaser';

const OUTER_FLAME = [[0, 0], [24, -15], [52, -9], [96, -16], [75, -2], [126, 3], [82, 9], [99, 15], [42, 12], [24, 15]]
  .map(([x, y]) => new Phaser.Math.Vector2(x, y));
const INNER_FLAME = [[1, 0], [23, -9], [88, -1], [25, 9]]
  .map(([x, y]) => new Phaser.Math.Vector2(x, y));
const UPPER_ARC = [[15, -9], [39, -19], [34, -10], [66, -14], [85, -19]]
  .map(([x, y]) => new Phaser.Math.Vector2(x, y));
const LOWER_ARC = [[16, 8], [38, 17], [47, 11], [76, 19], [70, 12], [103, 14]]
  .map(([x, y]) => new Phaser.Math.Vector2(x, y));

/** Left-facing magic bolt. Its collision reference stays at x, at the bright nose. */
export function drawBossProjectile(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  ground: number,
  elapsed: number,
  reducedMotion: boolean,
): void {
  graphics.setPosition(x, ground - 13);
  const intensity = reducedMotion ? 0.75 : 0.74 + Math.sin(elapsed * 0.014) * 0.16;

  graphics.fillStyle(0x240839, 0.7).fillEllipse(51, 0, 132, 30);
  graphics.fillStyle(0x8b27f4, 0.29).fillEllipse(51, 0, 144, 42);
  graphics.fillStyle(0x5134ef, 1).fillPoints(OUTER_FLAME, true);
  graphics.lineStyle(2, 0xc48cff, intensity).strokePoints(OUTER_FLAME, true);
  graphics.fillStyle(0x26dfff, 1).fillPoints(INNER_FLAME, true);
  graphics.fillStyle(0xf5ffff, 1).fillTriangle(0, 0, 23, -7, 48, 0);
  graphics.fillStyle(0xf5ffff, 1).fillTriangle(0, 0, 48, 0, 23, 7);
  graphics.lineStyle(2, 0xf4f1ff, intensity).strokePoints(UPPER_ARC);
  graphics.lineStyle(2, 0xfb94ff, intensity).strokePoints(LOWER_ARC);

  if (!reducedMotion) {
    for (let i = 0; i < 6; i += 1) {
      const distance = (elapsed * 0.19 + i * 17) % 105;
      graphics.fillStyle(i % 2 === 0 ? 0xaeffff : 0xf297ff, (1 - distance / 105) * 0.8);
      graphics.fillRect(20 + distance, (i % 2 === 0 ? -15 : 12) + (i % 3) * 2, 4, 2);
    }
  }
}
