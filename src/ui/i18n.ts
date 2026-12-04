export type UiLanguage = 'ja' | 'en';

export type I18nDict = Readonly<Record<string, string>>;

export class I18nService {
  private readonly dicts: Record<UiLanguage, I18nDict> = {
    ja: {},
    en: {},
  };
  private currentLang: UiLanguage = 'ja';

  public async load(): Promise<void> {
    const [jaRes, enRes] = await Promise.all([
      fetch('./i18n/ja.json', { cache: 'no-cache' }),
      fetch('./i18n/en.json', { cache: 'no-cache' }),
    ]);

    if (!jaRes.ok || !enRes.ok) {
      throw new Error('Failed to load i18n language packs');
    }

    this.dicts.ja = (await jaRes.json()) as I18nDict;
    this.dicts.en = (await enRes.json()) as I18nDict;
  }

  public setLanguage(lang: UiLanguage): void {
    this.currentLang = lang;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }

  public getLanguage(): UiLanguage {
    return this.currentLang;
  }

  public t(key: string, params?: Readonly<Record<string, string | number>>): string {
    const raw = this.dicts[this.currentLang][key] ?? this.dicts.ja[key] ?? key;
    if (!params) return raw;
    return raw.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const val = params[name];
      return val !== undefined ? String(val) : `{${name}}`;
    });
  }
}
