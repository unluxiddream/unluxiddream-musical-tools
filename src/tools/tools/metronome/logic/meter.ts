/**
 * 박자, 클릭 단위, 강세 (순수 함수, 테스트 대상)
 */
import type { NoteValue } from './tempo'

export type Denominator = 2 | 4 | 8 | 16
export const DENOMINATORS: readonly Denominator[] = [2, 4, 8, 16]
export const NUMERATOR_MIN = 1
export const NUMERATOR_MAX = 16

export interface Meter {
  num: number
  den: Denominator
}

/** 자주 쓰는 박자 빠른 버튼 */
export const QUICK_METERS: readonly Meter[] = [
  { num: 2, den: 4 },
  { num: 3, den: 4 },
  { num: 4, den: 4 },
  { num: 5, den: 4 },
  { num: 6, den: 8 },
  { num: 7, den: 8 },
  { num: 9, den: 8 },
  { num: 12, den: 8 },
]

export function isDenominator(v: unknown): v is Denominator {
  return v === 2 || v === 4 || v === 8 || v === 16
}

export function isValidMeter(m: Meter): boolean {
  return Number.isInteger(m.num) && m.num >= NUMERATOR_MIN && m.num <= NUMERATOR_MAX && isDenominator(m.den)
}

/** 복합박자: 분모 8 또는 16이고 분자가 6, 9, 12, 15 (3의 배수, 6 이상) */
export function isCompound(m: Meter): boolean {
  return (m.den === 8 || m.den === 16) && m.num >= 6 && m.num % 3 === 0
}

/** 클릭 단위. big = 복합박자의 큰 박(점음표), unit = 분모 음표마다 */
export type ClickUnit = 'big' | 'unit'

/** 실제로 적용되는 클릭 단위 (복합박자가 아니면 항상 unit) */
export function effectiveUnit(m: Meter, unit: ClickUnit): ClickUnit {
  return isCompound(m) ? unit : 'unit'
}

/** 마디 안 클릭(박) 수 */
export function beatsPerBar(m: Meter, unit: ClickUnit): number {
  return effectiveUnit(m, unit) === 'big' ? m.num / 3 : m.num
}

/** 한 박의 길이 (4분음표 몇 개) */
export function beatQuarters(m: Meter, unit: ClickUnit): number {
  const note = 4 / m.den
  return effectiveUnit(m, unit) === 'big' ? note * 3 : note
}

const UNIT_NOTE: Record<Denominator, NoteValue> = { 2: 'half', 4: 'quarter', 8: 'eighth', 16: 'sixteenth' }
const BIG_NOTE: Partial<Record<Denominator, NoteValue>> = { 8: 'quarter.', 16: 'eighth.' }

/** 박자, 클릭 단위에 맞는 기본 기준 음표. 4/4 → ♩, 6/8 큰 박 → ♩., 7/8 → ♪ */
export function defaultReference(m: Meter, unit: ClickUnit): NoteValue {
  if (effectiveUnit(m, unit) === 'big') return BIG_NOTE[m.den] ?? UNIT_NOTE[m.den]
  return UNIT_NOTE[m.den]
}

// ── 강세 ───────────────────────────────────────────

export type AccentLevel = 'strong' | 'medium' | 'weak' | 'mute'
export const ACCENT_LEVELS: readonly AccentLevel[] = ['strong', 'medium', 'weak', 'mute']

export function isAccentLevel(v: unknown): v is AccentLevel {
  return v === 'strong' || v === 'medium' || v === 'weak' || v === 'mute'
}

/** 박 표시를 누를 때의 순환: 강 → 중 → 약 → 무음 → 강 */
export function nextLevel(l: AccentLevel): AccentLevel {
  return ACCENT_LEVELS[(ACCENT_LEVELS.indexOf(l) + 1) % ACCENT_LEVELS.length]
}

/** 그룹(예: [3, 2])으로 강세 채우기: 첫 박 강, 그룹 시작 중, 나머지 약 */
export function accentsFromGroups(groups: readonly number[]): AccentLevel[] {
  const out: AccentLevel[] = []
  for (const g of groups) for (let i = 0; i < g; i++) out.push(i === 0 ? (out.length === 0 ? 'strong' : 'medium') : 'weak')
  return out
}

