/**
 * 패닝 위치 찾기: 계산 로직 (순수 함수)
 * 팬 값은 DAW처럼 -100(L100) ~ 0(C) ~ +100(R100) 정수로 다룬다.
 */
import { randomInt, uniform, type Rng } from '../../../lib/random'
import type { Difficulty } from '../../../quiz/types'

export const PAN_MIN = -100
export const PAN_MAX = 100

/** 난이도별 기본 인정 범위 (± 팬 값) */
export const PAN_TOLERANCE: Record<Difficulty, number> = { 1: 30, 2: 20, 3: 12, 4: 6, 5: 3 }

/** 정답 위치의 절댓값이 이 값보다 크면 가장자리 보정 */
export const EDGE_THRESHOLD = 70
export const EDGE_FACTOR = 1.25

/** 음량으로 위치를 추측하지 못하게 매 문제 바꾸는 범위 (±dB) */
export const LEVEL_JITTER_DB = 1.5

/** 이번 문제의 인정 범위. 가장자리(|target| > 70)에서 보정이 켜져 있으면 1.25배 */
export function panTolerance(difficulty: Difficulty, target: number, edgeBonus: boolean): number {
  const base = PAN_TOLERANCE[difficulty]
  return edgeBonus && Math.abs(target) > EDGE_THRESHOLD ? base * EDGE_FACTOR : base
}

export interface PanGrade {
  correct: boolean
  /** |오차| (팬 값) */
  error: number
  /** 부호 있는 오차. 답이 오른쪽이면 + */
  signedError: number
  tol: number
}

export function gradePan(target: number, guess: number, difficulty: Difficulty, edgeBonus: boolean): PanGrade {
  const tol = panTolerance(difficulty, target, edgeBonus)
  const signedError = guess - target
  return { correct: Math.abs(signedError) <= tol, error: Math.abs(signedError), signedError, tol }
}

/** 인정 범위 띠 [왼쪽, 오른쪽] (L100~R100 밖으로 넘치지 않게) */
export function panBand(target: number, tol: number): [number, number] {
  return [Math.max(PAN_MIN, target - tol), Math.min(PAN_MAX, target + tol)]
}

export function randomPan(rng: Rng): number {
  return randomInt(rng, PAN_MIN, PAN_MAX)
}

export function randomLevelJitter(rng: Rng): number {
  return uniform(rng, -LEVEL_JITTER_DB, LEVEL_JITTER_DB)
}

/** 바 위치(0~1) → 팬 값(정수) */
export function ratioToPan(r: number): number {
  const c = Math.min(1, Math.max(0, r))
  return Math.round(c * (PAN_MAX - PAN_MIN) + PAN_MIN)
}

/** 팬 값 → 바 위치(0~1) */
export function panToRatio(p: number): number {
  return (Math.min(PAN_MAX, Math.max(PAN_MIN, p)) - PAN_MIN) / (PAN_MAX - PAN_MIN)
}

/** 바 위치를 정수 팬 값 칸에 맞춘다 */
export function snapPanRatio(r: number): number {
  return panToRatio(ratioToPan(r))
}

/** 팬 값 → StereoPannerNode의 pan(-1~1) */
export function panToAudio(p: number): number {
  return Math.min(1, Math.max(-1, p / 100))
}

/** DAW식 표기: L37 / C / R82 */
export function formatPan(p: number): string {
  const v = Math.round(p)
  if (v === 0) return 'C'
  return v < 0 ? `L${-v}` : `R${v}`
}

/** 인정 범위 표기 (1.25배 보정 시 소수가 나올 수 있다: 3 × 1.25 = 3.75) */
export function formatTolerance(tol: number): string {
  return Number.isInteger(tol) ? String(tol) : tol.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
