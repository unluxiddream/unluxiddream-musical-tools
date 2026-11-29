import type { Lang } from '../i18n/langs'
import type { Strings } from '../i18n/ko'
import { toolText, type ToolEntry } from './registry'
import { TAGS } from './tags'

export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
}

export function searchItems<T>(items: readonly T[], query: string, fields: (item: T) => readonly string[]): T[] {
  const q = normalize(query)
  if (!q) return []
  return items.filter((item) => fields(item).some((f) => normalize(f).includes(q)))
}

export function hasQuery(query: string): boolean {
  return normalize(query).length > 0
}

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
