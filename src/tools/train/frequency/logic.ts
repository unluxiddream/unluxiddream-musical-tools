import type { Rng } from '../../../lib/random'
import type { Difficulty } from '../../../quiz/types'

export const F_MIN = 20
export const F_MAX = 20000
const LOG_SPAN = Math.log(F_MAX / F_MIN)

export const QUESTION_RANGE = { lo: F_MIN, hi: F_MAX } as const

export interface FrequencyLevel {
  tol: number
}

export const LEVELS: Record<Difficulty, FrequencyLevel> = {
  1: { tol: 1 },
  2: { tol: 2 / 3 },
  3: { tol: 1 / 2 },
  4: { tol: 1 / 3 },
  5: { tol: 1 / 6 },
}

export function freqToRatio(f: number): number {
  if (!(f > 0)) return 0
  const r = Math.log(f / F_MIN) / LOG_SPAN
  return Math.min(1, Math.max(0, r))
}

export function ratioToFreq(r: number): number {
  const c = Math.min(1, Math.max(0, r))
  return F_MIN * Math.exp(c * LOG_SPAN)
}

export function randomLogFrequency(lo: number, hi: number, rng: Rng): number {
  return Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * rng())
}

export function octaveError(guess: number, target: number): number {
  return Math.log2(guess / target)
}

export function octavesToCents(oct: number): number {
  return oct * 1200
}

export function toleranceBand(target: number, tolOct: number): [number, number] {
  return [Math.max(F_MIN, target * 2 ** -tolOct), Math.min(F_MAX, target * 2 ** tolOct)]
}

export interface FrequencyQuestion {
  frequency: number
}

export interface FrequencyGrade {
  correct: boolean
  error: number
  octaves: number
  cents: number
  hz: number
  tol: number
}

const EPS = 1e-9

export function gradeFrequency(target: number, guess: number, tolOct: number): FrequencyGrade {
  const octaves = octaveError(guess, target)
  return {
    correct: Math.abs(octaves) <= tolOct + EPS,
    error: Math.abs(octaves),
    octaves,
    cents: octavesToCents(octaves),
    hz: guess - target,
    tol: tolOct,
  }
}

export function formatHz(f: number): string {
  if (f < 1000) return `${Math.round(f)} Hz`
  if (f < 10000) return `${(f / 1000).toFixed(2)} kHz`
  if (f >= 19950) return '20 kHz'
  return `${(f / 1000).toFixed(1)} kHz`
}

export function formatTick(f: number): string {
  return f >= 1000 ? `${f / 1000}k` : String(f)
}

export function signed(n: number, digits: number): string {
  const v = Number(n.toFixed(digits))
  if (v === 0) return (0).toFixed(digits)
  return `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`
}

export function toleranceCents(tolOct: number): number {
  return Math.round(octavesToCents(tolOct))
}

export const MAJOR_TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000] as const
export const MINOR_TICKS = [
  30, 40, 60, 70, 80, 90, 300, 400, 600, 700, 800, 900, 3000, 4000, 6000, 7000, 8000, 9000,
] as const
