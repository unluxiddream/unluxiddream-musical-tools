import { createContext, useCallback, useContext } from 'react'
import { en } from './en'
import { ja } from './ja'
import { ko, type Strings } from './ko'
import { langPath, type Lang } from './langs'
import { zh } from './zh'

export type { Strings } from './ko'
export * from './langs'

/**
 * 언어별 사전. 새 언어를 추가하려면:
 *   1) ko.ts와 같은 구조로 xx.ts 작성 (`export const xx: Strings = {...}`)
 *   2) langs.ts의 LANGS, LANG_META에 추가
 *   3) 아래 DICTIONARIES에 등록
 */
export const DICTIONARIES: Record<Lang, Strings> = { ko, en, ja, zh }

/** '{name}' 자리표시를 채운다 */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

/** 현재 언어. 주소의 언어 접두사(/en/ 등)를 LangRoot가 읽어서 넣어 준다. */
export const LangContext = createContext<Lang>('ko')

export function useLang(): Lang {
  return useContext(LangContext)
}

/** 현재 언어의 문구 사전 */
export function useStrings(): Strings {
  return DICTIONARIES[useContext(LangContext)]
}

/** 현재 언어 접두사를 붙인 주소를 만드는 함수: lp('/train') → '/en/train/' */
export function useLangPath(): (path?: string) => string {
  const lang = useContext(LangContext)
  return useCallback((path?: string) => langPath(lang, path), [lang])
}
