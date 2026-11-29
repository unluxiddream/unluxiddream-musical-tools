import { createContext, useCallback, useContext } from 'react'
import { en } from './en'
import { ja } from './ja'
import { ko, type Strings } from './ko'
import { langPath, type Lang } from './langs'
import { zh } from './zh'

export type { Strings } from './ko'
export * from './langs'

export const DICTIONARIES: Record<Lang, Strings> = { ko, en, ja, zh }

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

export const LangContext = createContext<Lang>('ko')

export function useLang(): Lang {
  return useContext(LangContext)
}

export function useStrings(): Strings {
  return DICTIONARIES[useContext(LangContext)]
}

export function useLangPath(): (path?: string) => string {
  const lang = useContext(LangContext)
  return useCallback((path?: string) => langPath(lang, path), [lang])
}
