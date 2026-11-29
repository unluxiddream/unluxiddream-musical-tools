import { clampTempo, type Clamped } from './tempo'

export const TAP_MAX_INTERVALS = 8
export const TAP_RESET_MS = 2000

export type TapState = readonly number[]

export interface TapResult {
  state: TapState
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

export function scaleTempo(display: number, factor: 2 | 0.5): Clamped {
  return clampTempo(display * factor)
}
