import { readJSON, writeJSON } from '../lib/storage'
import type { Difficulty } from './types'

export interface SetRecord {
  correct: number
  total: number
  meanError: number
  /** epoch ms */
  date: number
}

export interface DifficultyRecords {
  best: SetRecord | null
  recent: SetRecord[]
}

export type ToolRecords = Partial<Record<Difficulty, DifficultyRecords>>

export const RECENT_LIMIT = 10

/** a가 b보다 좋은 기록인가: 정답 수가 많을수록, 같으면 평균 오차가 작을수록 */
export function isBetter(a: SetRecord, b: SetRecord | null): boolean {
  if (!b) return true
  if (a.correct !== b.correct) return a.correct > b.correct
  return a.meanError < b.meanError
}

/** 기록 추가 (순수 함수). 새 객체와 최고 기록 갱신 여부를 돌려준다. */
export function addRecord(
  records: ToolRecords,
  difficulty: Difficulty,
  rec: SetRecord,
): { records: ToolRecords; isNewBest: boolean } {
  const prev = records[difficulty] ?? { best: null, recent: [] }
  const isNewBest = isBetter(rec, prev.best)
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

export function saveRecord(toolId: string, difficulty: Difficulty, rec: SetRecord): boolean {
  const { records, isNewBest } = addRecord(loadRecords(toolId), difficulty, rec)
  writeJSON(key(toolId), records)
  return isNewBest
}
