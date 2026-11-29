import type { Grade } from './types'

export interface SetSummary {
  correct: number
  total: number
  accuracy: number
  meanError: number
  bestStreak: number
}

export function summarize(results: readonly Grade[]): SetSummary {
  const total = results.length
  const correct = results.filter((r) => r.correct).length
  const meanError = total ? results.reduce((s, r) => s + Math.abs(r.error), 0) / total : 0
  let streak = 0
  let bestStreak = 0
  for (const r of results) {
    streak = r.correct ? streak + 1 : 0
    bestStreak = Math.max(bestStreak, streak)
  }
  return { correct, total, accuracy: total ? correct / total : 0, meanError, bestStreak }
}

export function currentStreak(results: readonly Grade[]): number {
  let n = 0
  for (let i = results.length - 1; i >= 0 && results[i].correct; i--) n++
  return n
}
