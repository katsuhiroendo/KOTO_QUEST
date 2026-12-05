import { expect, test } from '@playwright/test';
import { launchFromJls } from '../jlsTicket';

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
    const bgmManifest = (await bgmManifestRes.json()) as {
      readonly tracks?: Readonly<Record<string, string>>;
    };
    const expectedBossTracks = [
      'home',
      'clear',
      'world-1',
      'world-2',
      'world-3',
      'world-4',
      'world-5',
      'world-6',
      'world-7',
      'boss-stage-1-5',
      'boss-1-sakura-bell',
      'boss-2-thunder-tanuki',
      'boss-3-paper-raven',
      'boss-4-harvest-fox',
      'boss-5-stone-lion',
      'boss-6-scroll-serpent',
      'boss-7-star-dragon',
    ];
    for (const trackId of expectedBossTracks) {
      const trackUrl = bgmManifest.tracks?.[trackId];
      expect(trackUrl, `Missing ${trackId} in bgm manifest`).toBeTruthy();
      const normalizedUrl = trackUrl!.replace(/^\.\//, '/');
      const mp3Res = await request.get(normalizedUrl);
      expect(mp3Res.status(), `Failed to fetch ${normalizedUrl}`).toBe(200);
      const mp3Body = await mp3Res.body();
      expect(mp3Body.byteLength, `MP3 too small: ${normalizedUrl}`).toBeGreaterThan(100_000);
    }

    // Verify all 7 worlds' maps and gameplay panoramas are present in dist (HTTP 200)
    for (let w = 1; w <= 7; w += 1) {
      const mapRes = await request.get(`/assets/art/maps/world0${w}-map.webp`);
      expect(mapRes.status()).toBe(200);
      const bgRes = await request.get(`/assets/art/backgrounds/world0${w}/valley-panorama.webp`);
      expect(bgRes.status()).toBe(200);
    }

    // Boot Home -> World Map -> switch across all 7 worlds verifying unique map src loads cleanly
    await launchFromJls(page);
    await expect(page.locator('#view-home')).toBeVisible();
    await page.click('#btn-home-stages');
    await expect(page.locator('#view-world-select')).toBeVisible();

    for (let w = 2; w <= 7; w += 1) {
      await page.selectOption('#world-picker', `world-${w}`);
      const imgSrc = await page.locator('.overworld-img').getAttribute('src');
      expect(imgSrc).toBe(`./assets/art/maps/world0${w}-map.webp`);
      if (w === 4 || w === 7) {
        await page.waitForTimeout(220);
        await page.screenshot({
          path: `test-results/visual-review/arcade-v2/world0${w}-map-ui.png`,
          fullPage: false,
        });
      }
    }
    await page.selectOption('#world-picker', 'world-1');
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
