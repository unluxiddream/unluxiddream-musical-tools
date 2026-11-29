import type { InputEvent } from './find'

/**
 * 찾기 모드 입력 상태. 순서와 반복 횟수를 기억한다 (묶음 안 으뜸음 우선순위에 씀).
 * - MIDI: 치는 음마다 하나씩 쌓인다 (멜로디를 치면 그대로 누적)
 * - 화면 건반: 같은 건반을 다시 누르면 꺼진다 (코드 판별기와 같은 누적 방식)
 * - 텍스트: 입력한 음들로 바꾼다
 */
export type InputAction =
  | { type: 'midi'; midi: number }
  | { type: 'toggle'; midi: number }
  | { type: 'text'; events: readonly InputEvent[] }
  | { type: 'reset' }

export const MAX_EVENTS = 256

export function inputReducer(state: readonly InputEvent[], action: InputAction): InputEvent[] {
  switch (action.type) {
    case 'midi': {
      const next = [...state, { midi: action.midi }]
      return next.length > MAX_EVENTS ? next.slice(next.length - MAX_EVENTS) : next
    }
    case 'toggle':
      return state.some((e) => e.midi === action.midi) ? state.filter((e) => e.midi !== action.midi) : [...state, { midi: action.midi }]
    case 'text':
      return [...action.events]
    case 'reset':
      return []
  }
}
