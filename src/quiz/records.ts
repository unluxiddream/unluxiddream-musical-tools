import { readJSON, writeJSON } from '../lib/storage'
import type { Difficulty } from './types'

export interface SetRecord {
  correct: number
  /** 부분 점수 툴만: 점수 합계 */
  score?: number
  total: number
  meanError: number
  /** 평균 반응 시간 (ms). 재는 툴만 */
  meanTime?: number
  date: number
}

export interface DifficultyRecords {
  best: SetRecord | null
  recent: SetRecord[]
}

export type ToolRecords = Partial<Record<Difficulty, DifficultyRecords>>

export const RECENT_LIMIT = 10

/**
 * 최고 기록 비교 순서
 * - error (기본): 점수 → 평균 오차 → 평균 반응 시간
 * - time: 점수 → 평균 반응 시간 → 평균 오차
 */
export type RankBy = 'error' | 'time'

export function isBetter(a: SetRecord, b: SetRecord | null, rankBy: RankBy = 'error'): boolean {
  if (!b) return true
  const sa = a.score ?? a.correct
  const sb = b.score ?? b.correct
  if (sa !== sb) return sa > sb
  if (rankBy === 'time' && a.meanTime !== undefined && b.meanTime !== undefined && a.meanTime !== b.meanTime) {
    return a.meanTime < b.meanTime
  }
  if (a.meanError !== b.meanError || a.meanTime === undefined || b.meanTime === undefined) return a.meanError < b.meanError
  return a.meanTime < b.meanTime
}

export function addRecord(
  records: ToolRecords,
  difficulty: Difficulty,
  rec: SetRecord,
  rankBy: RankBy = 'error',
): { records: ToolRecords; isNewBest: boolean } {
  const prev = records[difficulty] ?? { best: null, recent: [] }
  const isNewBest = isBetter(rec, prev.best, rankBy)
  const next: DifficultyRecords = {
    best: isNewBest ? rec : prev.best,
    recent: [rec, ...prev.recent].slice(0, RECENT_LIMIT),
  }
  return { records: { ...records, [difficulty]: next }, isNewBest }
}

const key = (toolId: string) => `records:${toolId}`

export function loadRecords(toolId: string): ToolRecords {
  const raw = readJSON<unknown>(key(toolId), {})
  return raw && typeof raw === 'object' ? (raw as ToolRecords) : {}
}

export function saveRecord(toolId: string, difficulty: Difficulty, rec: SetRecord, rankBy: RankBy = 'error'): boolean {
  const { records, isNewBest } = addRecord(loadRecords(toolId), difficulty, rec, rankBy)
  writeJSON(key(toolId), records)
  return isNewBest
}
