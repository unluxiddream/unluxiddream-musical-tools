import { useSyncExternalStore } from 'react'
import type { OctaveNaming } from '../music/pitch'
import { DEFAULT_STYLE, STYLE_OPTIONS, type NameStyle } from '../tools/tools/chord-finder/logic/naming'
import type { Notation } from '../tools/tools/chord-finder/logic/rank'
import { sanitizeChordSettings } from '../tools/tools/chord-finder/logic/settings'
import { readJSON, writeJSON } from './storage'

/**
 * 음 표기 관련 공통 설정. 코드 판별기, 스케일·모드 찾기, 주파수 ↔ 음이름 변환이 같이 쓴다.
 * 예전에는 코드 판별기(chord-finder:settings)와 주파수 변환(freq-note:settings)에 따로 있었으므로
 * 새 저장값이 없을 때 한 번 옮겨 온다.
 */
export interface NotationSettings {
  /** 옥타브 이름 기준 (가온 도 = C4 / C3) */
  naming: OctaveNaming
  /** 독일식 음이름 (B = B♭, H = B) */
  german: boolean
  /** 계이름을 이동도로 해석 */
  movable: boolean
  /** 코드 이름 표기 스타일 */
  style: NameStyle
  /** 로마숫자 표기 (클래식 / 재즈) */
  notation: Notation
}

export const NOTATION_KEY = 'notation'
const LEGACY_CHORD_KEY = 'chord-finder:settings'
const LEGACY_FREQ_KEY = 'freq-note:settings'

export const DEFAULT_NOTATION: NotationSettings = {
  naming: 'scientific',
  german: false,
  movable: false,
  style: DEFAULT_STYLE,
  notation: 'classical',
}

export function sanitizeNotation(raw: unknown): NotationSettings {
  const d = DEFAULT_NOTATION
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof NotationSettings, unknown>>
  const st = (r.style ?? {}) as Partial<Record<keyof NameStyle, unknown>>
  const pick = <K extends keyof typeof STYLE_OPTIONS>(k: K): NameStyle[K] =>
    (STYLE_OPTIONS[k] as readonly unknown[]).includes(st[k]) ? (st[k] as NameStyle[K]) : DEFAULT_STYLE[k]
  return {
    naming: r.naming === 'yamaha' ? 'yamaha' : 'scientific',
    german: typeof r.german === 'boolean' ? r.german : d.german,
    movable: typeof r.movable === 'boolean' ? r.movable : d.movable,
    style: { maj7: pick('maj7'), minor: pick('minor'), halfDim: pick('halfDim'), dim: pick('dim'), aug: pick('aug') },
    notation: r.notation === 'jazz' ? 'jazz' : 'classical',
  }
}

/**
 * 저장값을 정한다. 새 저장값이 있으면 그것을, 없으면 예전 코드 판별기 설정을,
 * 그것도 없으면 예전 주파수 변환의 옥타브 표기를 옮겨 온다.
 */
export function resolveNotation(current: unknown, legacyChord: unknown, legacyFreq: unknown): { value: NotationSettings; migrated: boolean } {
  if (current && typeof current === 'object') return { value: sanitizeNotation(current), migrated: false }
  if (legacyChord && typeof legacyChord === 'object') {
    const c = sanitizeChordSettings(legacyChord)
    return {
      value: { naming: c.naming, german: c.german, movable: c.movable, style: c.style, notation: c.notation },
      migrated: true,
    }
  }
  if (legacyFreq && typeof legacyFreq === 'object') {
    const naming = (legacyFreq as { naming?: unknown }).naming === 'yamaha' ? 'yamaha' : 'scientific'
    return { value: { ...DEFAULT_NOTATION, naming }, migrated: true }
  }
  return { value: DEFAULT_NOTATION, migrated: false }
}

function load(): NotationSettings {
  const r = resolveNotation(readJSON<unknown>(NOTATION_KEY, null), readJSON<unknown>(LEGACY_CHORD_KEY, null), readJSON<unknown>(LEGACY_FREQ_KEY, null))
  if (r.migrated) writeJSON(NOTATION_KEY, r.value)
  return r.value
}

let state: NotationSettings | null = null
const listeners = new Set<() => void>()

export function getNotation(): NotationSettings {
  state ??= load()
  return state
}

export function updateNotation(patch: Partial<NotationSettings>): void {
  state = { ...getNotation(), ...patch }
  writeJSON(NOTATION_KEY, state)
  listeners.forEach((l) => l())
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useNotation(): NotationSettings {
  return useSyncExternalStore(subscribe, getNotation, getNotation)
}

export const NOTATION_FIELDS: readonly (keyof NotationSettings)[] = ['naming', 'german', 'movable', 'style', 'notation']
