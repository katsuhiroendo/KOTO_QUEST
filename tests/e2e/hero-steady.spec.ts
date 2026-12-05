import { expect, test, type Page } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

interface Hero { x: number; y: number; scaleX: number; scaleY: number; onFloor: boolean }
interface Snapshot { state: string; hero: Hero | null }

const snap = (page: Page): Promise<Snapshot> =>
  page.evaluate(() =>
    (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__.getSnapshot(),
  );

/** Reads the hero on 40 consecutive animation frames. */
const sampleFrames = (page: Page): Promise<Hero[]> =>
  page.evaluate(
    () =>
      new Promise<Hero[]>((done) => {
        const frames: Hero[] = [];
        const read = (): void => {
          const dbg = (window as unknown as { __KOTO_DEBUG__: { getSnapshot: () => Snapshot } }).__KOTO_DEBUG__;
          frames.push(dbg.getSnapshot().hero!);
          if (frames.length < 40) requestAnimationFrame(read);
          else done(frames);
        };
        requestAnimationFrame(read);
      }),
  );

// The pose scale once moved the hitbox, so a standing hero switched between landed and airborne every frame.
test('the hero stands still without shaking, and stays on the ground while walking', async ({ page }) => {
  await launchFromJls(page);
  await page.click('#btn-home-start');
  await page.click('#btn-ranking-go');
  await expect.poll(async () => (await snap(page)).state).toBe('PLAYING');
  await page.waitForTimeout(2000);

  const standing = await sampleFrames(page);
  expect(standing.every((h) => h.onFloor)).toBe(true);
  expect(new Set(standing.map((h) => h.y.toFixed(2))).size).toBe(1);
  expect(new Set(standing.map((h) => `${h.scaleX.toFixed(3)}/${h.scaleY.toFixed(3)}`)).size).toBe(1);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(200);
  const walking = await sampleFrames(page);
  await page.keyboard.up('ArrowRight');
  // Only the frames before the hero stops (the first enemy freezes the hero for the question).
  const stopAt = walking.findIndex((h, i) => i > 0 && h.x === walking[i - 1]!.x);
  const moving = walking.slice(0, stopAt === -1 ? walking.length : stopAt);
  expect(moving.length).toBeGreaterThan(8);
  expect(moving.every((h) => h.onFloor)).toBe(true);
  expect(Math.max(...moving.map((h) => h.y)) - Math.min(...moving.map((h) => h.y))).toBeLessThan(0.5);
});
