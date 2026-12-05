import { expect, test } from '@playwright/test';

interface BgmSnapshot {
  readonly activeBgmTrack: string;
}

test.describe('Cloudflare Pages Static Health & BGM Manifest', () => {
  test('serves favicon.svg, bgm manifest, and Stage 1-1 with zero 404/console/page errors', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const badResponses: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        badResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    // Verify Cloudflare Pages static files exist in dist
    const faviconRes = await request.get('/favicon.svg');
    expect(faviconRes.status()).toBe(200);
    const headersRes = await request.get('/_headers');
    expect(headersRes.status()).toBe(200);
    const headersText = await headersRes.text();
    expect(headersText).toContain('Content-Security-Policy:');
    const bgmManifestRes = await request.get('/assets/audio/bgm/manifest.json');
    expect(bgmManifestRes.status()).toBe(200);

    // Boot Home -> World Map -> Stage 1-1 and verify world-1 track & zero 404s
    await page.goto('/');
    await expect(page.locator('#view-home')).toBeVisible();
    await page.click('#btn-home-stages');
    await expect(page.locator('#view-world-select')).toBeVisible();
    await page.click('#btn-map-enter-stage');
    await expect(page.locator('#phaser-container canvas')).toBeVisible();
    await page.waitForTimeout(450);

    const activeTrack = await page.evaluate(() => {
      const dbg = (window as unknown as { __KOTO_DEBUG__?: { getSnapshot: () => BgmSnapshot } })
        .__KOTO_DEBUG__;
      if (!dbg) throw new Error('Missing __KOTO_DEBUG__');
      return dbg.getSnapshot().activeBgmTrack;
    });
    expect(activeTrack).toBe('world-1');

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
