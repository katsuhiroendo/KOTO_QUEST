import { JLS_URL } from '../app/jlsGate';
import { I18nService, isUiLanguage } from './i18n';

/** Shown instead of the game when it was not opened from JLS. */
export async function showJlsGate(requestedLang: string | null): Promise<void> {
  const i18n = new I18nService();
  const browserLang = navigator.language.split('-')[0];
  const lang = [requestedLang, browserLang].find(isUiLanguage) ?? 'en';
  const view = document.getElementById('view-jls-gate');
  const link = document.getElementById('link-open-jls');
  const utilities = document.getElementById('floating-util');
  if (!view || !link) throw new Error('Missing JLS gate elements');

  link.setAttribute('href', JLS_URL);
  if (utilities) utilities.hidden = true;
  try {
    await i18n.load();
    i18n.setLanguage(lang);
    view.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      const key = el.dataset['i18n'];
      if (key) el.textContent = i18n.t(key);
    });
  } catch {
    // Language packs unavailable: keep the Japanese text from index.html.
  }
  view.hidden = false;
}
