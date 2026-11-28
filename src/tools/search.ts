import type { Lang } from '../i18n/langs'
import type { Strings } from '../i18n/ko'
import { toolText, type ToolEntry } from './registry'
import { TAGS } from './tags'

/**
 * 툴 검색.
 * 대소문자, 띄어쓰기, 문장부호와 기호(쉼표, ↔, / 등)를 무시하고 부분 일치로 찾는다.
 *   "lufs" → LUFS, "룸어쿠스틱" → 룸 어쿠스틱, "ab" → A/B
 */

/** 비교용 정규화: 전각/반각 통일(NFKC), 소문자, 공백, 문장부호, 기호 제거 */
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

/** fields가 돌려준 글자 중 하나라도 검색어를 포함하면 결과에 넣는다 (원래 순서 유지). 빈 검색어면 빈 배열 */
export function searchItems<T>(items: readonly T[], query: string, fields: (item: T) => readonly string[]): T[] {
  const q = normalize(query)
  if (!q) return []
  return items.filter((item) => fields(item).some((f) => normalize(f).includes(q)))
}

/** 검색어가 실제로 있는지 (공백, 기호만 입력한 경우는 검색하지 않는다) */
export function hasQuery(query: string): boolean {
  return normalize(query).length > 0
}

/**
 * 툴 하나의 검색 대상 글자:
 *   현재 언어의 이름, 설명 + 한국어 이름, 설명 + 한국어 태그 + 현재 언어 태그 번역
 * → 어느 언어 화면에서든 한국어로 검색해도 찾아진다.
 */
export function toolSearchFields(tool: ToolEntry, lang: Lang, strings: Strings, ko: Strings): string[] {
  const cur = toolText(strings, tool.id)
  const base = toolText(ko, tool.id)
  const fields = [cur.name, cur.desc, base.name, base.desc, ...tool.tags]
  if (lang !== 'ko') for (const tag of tool.tags) fields.push(...TAGS[tag][lang])
  return fields
}

export function searchTools(
  tools: readonly ToolEntry[],
  query: string,
  lang: Lang,
  strings: Strings,
  ko: Strings,
): ToolEntry[] {
  return searchItems(tools, query, (t) => toolSearchFields(t, lang, strings, ko))
}
