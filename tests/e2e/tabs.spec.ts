import { expect, test } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

// One playing tab per save (docs/spec/data-design.md「複数タブ」): the second tab waits; it can take over,
// and then the first tab stops.
test('a second tab of the same player waits, and can take over from the first', async ({ context }) => {
  const first = await context.newPage();
  await launchFromJls(first);
  await expect(first.locator('#view-home')).toBeVisible();
  await expect(first.locator('#other-tab-notice')).toHaveCount(0);

  const second = await context.newPage();
  await launchFromJls(second);
  await expect(second.locator('#other-tab-notice')).toBeVisible();
  await expect(second.locator('#other-tab-notice')).toContainText('別のタブで遊んでいます');
  await expect(second.locator('#view-home')).toBeHidden();

  // Play here: the second tab reloads into the game, the first tab stops and says why.
  await second.click('#btn-play-here');
  await expect(second.locator('#view-home')).toBeVisible({ timeout: 10000 });
  await expect(second.locator('#other-tab-notice')).toHaveCount(0);
  await expect(first.locator('#other-tab-notice')).toBeVisible();

  // And back again.
  await first.click('#btn-play-here');
  await expect(first.locator('#view-home')).toBeVisible({ timeout: 10000 });
  await expect(first.locator('#other-tab-notice')).toHaveCount(0);
  await expect(second.locator('#other-tab-notice')).toBeVisible();
});
