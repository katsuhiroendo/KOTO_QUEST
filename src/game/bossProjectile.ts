import Phaser from 'phaser';

const OUTER_FLAME = [[-17, 0], [12, -13], [50, -8], [88, -13], [66, 0], [106, 9], [38, 8], [12, 12]]
  .map(([x, y]) => new Phaser.Math.Vector2(x, y));
const INNER_FLAME = [[-15, 0], [16, -10], [74, -1], [17, 9]]
  .map(([x, y]) => new Phaser.Math.Vector2(x, y));
const UPPER_ARC = [[8, -10], [33, -16], [30, -10], [65, -13]]
  .map(([x, y]) => new Phaser.Math.Vector2(x, y));
const LOWER_ARC = [[12, 9], [44, 13], [52, 8], [87, 11]]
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

  graphics.fillStyle(0xe829a2, 0.18).fillEllipse(29, 0, 158, 36);
  graphics.fillStyle(0xff5728, 0.34).fillEllipse(22, 0, 114, 31);
  graphics.fillStyle(0xff7824, intensity).fillPoints(OUTER_FLAME, true);
  graphics.fillStyle(0xffd153, 1).fillPoints(INNER_FLAME, true);
  graphics.fillStyle(0xfff9df, 1).fillTriangle(-15, 0, 15, -7, 15, 7);
  graphics.lineStyle(2, 0xffe8a0, intensity).strokePoints(UPPER_ARC);
  graphics.lineStyle(2, 0xff9be0, intensity).strokePoints(LOWER_ARC);

  if (!reducedMotion) {
    for (let i = 0; i < 6; i += 1) {
      const distance = (elapsed * 0.19 + i * 17) % 105;
      graphics.fillStyle(i % 2 === 0 ? 0xffdf75 : 0xff81c9, (1 - distance / 105) * 0.8);
      graphics.fillRect(20 + distance, (i % 2 === 0 ? -15 : 12) + (i % 3) * 2, 4, 2);
    }
  }
}
