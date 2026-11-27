import { useSyncExternalStore } from 'react'
import { getSettings, updateSettings } from '../lib/settings'
import { ensureAudio } from './engine'

/**
 * 처음 소리를 낼 때 안전 안내 모달을 한 번 보여 주는 관문.
 *
 *   const ok = await requestAudio()   // 클릭 핸들러 안에서 호출
 *   if (ok) playVoice(...)
 *
 * 안내를 이미 봤다면 바로 AudioContext를 깨우고 true를 돌려준다.
 * 아직이라면 모달을 열고, 사용자가 확인을 누르는 순간(그 클릭도 사용자 동작이므로) 컨텍스트를 깨운다.
 */
let open = false
let waiting: ((ok: boolean) => void)[] = []
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function requestAudio(): Promise<boolean> {
  if (getSettings().safetyNoticeSeen) {
    ensureAudio()
    return Promise.resolve(true)
  }
  open = true
  emit()
  return new Promise((resolve) => waiting.push(resolve))
}

/** 모달의 확인 버튼(또는 Esc)에서 호출 */
export function acknowledgeSafety(): void {
  updateSettings({ safetyNoticeSeen: true })
  ensureAudio()
  open = false
  const w = waiting
  waiting = []
  w.forEach((r) => r(true))
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSafetyModalOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open, () => false)
}
