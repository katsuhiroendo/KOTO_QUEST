import type { Page } from '@playwright/test';
import type { Ranking } from '../src/app/ranking';
import { JLS_SHARED_SECRET, JLS_TICKET_AUDIENCE } from '../src/app/jlsGate';

/** Signs a ticket exactly as JLS does (apps/api/src/auth-routes.ts, createKotoQuestSsoTicket). */
export async function signJlsTicket(
  overrides: Readonly<Record<string, unknown>> = {},
  secret: string = JLS_SHARED_SECRET,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      jti: crypto.randomUUID(),
      uid: 'test-student',
      role: 'student',
      locale: 'ja',
      aud: JLS_TICKET_AUDIENCE,
      iat: now,
      exp: now + 86400,
      ...overrides,
    }),
  ).toString('base64url');
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return `${payload}.${Buffer.from(signature).toString('base64url')}`;
}

export async function jlsLaunchUrl(lang = 'ja'): Promise<string> {
  return `/?ticket=${await signJlsTicket()}&lang=${lang}`;
}

/** Opens the built game as JLS does. The ranking API is always answered here: tests never reach the real JLS. */
export async function launchFromJls(
  page: Page,
  options: { readonly lang?: string; readonly ranking?: Ranking | null } = {},
): Promise<Array<{ ticket: string; stages: number; score: number }>> {
  const sent: Array<{ ticket: string; stages: number; score: number }> = [];
  const ranking = options.ranking === undefined ? { top3: [], myBest: null } : options.ranking;
  await page.route('https://jls-prod.xendouk.workers.dev/**', async (route) => {
    sent.push(route.request().postDataJSON() as { ticket: string; stages: number; score: number });
    if (ranking) {
      await route.fulfill({ json: ranking, headers: { 'Access-Control-Allow-Origin': '*' } });
    } else {
      await route.abort();
    }
  });
  await page.goto(await jlsLaunchUrl(options.lang));
  return sent;
}
