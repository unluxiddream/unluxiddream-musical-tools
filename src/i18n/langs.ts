/**
 * 언어 목록과 주소 규칙 (순수 함수, 테스트 대상).
 * 빌드 후 검색엔진용 HTML을 만드는 scripts/prerender.ts도 이 파일을 함께 쓴다.
 *
 * 주소 규칙: 모든 페이지는 언어 접두사를 가진다.
 *   /ko/  /en/train/  /ja/train/frequency/  /zh/about/
 * 접두사가 없는 주소(/, /train/frequency 등)는 앱이 알맞은 언어로 옮긴다.
 */
export const LANGS = ['ko', 'en', 'ja', 'zh'] as const
export type Lang = (typeof LANGS)[number]

export interface LangMeta {
  /** 드롭다운 버튼에 보이는 짧은 코드 (공식 사이트와 같은 표기) */
  code: string
  /** 그 언어로 쓴 언어 이름 */
  name: string
  /** <html lang>, hreflang 값 */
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

/**
 * 브라우저 언어 → 사이트 언어.
 * 한국어 → ko, 일본어 → ja, 중국어(간체, 번체 모두) → zh, 그 외 → en
 */
export function detectLang(browserLang: string | undefined | null): Lang {
  const tag = (browserLang ?? '').toLowerCase()
  if (tag.startsWith('ko')) return 'ko'
  if (tag.startsWith('ja')) return 'ja'
  if (tag.startsWith('zh')) return 'zh'
  return 'en'
}

/** ('en', '/train') → '/en/train/',  ('en', '/') → '/en/' */
export function langPath(lang: Lang, path = '/'): string {
  const rest = path.split('/').filter(Boolean).join('/')
  return rest ? `/${lang}/${rest}/` : `/${lang}/`
}

/** 지금 주소를 다른 언어의 같은 페이지 주소로: '/ko/train/frequency/' → '/en/train/frequency/' */
export function switchLangPath(pathname: string, lang: Lang): string {
  const segs = pathname.split('/').filter(Boolean)
  if (isLang(segs[0])) segs.shift()
  return langPath(lang, segs.join('/'))
}

/** 브라우저 탭 제목: "툴 이름 | unluxidTOOLS" / 첫 화면은 "unluxidTOOLS | 부제" */
export function pageTitle(siteName: string, subtitle: string, title?: string): string {
  return title ? `${title} | ${siteName}` : `${siteName} | ${subtitle}`
}
