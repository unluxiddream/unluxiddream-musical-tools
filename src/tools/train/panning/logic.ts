import { randomInt, uniform, type Rng } from '../../../lib/random'
import type { Difficulty } from '../../../quiz/types'

export const PAN_MIN = -100
export const PAN_MAX = 100

export const PAN_TOLERANCE: Record<Difficulty, number> = { 1: 30, 2: 20, 3: 12, 4: 6, 5: 3 }

export const EDGE_THRESHOLD = 70
export const EDGE_FACTOR = 1.25

export const LEVEL_JITTER_DB = 1.5

export function panTolerance(difficulty: Difficulty, target: number, edgeBonus: boolean): number {
  const base = PAN_TOLERANCE[difficulty]
  return edgeBonus && Math.abs(target) > EDGE_THRESHOLD ? base * EDGE_FACTOR : base
}

export interface PanGrade {
  correct: boolean
  error: number
  signedError: number
  tol: number
}

export function gradePan(target: number, guess: number, difficulty: Difficulty, edgeBonus: boolean): PanGrade {
  const tol = panTolerance(difficulty, target, edgeBonus)
  const signedError = guess - target
  return { correct: Math.abs(signedError) <= tol, error: Math.abs(signedError), signedError, tol }
}

export function panBand(target: number, tol: number): [number, number] {
  return [Math.max(PAN_MIN, target - tol), Math.min(PAN_MAX, target + tol)]
}

export function randomPan(rng: Rng): number {
  return randomInt(rng, PAN_MIN, PAN_MAX)
}

export function randomLevelJitter(rng: Rng): number {
  return uniform(rng, -LEVEL_JITTER_DB, LEVEL_JITTER_DB)
}

export function ratioToPan(r: number): number {
  const c = Math.min(1, Math.max(0, r))
  return Math.round(c * (PAN_MAX - PAN_MIN) + PAN_MIN)
}

export function panToRatio(p: number): number {
  return (Math.min(PAN_MAX, Math.max(PAN_MIN, p)) - PAN_MIN) / (PAN_MAX - PAN_MIN)
}

export function snapPanRatio(r: number): number {
  return panToRatio(ratioToPan(r))
}

export function panToAudio(p: number): number {
  return Math.min(1, Math.max(-1, p / 100))
}

export function formatPan(p: number): string {
  const v = Math.round(p)
  if (v === 0) return 'C'
  return v < 0 ? `L${-v}` : `R${v}`
}

export function formatTolerance(tol: number): string {
  return Number.isInteger(tol) ? String(tol) : tol.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
