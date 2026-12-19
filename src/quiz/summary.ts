import { creditOf, type Grade } from './types'

export interface SetSummary {
  /** 완전히 맞힌 문제 수 */
  correct: number
  /** 점수 합계. 부분 점수가 없으면 correct와 같다 */
  score: number
  total: number
  accuracy: number
  meanError: number
  bestStreak: number
  /** 반응 시간을 잰 툴만 (ms) */
  meanTime?: number
}

export function summarize(results: readonly Grade[]): SetSummary {
  const total = results.length
  const correct = results.filter((r) => r.correct).length
  const score = results.reduce((s, r) => s + creditOf(r), 0)
  const meanError = total ? results.reduce((s, r) => s + Math.abs(r.error), 0) / total : 0
  let streak = 0
  let bestStreak = 0
  for (const r of results) {
    streak = r.correct ? streak + 1 : 0
    bestStreak = Math.max(bestStreak, streak)
  }
  const timed = results.filter((r) => r.time !== undefined)
  const base = { correct, score, total, accuracy: total ? score / total : 0, meanError, bestStreak }
  if (!timed.length) return base
  return { ...base, meanTime: timed.reduce((s, r) => s + (r.time ?? 0), 0) / timed.length }
}

/** 점수 표시. 부분 점수 툴은 소수 한 자리 */
export function formatScore(score: number, partial: boolean | undefined): string {
  return partial ? (Math.round(score * 10) / 10).toFixed(1) : String(score)
}

/** ms → 초, 소수 첫째 자리 */
export function formatSeconds(ms: number): string {
  return (Math.round(ms / 100) / 10).toFixed(1)
}

export function currentStreak(results: readonly Grade[]): number {
  let n = 0
  for (let i = results.length - 1; i >= 0 && results[i].correct; i--) n++
  return n
}
