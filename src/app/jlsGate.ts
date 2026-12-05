/**
 * JLS launch gate: the same ticket scheme as the sibling games (Kana Shooter, Nihongo Camera, Hiragana Cross,
 * Kana Dungeon). JLS signs `base64url(JSON payload).base64url(HMAC-SHA256)` and opens `/?ticket=...&lang=...`.
 *
 * The key ships in this public bundle, so the gate keeps casual visitors out but is not an authorization boundary.
 * Never trust the ticket for anything that needs protection (see ADR-009).
 */
/** VITE_JLS_URL is only for checking against a local JLS; production builds leave it unset. */
export const JLS_URL: string =
  (import.meta.env?.['VITE_JLS_URL'] as string | undefined) ?? 'https://jls-prod.xendouk.workers.dev';
export const JLS_TICKET_AUDIENCE = 'koto-quest';
export const JLS_SHARED_SECRET = 'jls-koto-quest-sso-secret-202612';
export const JLS_TICKET_STORAGE_KEY = 'koto-quest-jls-ticket';
const CLOCK_SKEW_SEC = 60;

export interface JlsSession {
  readonly ticket: string;
  readonly uid: string;
  readonly exp: number;
}

function decodeBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export async function verifyJlsTicket(
  ticket: string | null,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<JlsSession | null> {
  const [payloadPart, signaturePart, ...rest] = ticket?.split('.') ?? [];
  if (!payloadPart || !signaturePart || rest.length > 0) return null;
  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(JLS_SHARED_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      decodeBase64Url(signaturePart),
      encoder.encode(payloadPart),
    );
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadPart))) as Record<
      string,
      unknown
    > | null;
    if (payload?.['aud'] !== JLS_TICKET_AUDIENCE) return null;
    const { uid, exp } = payload;
    if (typeof uid !== 'string' || uid === '') return null;
    if (typeof exp !== 'number' || exp < nowSec - CLOCK_SKEW_SEC) return null;
    return { ticket: `${payloadPart}.${signaturePart}`, uid, exp };
  } catch {
    return null;
  }
}

/** Takes the launch parameters out of the address bar so a copied URL or a bookmark carries no ticket. */
export function takeLaunchParams(): { readonly ticket: string | null; readonly lang: string | null } {
  const url = new URL(window.location.href);
  const ticket = url.searchParams.get('ticket');
  const lang = url.searchParams.get('lang');
  if (ticket !== null || lang !== null) {
    url.searchParams.delete('ticket');
    url.searchParams.delete('lang');
    window.history.replaceState(null, '', url);
  }
  return { ticket, lang };
}

/** A launch ticket wins; otherwise the one this tab was opened with is checked again (reload). */
export async function openJlsSession(launchTicket: string | null): Promise<JlsSession | null> {
  const launched = await verifyJlsTicket(launchTicket);
  if (launched && launchTicket) {
    try {
      sessionStorage.setItem(JLS_TICKET_STORAGE_KEY, launchTicket);
    } catch {
      // Storage blocked: the game still runs, but a reload needs a new launch from JLS.
    }
    return launched;
  }
  try {
    return await verifyJlsTicket(sessionStorage.getItem(JLS_TICKET_STORAGE_KEY));
  } catch {
    return null;
  }
}
