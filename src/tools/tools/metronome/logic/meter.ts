import type { NoteValue } from './tempo'

export type Denominator = 2 | 4 | 8 | 16
export const DENOMINATORS: readonly Denominator[] = [2, 4, 8, 16]
export const NUMERATOR_MIN = 1
export const NUMERATOR_MAX = 16

export interface Meter {
  num: number
  den: Denominator
}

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

export function isCompound(m: Meter): boolean {
  return (m.den === 8 || m.den === 16) && m.num >= 6 && m.num % 3 === 0
}

export type ClickUnit = 'big' | 'unit'

export function effectiveUnit(m: Meter, unit: ClickUnit): ClickUnit {
  return isCompound(m) ? unit : 'unit'
}

export function beatsPerBar(m: Meter, unit: ClickUnit): number {
  return effectiveUnit(m, unit) === 'big' ? m.num / 3 : m.num
}

export function beatQuarters(m: Meter, unit: ClickUnit): number {
  const note = 4 / m.den
  return effectiveUnit(m, unit) === 'big' ? note * 3 : note
}

const UNIT_NOTE: Record<Denominator, NoteValue> = { 2: 'half', 4: 'quarter', 8: 'eighth', 16: 'sixteenth' }
const BIG_NOTE: Partial<Record<Denominator, NoteValue>> = { 8: 'quarter.', 16: 'eighth.' }

export function defaultReference(m: Meter, unit: ClickUnit): NoteValue {
  if (effectiveUnit(m, unit) === 'big') return BIG_NOTE[m.den] ?? UNIT_NOTE[m.den]
  return UNIT_NOTE[m.den]
}

export type AccentLevel = 'strong' | 'medium' | 'weak' | 'mute'
export const ACCENT_LEVELS: readonly AccentLevel[] = ['strong', 'medium', 'weak', 'mute']

export function isAccentLevel(v: unknown): v is AccentLevel {
  return v === 'strong' || v === 'medium' || v === 'weak' || v === 'mute'
}

export function nextLevel(l: AccentLevel): AccentLevel {
  return ACCENT_LEVELS[(ACCENT_LEVELS.indexOf(l) + 1) % ACCENT_LEVELS.length]
}

export function accentsFromGroups(groups: readonly number[]): AccentLevel[] {
  const out: AccentLevel[] = []
  for (const g of groups) for (let i = 0; i < g; i++) out.push(i === 0 ? (out.length === 0 ? 'strong' : 'medium') : 'weak')
  return out
}

export function firstOnly(beats: number): AccentLevel[] {
  return accentsFromGroups([beats])
}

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

export function groupPresets(m: Meter, unit: ClickUnit): readonly GroupPreset[] {
  if (effectiveUnit(m, unit) === 'big') return []
  return PRESETS[`${m.num}/${m.den}`] ?? []
}

export function acceptsGroups(m: Meter, unit: ClickUnit): boolean {
  return effectiveUnit(m, unit) === 'unit'
}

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

export function fitAccents(levels: readonly AccentLevel[], beats: number, fallback: AccentLevel[]): AccentLevel[] {
  return levels.length === beats ? [...levels] : fallback
}
