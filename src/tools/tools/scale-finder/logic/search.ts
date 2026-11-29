import { SCALES, type ScaleDef } from '../data/scales'

/** 검색용: 소문자, 공백·하이픈 제거, ♭/♯ 통일 */
function norm(text: string): string {
  return text.toLowerCase().normalize('NFC').replace(/[\s\-·()]/g, '').replace(/♭/g, 'b').replace(/♯/g, '#').replace(/♮/g, '')
}

export function searchScales(query: string): ScaleDef[] {
  const q = norm(query)
  if (!q) return []
  return SCALES.filter((sc) => [sc.name.ko, sc.name.en, ...(sc.aliases?.ko ?? []), ...(sc.aliases?.en ?? [])].some((n) => norm(n).includes(q)))
}
