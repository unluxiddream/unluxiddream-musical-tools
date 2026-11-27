import { useSyncExternalStore } from 'react'
import { isLang, type Lang } from '../i18n/langs'
import { readJSON, writeJSON } from './storage'

export type Theme = 'light' | 'dark'

export interface Settings {
  theme: Theme
  /** 마스터 볼륨 0~1 (슬라이더 위치. 실제 이득은 audio/engine에서 dB 곡선으로 변환) */
  volume: number
  muted: boolean
  /** 패닝 훈련: |정답| > 70일 때 인정 범위 ×1.25 */
  panEdgeBonus: boolean
  /** 첫 재생 안전 안내를 이미 봤는지 */
  safetyNoticeSeen: boolean
  /** 사용자가 언어 메뉴에서 직접 고른 언어. 없으면 브라우저 언어를 따른다. */
  lang: Lang | null
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  volume: 0.7,
  muted: false,
  panEdgeBonus: true,
  safetyNoticeSeen: false,
  lang: null,
}

const KEY = 'settings'

function sanitize(raw: unknown): Settings {
  const s = { ...DEFAULT_SETTINGS }
  if (raw && typeof raw === 'object') {
    const r = raw as Partial<Record<keyof Settings, unknown>>
    if (r.theme === 'light' || r.theme === 'dark') s.theme = r.theme
    if (typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1) s.volume = r.volume
    if (typeof r.muted === 'boolean') s.muted = r.muted
    if (typeof r.panEdgeBonus === 'boolean') s.panEdgeBonus = r.panEdgeBonus
    if (typeof r.safetyNoticeSeen === 'boolean') s.safetyNoticeSeen = r.safetyNoticeSeen
    if (isLang(r.lang)) s.lang = r.lang
  }
  return s
}

let state: Settings = sanitize(readJSON<unknown>(KEY, null))
const listeners = new Set<() => void>()

export function getSettings(): Settings {
  return state
}

export function updateSettings(patch: Partial<Settings>): void {
  state = { ...state, ...patch }
  writeJSON(KEY, state)
  listeners.forEach((l) => l())
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings)
}
