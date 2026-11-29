export const LANGS = ['ko', 'en', 'ja', 'zh'] as const
export type Lang = (typeof LANGS)[number]

export interface LangMeta {
  code: string
  name: string
  htmlLang: string
}

export const LANG_META: Record<Lang, LangMeta> = {
  ko: { code: 'KO', name: '한국어', htmlLang: 'ko' },
  en: { code: 'EN', name: 'English', htmlLang: 'en' },
  ja: { code: 'JP', name: '日本語', htmlLang: 'ja' },
  zh: { code: 'CN', name: '简体中文', htmlLang: 'zh-Hans' },
}

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v)
}

export function detectLang(browserLang: string | undefined | null): Lang {
  const tag = (browserLang ?? '').toLowerCase()
  if (tag.startsWith('ko')) return 'ko'
  if (tag.startsWith('ja')) return 'ja'
  if (tag.startsWith('zh')) return 'zh'
  return 'en'
}

export function langPath(lang: Lang, path = '/'): string {
  const rest = path.split('/').filter(Boolean).join('/')
  return rest ? `/${lang}/${rest}/` : `/${lang}/`
}

export function switchLangPath(pathname: string, lang: Lang): string {
  const segs = pathname.split('/').filter(Boolean)
  if (isLang(segs[0])) segs.shift()
  return langPath(lang, segs.join('/'))
}

export function pageTitle(siteName: string, subtitle: string, title?: string): string {
  return title ? `${title} | ${siteName}` : `${siteName} | ${subtitle}`
}
