export const UI_LANGUAGES = {
  en: 'English',
  vi: 'Tiếng Việt',
  th: 'ไทย',
  ms: 'Bahasa Melayu',
  id: 'Bahasa Indonesia',
  es: 'Español',
  ja: '日本語',
} as const;

export type UiLanguage = keyof typeof UI_LANGUAGES;
export type I18nDict = Readonly<Record<string, string>>;

export function isUiLanguage(value: unknown): value is UiLanguage {
  return typeof value === 'string' && Object.hasOwn(UI_LANGUAGES, value);
}

export class I18nService {
  private readonly dicts = new Map<UiLanguage, I18nDict>();
  private currentLang: UiLanguage = 'ja';

  public async load(): Promise<void> {
    await Promise.all(Object.keys(UI_LANGUAGES).filter(isUiLanguage).map(async (lang) => {
      const response = await fetch(`./i18n/${lang}.json`, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`Failed to load language pack: ${lang}`);
      this.dicts.set(lang, (await response.json()) as I18nDict);
    }));
  }

  public setLanguage(lang: UiLanguage): void {
    this.currentLang = lang;
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }

  public getLanguage(): UiLanguage {
    return this.currentLang;
  }

  public t(key: string, params?: Readonly<Record<string, string | number>>): string {
    const raw = this.dicts.get(this.currentLang)?.[key] ?? this.dicts.get('en')?.[key] ?? key;
    if (!params) return raw;
    return raw.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const val = params[name];
      return val !== undefined ? String(val) : `{${name}}`;
    });
  }
}
