import { lazy, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { fmt, useStrings } from '../../../i18n'
import { readJSON, writeJSON } from '../../../lib/storage'
import type { FlashMode } from './logic/settings'
import { scaleTempo, tap, type TapState } from './logic/tap'
import { TEMPO_MAX, TEMPO_MIN } from './logic/tempo'

export const SETTINGS_KEY = 'metronome:settings'
export const UI_KEY = 'metronome:ui'

export const TimingDebug = import.meta.env.DEV ? lazy(() => import('./components/TimingDebug')) : null

export function useGridOpen() {
  const [open, setOpen] = useState(() => readJSON<{ gridOpen?: unknown }>(UI_KEY, {}).gridOpen === true)
  useEffect(() => {
    writeJSON(UI_KEY, { gridOpen: open })
  }, [open])
  return [open, setOpen] as const
}

const REDUCED = '(prefers-reduced-motion: reduce)'

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(REDUCED)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  )
}

export function useMessage() {
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null)
  useEffect(() => {
    if (!message) return
    const id = window.setTimeout(() => setMessage(null), 5000)
    return () => window.clearTimeout(id)
  }, [message])
  const say = (text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 }))
  return { message, say }
}

const FLASH_OPACITY = 0.15
const FLASH_MS = 150
const FLASH_MIN_GAP_MS = 334

export function useFlash(
  mode: FlashMode,
  reducedMotion: boolean,
): { ref: RefObject<HTMLDivElement | null>; flash: (cut: number) => void } {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef(0)
  const flash = (cut: number) => {
    if (reducedMotion || mode === 'off') return
    if (mode === 'first' && cut !== 0) return
    const now = performance.now()
    if (now - last.current < FLASH_MIN_GAP_MS) return
    last.current = now
    ref.current?.animate([{ opacity: FLASH_OPACITY }, { opacity: 0 }], { duration: FLASH_MS, easing: 'ease-out' })
  }
  return { ref, flash }
}

function ignoreShortcut(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return Boolean(target.closest('input, textarea, select, [role="radio"], [role="slider"], [role="dialog"]'))
}

interface ShortcutHandlers {
  toggle: () => void
  step: (d: number) => void
  tap: () => void
}

export function useShortcuts(handlers: ShortcutHandlers) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })
  useEffect(() => {
    let spaceHandled = false
    const handle = (e: KeyboardEvent): boolean => {
      if (e.ctrlKey || e.metaKey || e.altKey || ignoreShortcut(e.target)) return false
      if (e.key === ' ') {
        if (!e.repeat) ref.current.toggle()
        return true
      }
      const dir =
        e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0
      if (dir) {
        ref.current.step(dir * (e.shiftKey ? 10 : 1))
        return true
      }
      if ((e.key === 't' || e.key === 'T') && !e.repeat) {
        ref.current.tap()
        return true
      }
      return false
    }
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if (handle(e)) {
        e.preventDefault()
        if (e.key === ' ') spaceHandled = true
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ' && spaceHandled) {
        spaceHandled = false
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
}

export function useTempoActions(shown: number, setTempo: (display: number) => void, say: (msg: string) => void) {
  const t = useStrings().metronome
  const tapRef = useRef<TapState>([])
  const clampedMsg = (value: number) => say(fmt(t.tempo.clamped, { min: TEMPO_MIN, max: TEMPO_MAX, value }))
  return {
    onTap: () => {
      const r = tap(tapRef.current, performance.now())
      tapRef.current = r.state
      if (!r.tempo) return
      setTempo(r.tempo.value)
      if (r.tempo.clamped) clampedMsg(r.tempo.value)
    },
    onScale: (factor: 2 | 0.5) => {
      const r = scaleTempo(shown, factor)
      setTempo(r.value)
      if (r.clamped) clampedMsg(r.value)
    },
  }
}
