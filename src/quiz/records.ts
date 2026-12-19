import { readJSON, writeJSON } from '../lib/storage'
import type { Difficulty } from './types'

export interface SetRecord {
  correct: number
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

export function isBetter(a: SetRecord, b: SetRecord | null): boolean {
  if (!b) return true
  if (a.correct !== b.correct) return a.correct > b.correct
  if (a.meanError !== b.meanError || a.meanTime === undefined || b.meanTime === undefined) return a.meanError < b.meanError
  return a.meanTime < b.meanTime
}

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
