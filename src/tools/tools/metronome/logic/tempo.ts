export const TEMPO_MIN = 20
export const TEMPO_MAX = 300

export const NOTE_VALUES = {
  half: 2,
  quarter: 1,
  eighth: 0.5,
  sixteenth: 0.25,
  'half.': 3,
  'quarter.': 1.5,
  'eighth.': 0.75,
} as const

export type NoteValue = keyof typeof NOTE_VALUES

export const NOTE_ORDER: readonly NoteValue[] = ['half', 'quarter', 'eighth', 'sixteenth', 'half.', 'quarter.', 'eighth.']

export function isNoteValue(v: unknown): v is NoteValue {
  return typeof v === 'string' && v in NOTE_VALUES
}

export function round1(v: number): number {
  return Math.round(v * 10) / 10
}

export interface Clamped {
  value: number
  clamped: boolean
}

export function clampTempo(v: number): Clamped {
  if (!Number.isFinite(v)) return { value: TEMPO_MIN, clamped: true }
  const r = round1(v)
  if (r < TEMPO_MIN) return { value: TEMPO_MIN, clamped: true }
  if (r > TEMPO_MAX) return { value: TEMPO_MAX, clamped: true }
  return { value: r, clamped: false }
}

export function quarterToDisplay(quarterBpm: number, ref: NoteValue): number {
  return quarterBpm / NOTE_VALUES[ref]
}

export function displayToQuarter(display: number, ref: NoteValue): number {
  return display * NOTE_VALUES[ref]
}

export function setDisplayTempo(display: number, ref: NoteValue): { quarterBpm: number; display: number; clamped: boolean } {
  const c = clampTempo(display)
  return { quarterBpm: displayToQuarter(c.value, ref), display: c.value, clamped: c.clamped }
}

export function changeReference(
  quarterBpm: number,
  next: NoteValue,
): { quarterBpm: number; display: number; clamped: boolean } {
  const raw = quarterToDisplay(quarterBpm, next)
  const c = clampTempo(raw)
  if (!c.clamped) return { quarterBpm, display: c.value, clamped: false }
  return { quarterBpm: displayToQuarter(c.value, next), display: c.value, clamped: true }
}

export function displayTempo(quarterBpm: number, ref: NoteValue): number {
  return round1(quarterToDisplay(quarterBpm, ref))
}

export function formatTempo(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}

export function parseTempoInput(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

export const TEMPO_GRID: readonly { term: string; values: readonly number[] }[] = [
  { term: 'Largo', values: [40, 42, 44, 46, 48, 50, 52, 54, 56, 58] },
  { term: 'Larghetto', values: [60, 63] },
  { term: 'Adagio', values: [66, 69, 72] },
  { term: 'Andante', values: [76, 80, 84, 88, 92, 96, 100, 104] },
  { term: 'Moderato', values: [108, 112, 116, 120] },
  { term: 'Allegro', values: [126, 132, 138, 144, 152, 160, 168] },
  { term: 'Presto', values: [176, 184, 192, 200, 208] },
]

export const TERM_UPPER = 220

export function tempoTerm(display: number): string | null {
  if (display < TEMPO_GRID[0].values[0] || display >= TERM_UPPER) return null
  let term: string | null = null
  for (const row of TEMPO_GRID) if (display >= row.values[0]) term = row.term
  return term
}
