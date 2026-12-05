import { expect, test } from '@playwright/test';
import { launchFromJls, signJlsTicket } from '../jlsTicket';

test.describe('JLS launch gate', () => {
  test('direct access, a forged ticket and an expired ticket show the gate, not the game', async ({ page }) => {
    const forged = await signJlsTicket({}, 'another-key');
    const expired = await signJlsTicket({ exp: Math.floor(Date.now() / 1000) - 120 });
    for (const url of ['/', '/?boss=1', `/?ticket=${forged}`, `/?ticket=${expired}`]) {
      await page.goto(url);
      await expect(page.locator('#view-jls-gate')).toBeVisible();
      await expect(page.locator('#view-home')).toBeHidden();
      await expect(page.locator('#floating-util')).toBeHidden();
      expect(await page.evaluate(() => '__KOTO_DEBUG__' in window)).toBe(false);
    }
    await expect(page.locator('#link-open-jls')).toHaveAttribute('href', 'https://jls-prod.xendouk.workers.dev');
  });

  test('the gate follows the requested language and fits a 360px screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const [lang, label] of [['ja', 'JLSを開く'], ['en', 'Open JLS'], ['vi', 'Mở JLS'], ['th', 'เปิด JLS'],
      ['ms', 'Buka JLS'], ['id', 'Buka JLS'], ['es', 'Abrir JLS']] as const) {
      await page.goto(`/?lang=${lang}`);
      await expect(page.locator('#link-open-jls')).toHaveText(label);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    }
    await page.goto('/?lang=ja');
    await expect(page.locator('#link-open-jls')).toBeVisible();
    await page.screenshot({ path: 'test-results/visual-review/jls-gate-360.png' });
  });

  test('a JLS launch opens the game, hides the ticket, and survives a reload but not a new tab', async ({
    page,
    context,
  }) => {
    await launchFromJls(page, { lang: 'vi' });
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    expect(new URL(page.url()).search).toBe('');

    // The player's own later choice is kept on reload.
    await page.click('#language-menu summary');
    await page.click('#language-quick [data-language="es"]');
    // Wait until the choice is applied (and saved) before reloading.
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await page.waitForTimeout(300);
    await page.reload();
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');

    const other = await context.newPage();
    await other.goto('/');
    await expect(other.locator('#view-jls-gate')).toBeVisible();
  });
});
