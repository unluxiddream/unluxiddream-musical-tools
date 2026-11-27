/**
 * 사인파 주파수 찾기: 계산 로직 (순수 함수, UI·오디오와 분리해서 테스트한다)
 */
import type { Rng } from '../../../lib/random'
import type { Difficulty } from '../../../quiz/types'

export const F_MIN = 20
export const F_MAX = 20000
const LOG_SPAN = Math.log(F_MAX / F_MIN) // 20Hz~20kHz = 1000배 ≈ 9.97 옥타브

/** 출제 범위: 모든 난이도에서 20Hz~20kHz 전체 */
export const QUESTION_RANGE = { lo: F_MIN, hi: F_MAX } as const

export interface FrequencyLevel {
  /** 정답 인정 범위 (± 옥타브) */
  tol: number
}

/** 난이도는 인정 범위로만 조정한다 */
export const LEVELS: Record<Difficulty, FrequencyLevel> = {
  1: { tol: 1 },
  2: { tol: 2 / 3 },
  3: { tol: 1 / 2 },
  4: { tol: 1 / 3 },
  5: { tol: 1 / 6 },
}

/** 주파수(Hz) → 로그 축 위치(0~1). 범위 밖은 양 끝으로 자른다. */
export function freqToRatio(f: number): number {
  if (!(f > 0)) return 0
  const r = Math.log(f / F_MIN) / LOG_SPAN
  return Math.min(1, Math.max(0, r))
}

/** 로그 축 위치(0~1) → 주파수(Hz) */
export function ratioToFreq(r: number): number {
  const c = Math.min(1, Math.max(0, r))
  return F_MIN * Math.exp(c * LOG_SPAN)
}

/** [lo, hi]에서 로그 기준으로 균등한 랜덤 주파수. 옥타브마다 같은 확률이 된다. */
export function randomLogFrequency(lo: number, hi: number, rng: Rng): number {
  return Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * rng())
}

/** 부호 있는 옥타브 오차. 답이 높으면 +, 낮으면 - */
export function octaveError(guess: number, target: number): number {
  return Math.log2(guess / target)
}

export function octavesToCents(oct: number): number {
  return oct * 1200
}

/** 인정 범위의 Hz 경계. 20Hz~20kHz 안으로 자른다. */
export function toleranceBand(target: number, tolOct: number): [number, number] {
  return [Math.max(F_MIN, target * 2 ** -tolOct), Math.min(F_MAX, target * 2 ** tolOct)]
}

export interface FrequencyQuestion {
  frequency: number
}

export interface FrequencyGrade {
  correct: boolean
  /** |옥타브 오차| (결과 요약의 평균 오차에 쓰인다) */
  error: number
  octaves: number
  cents: number
  hz: number
  tol: number
}

// 부동소수점 오차로 경계값이 오답이 되지 않도록 아주 작은 여유를 준다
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

/** 화면 표기: 999 Hz / 1.23 kHz / 12.3 kHz / 20 kHz */
export function formatHz(f: number): string {
  if (f < 1000) return `${Math.round(f)} Hz`
  if (f < 10000) return `${(f / 1000).toFixed(2)} kHz`
  if (f >= 19950) return '20 kHz'
  return `${(f / 1000).toFixed(1)} kHz`
}

/** 눈금용 짧은 표기: 20, 500, 1k, 20k */
export function formatTick(f: number): string {
  return f >= 1000 ? `${f / 1000}k` : String(f)
}

/** 부호 붙인 숫자 (+0.42 / −0.42). 마이너스는 폭이 맞는 U+2212를 쓴다. */
export function signed(n: number, digits: number): string {
  const v = Number(n.toFixed(digits))
  if (v === 0) return (0).toFixed(digits)
  return `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`
}

/** 인정 범위(옥타브)를 센트 정수로: 1 oct → 1200, 1/6 oct → 200 */
export function toleranceCents(tolOct: number): number {
  return Math.round(octavesToCents(tolOct))
}

export const MAJOR_TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000] as const
export const MINOR_TICKS = [
  30, 40, 60, 70, 80, 90, 300, 400, 600, 700, 800, 900, 3000, 4000, 6000, 7000, 8000, 9000,
] as const
