import { useSyncExternalStore } from 'react'
import { getSettings, updateSettings } from '../lib/settings'
import { ensureAudio } from './engine'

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

export function openSafetyNotice(): void {
  open = true
  emit()
}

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
