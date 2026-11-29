import { mod12 } from '../../../../music/pitch'
import type { InputNote } from './detect'

export const HISTORY_MAX = 8

export interface HistoryEntry {
  id: number
  notes: InputNote[]
}

export function chordKey(notes: readonly InputNote[]): string {
  if (notes.length === 0) return ''
  const sorted = [...notes].sort((a, b) => a.midi - b.midi)
  const pcs = [...new Set(sorted.map((n) => mod12(n.midi)))].sort((a, b) => a - b)
  return `${mod12(sorted[0].midi)}|${pcs.join(',')}`
}

let seq = 0

export function pushHistory(list: readonly HistoryEntry[], notes: readonly InputNote[]): HistoryEntry[] {
  if (notes.length === 0) return [...list]
  const last = list[list.length - 1]
  if (last && chordKey(last.notes) === chordKey(notes)) return [...list]
  return [...list, { id: ++seq, notes: [...notes] }].slice(-HISTORY_MAX)
}
