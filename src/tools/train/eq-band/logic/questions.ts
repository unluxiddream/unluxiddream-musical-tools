import { randomInt, type Rng } from '../../../../lib/random'
import type { Difficulty, Grade } from '../../../../quiz/types'
import { octavesToCents } from '../../frequency/logic'

/** 출제 범위 겸 그래프 표시 범위 (Hz). 노트북 스피커, 저가 이어폰에서도 들리는 범위 */
export const F_LO = 100
export const F_HI = 10000
const LOG_SPAN = Math.log(F_HI / F_LO)

export interface EqLevel {
  /** 컷도 내는지 (부스트/컷 반반) */
  cuts: boolean
  /** 게인 크기 (dB, 정수, 양 끝 포함) */
  gainMin: number
  gainMax: number
  /** 부스트 Q */
  q: number
  /** 컷 Q. 컷은 좁으면 거의 들리지 않으므로 넓게 */
  cutQ: number
  /** 정답 인정 범위 (옥타브, ±). 사인파 주파수 찾기와 같다 */
  tol: number
}

export const LEVELS: Record<Difficulty, EqLevel> = {
  1: { cuts: false, gainMin: 12, gainMax: 12, q: 1, cutQ: 1, tol: 1 },
  2: { cuts: false, gainMin: 12, gainMax: 12, q: 1.4, cutQ: 1.4, tol: 2 / 3 },
  3: { cuts: false, gainMin: 6, gainMax: 12, q: 2, cutQ: 2, tol: 1 / 2 },
  4: { cuts: true, gainMin: 6, gainMax: 12, q: 2, cutQ: 1, tol: 1 / 3 },
  5: { cuts: true, gainMin: 6, gainMax: 12, q: 2.8, cutQ: 1.4, tol: 1 / 6 },
}

export interface EqQuestion {
  id: number
  freq: number
  /** 양수 부스트, 음수 컷 */
  gainDb: number
  q: number
  difficulty: Difficulty
}

export interface EqAnswer {
  freq: number
  boost: boolean
  /** 문제를 낸 때부터 제출까지 (ms) */
  time: number
}

export interface EqGrade extends Grade {
  /** 고른 주파수 - 정답 (옥타브, 부호 있음) */
  octaves: number
  /** 부스트/컷을 맞혔는지 */
  signOk: boolean
  tol: number
  time: number
}

/** 그래프 가로 위치 (0~1) ↔ 주파수 */
export function freqToX(f: number): number {
  return Math.min(1, Math.max(0, Math.log(f / F_LO) / LOG_SPAN))
}

export function xToFreq(x: number): number {
  return F_LO * Math.exp(Math.min(1, Math.max(0, x)) * LOG_SPAN)
}

let seq = 0

export function makeQuestion(difficulty: Difficulty, rng: Rng): EqQuestion {
  const lv = LEVELS[difficulty]
  const freq = xToFreq(rng())
  const size = randomInt(rng, lv.gainMin, lv.gainMax)
  const boost = !lv.cuts || rng() < 0.5
  return { id: ++seq, freq, gainDb: boost ? size : -size, q: boost ? lv.q : lv.cutQ, difficulty }
}

const EPS = 1e-9

/**
 * 채점
 * - 인정 범위 안: 1점. 인정 범위의 2배까지: 거리에 따라 1 → 0. 그보다 멀면 0
 * - 부스트/컷을 틀리면 주파수와 상관없이 0점
 * - 오차는 옥타브 (기록과 결과에는 cent로 보여 준다)
 */
export function gradeEq(q: EqQuestion, a: EqAnswer): EqGrade {
  const lv = LEVELS[q.difficulty]
  const octaves = Math.log2(a.freq / q.freq)
  const e = Math.abs(octaves)
  const signOk = a.boost === q.gainDb > 0
  const near = e <= lv.tol + EPS ? 1 : e >= 2 * lv.tol ? 0 : 1 - (e - lv.tol) / lv.tol
  const credit = signOk ? near : 0
  return { correct: signOk && near === 1, error: e, credit, octaves, signOk, tol: lv.tol, time: a.time }
}

export const toleranceCents = (tolOct: number) => Math.round(octavesToCents(tolOct))
