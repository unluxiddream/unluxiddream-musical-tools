/**
 * 탭 템포 (순수 함수, 테스트 대상)
 *
 * 최근 탭 최대 8개 간격의 평균으로 계산한다. 마지막 탭 후 2초가 지나면 새로 시작한다.
 * 결과는 화면 숫자(기준 음표 단위)이며, 정수로 반올림하고 20~300으로 맞춘다.
 */
import { clampTempo, type Clamped } from './tempo'

export const TAP_MAX_INTERVALS = 8
export const TAP_RESET_MS = 2000

/** 탭 시각 목록(ms). 가장 오래된 것이 앞 */
export type TapState = readonly number[]

export interface TapResult {
  state: TapState
  /** 탭이 2번 이상이면 계산된 템포 */
  tempo: Clamped | null
}

export function tap(state: TapState, now: number): TapResult {
  const last = state[state.length - 1]
  const base = last !== undefined && now - last <= TAP_RESET_MS && now > last ? state : []
  const next = [...base, now].slice(-(TAP_MAX_INTERVALS + 1))
  if (next.length < 2) return { state: next, tempo: null }
  const avg = (next[next.length - 1] - next[0]) / (next.length - 1)
  return { state: next, tempo: clampTempo(Math.round(60000 / avg)) }
}

/** ×2, ÷2 (빠른 곡을 반으로 두드렸거나, 느린 곡을 두 배로 두드렸을 때) */
export function scaleTempo(display: number, factor: 2 | 0.5): Clamped {
  return clampTempo(display * factor)
}
