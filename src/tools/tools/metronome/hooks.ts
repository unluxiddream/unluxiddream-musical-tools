/**
 * 메트로놈 모드(일반, 폴리리듬)가 함께 쓰는 훅과 상수
 */
import { lazy, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { fmt, useStrings } from '../../../i18n'
import { readJSON, writeJSON } from '../../../lib/storage'
import type { FlashMode } from './logic/settings'
import { scaleTempo, tap, type TapState } from './logic/tap'
import { TEMPO_MAX, TEMPO_MIN } from './logic/tempo'

/** 일반 모드 설정. 템포와 기준 음표는 폴리리듬 모드와 공유한다 (폴리리듬이 이 값에 써 넣는다) */
export const SETTINGS_KEY = 'metronome:settings'
export const UI_KEY = 'metronome:ui'

/** 개발 모드에서만 불러온다. 배포 빌드에서는 이 import 자체가 빠진다 */
export const TimingDebug = import.meta.env.DEV ? lazy(() => import('./components/TimingDebug')) : null

/** 템포 표 펼침 상태 (모드 공통) */
export function useGridOpen() {
  const [open, setOpen] = useState(() => readJSON<{ gridOpen?: unknown }>(UI_KEY, {}).gridOpen === true)
  useEffect(() => {
    writeJSON(UI_KEY, { gridOpen: open })
  }, [open])
  return [open, setOpen] as const
}

const REDUCED = '(prefers-reduced-motion: reduce)'

/** 기기의 "동작 줄이기" 설정 */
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

/** 화면의 안내 줄: 5초 뒤에 지운다 */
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

/** 깜빡임: 최대 불투명도, 사라지는 시간, 최소 간격(1초에 3번 이하) */
const FLASH_OPACITY = 0.15
const FLASH_MS = 150
const FLASH_MIN_GAP_MS = 334

/** 화면 전체 깜빡임. flash(cut)를 박마다 부른다. cut 0 = 첫 박 */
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

/** 단축키를 받지 않는 곳: 글자 입력, 선택, 슬라이더, 라디오, 체크박스, 모달 안 */
function ignoreShortcut(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return Boolean(target.closest('input, textarea, select, [role="radio"], [role="slider"], [role="dialog"]'))
}

interface ShortcutHandlers {
  toggle: () => void
  /** 템포를 d만큼 (±1, ±10) */
  step: (d: number) => void
  tap: () => void
}

/** 단축키: Space 재생/정지, →↑ +1, ←↓ −1 (Shift는 10씩), T 탭 */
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
      // 화면의 −(왼쪽), +(오른쪽)와 같은 방향인 ←/→, 그리고 ↑/↓ 둘 다 받는다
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
    // 버튼에 포커스가 있을 때 Space를 떼면 버튼이 눌리므로 막는다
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

/** 탭 템포, ×2, ÷2. setTempo는 화면 숫자를 받아 각 모드의 규칙대로 적용한다 */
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