/** "첫 박만" */
export function firstOnly(beats: number): AccentLevel[] {
  return accentsFromGroups([beats])
}

/** 강세 그룹 프리셋. groups가 null이면 "첫 박만" */
export interface GroupPreset {
  id: string
  groups: readonly number[] | null
}

const FIRST: GroupPreset = { id: 'first', groups: null }
const p = (...g: number[]): GroupPreset => ({ id: g.join('+'), groups: g })

const PRESETS: Record<string, readonly GroupPreset[]> = {
  '5/4': [p(3, 2), p(2, 3), FIRST],
  '5/8': [p(3, 2), p(2, 3), FIRST],
  '7/4': [p(2, 2, 3), p(3, 2, 2), p(2, 3, 2), FIRST],
  '7/8': [p(2, 2, 3), p(3, 2, 2), p(2, 3, 2), FIRST],
  '8/8': [p(3, 3, 2), p(3, 2, 3), p(2, 3, 3), FIRST],
  '9/8': [p(3, 3, 3), p(2, 2, 2, 3), FIRST],
}

/**
 * 박자의 강세 그룹 프리셋. 프리셋이 없는 박자는 빈 배열 (직접 입력칸을 보여 준다).
 * 복합박자 큰 박 클릭에서는 박마다 그룹이 하나씩이므로 프리셋을 쓰지 않는다.
 */
export function groupPresets(m: Meter, unit: ClickUnit): readonly GroupPreset[] {
  if (effectiveUnit(m, unit) === 'big') return []
  return PRESETS[`${m.num}/${m.den}`] ?? []
}

/** 그룹 입력을 받는지 (복합박자 큰 박 클릭에서는 받지 않는다) */
export function acceptsGroups(m: Meter, unit: ClickUnit): boolean {
  return effectiveUnit(m, unit) === 'unit'
}

/**
 * 박자를 골랐을 때의 기본 강세.
 * - 프리셋이 있으면 첫 프리셋 (5/4 → 3+2)
 * - 복합박자를 분모 음표마다 클릭하면 3개씩 묶음 (6/8 → 1, 4번째)
 * - 복합박자 큰 박은 첫 박 강, 나머지 큰 박 중
 * - 그 외는 첫 박만
 */
export function defaultAccents(m: Meter, unit: ClickUnit): AccentLevel[] {
  const beats = beatsPerBar(m, unit)
  if (effectiveUnit(m, unit) === 'big') return accentsFromGroups(Array.from({ length: beats }, () => 1))
  const preset = groupPresets(m, unit).find((g) => g.groups)
  if (preset?.groups) return accentsFromGroups(preset.groups)
  if (isCompound(m)) return accentsFromGroups(Array.from({ length: m.num / 3 }, () => 3))
  return firstOnly(beats)
}

export type GroupParse =
  | { ok: true; groups: number[] }
  | { ok: false; error: 'empty' | 'format' | 'sum'; sum?: number }

/**
 * 강세 그룹 문자열 해석과 검증. "3+3+2", "3 + 2", "2,2,3"을 받는다.
 * 각 그룹은 1 이상의 정수, 합은 박 수와 같아야 한다.
 */
export function parseGroups(text: string, beats: number): GroupParse {
  const t = text.trim()
  if (!t) return { ok: false, error: 'empty' }
  const parts = t.split(/\s*[+,]\s*/)
  if (parts.some((x) => !/^\d+$/.test(x))) return { ok: false, error: 'format' }
  const groups = parts.map(Number)
  if (groups.some((g) => g < 1)) return { ok: false, error: 'format' }
  const sum = groups.reduce((a, b) => a + b, 0)
  if (sum !== beats) return { ok: false, error: 'sum', sum }
  return { ok: true, groups }
}

/** 박 수를 강세 배열 길이에 맞춘다 (저장값 복원용) */
export function fitAccents(levels: readonly AccentLevel[], beats: number, fallback: AccentLevel[]): AccentLevel[] {
  return levels.length === beats ? [...levels] : fallback
}
