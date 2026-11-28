/**
 * 템포 계산 (순수 함수, 테스트 대상)
 *
 * 내부에서는 "4분음표 기준 BPM" 하나(quarterBpm)만 저장한다.
 * 화면 숫자는 기준 음표에 맞게 환산한 값이다. 예: 4분음표 = 60 → 점4분음표 = 40, 8분음표 = 120
 */

export const TEMPO_MIN = 20
export const TEMPO_MAX = 300

/** 기준 음표. 값은 4분음표 몇 개 길이인지 */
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

/** 소수 첫째 자리로 반올림 */
export function round1(v: number): number {
  return Math.round(v * 10) / 10
}

export interface Clamped {
  value: number
  /** 범위를 벗어나서 경계값으로 맞췄는지 */
  clamped: boolean
}

/** 화면 템포를 20~300, 소수 첫째 자리로 맞춘다 */
export function clampTempo(v: number): Clamped {
  if (!Number.isFinite(v)) return { value: TEMPO_MIN, clamped: true }
  const r = round1(v)
  if (r < TEMPO_MIN) return { value: TEMPO_MIN, clamped: true }
  if (r > TEMPO_MAX) return { value: TEMPO_MAX, clamped: true }
  return { value: r, clamped: false }
}

/** 4분음표 기준 BPM → 기준 음표의 화면 숫자 (반올림 전) */
export function quarterToDisplay(quarterBpm: number, ref: NoteValue): number {
  return quarterBpm / NOTE_VALUES[ref]
}

/** 기준 음표의 화면 숫자 → 4분음표 기준 BPM */
export function displayToQuarter(display: number, ref: NoteValue): number {
  return display * NOTE_VALUES[ref]
}

/**
 * 화면 숫자를 정한다. 범위 밖이면 경계값으로 맞추고, 그 값에 맞는 4분음표 BPM을 돌려준다.
 */
export function setDisplayTempo(display: number, ref: NoteValue): { quarterBpm: number; display: number; clamped: boolean } {
  const c = clampTempo(display)
  return { quarterBpm: displayToQuarter(c.value, ref), display: c.value, clamped: c.clamped }
}

/**
 * 기준 음표를 바꾼다. 실제 속도(quarterBpm)는 유지하고 숫자만 환산한다.
 * 환산 결과가 범위를 벗어나면 경계값으로 맞춘다 (이때는 실제 속도가 바뀐다).
 */
export function changeReference(
  quarterBpm: number,
  next: NoteValue,
): { quarterBpm: number; display: number; clamped: boolean } {
  const raw = quarterToDisplay(quarterBpm, next)
  const c = clampTempo(raw)
  if (!c.clamped) return { quarterBpm, display: c.value, clamped: false }
  return { quarterBpm: displayToQuarter(c.value, next), display: c.value, clamped: true }
}

/** 화면 숫자 (소수 첫째 자리) */
export function displayTempo(quarterBpm: number, ref: NoteValue): number {
  return round1(quarterToDisplay(quarterBpm, ref))
}

/** 화면 숫자 표기: 120 / 120.5 */
export function formatTempo(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}

/**
 * 입력 문자열 해석. 쉼표 소수점도 받는다 ("120,5").
 * 숫자가 아니면 null
 */
export function parseTempoInput(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

/** 전통 템포 용어 그리드 (메트로놈 눈금) */
export const TEMPO_GRID: readonly { term: string; values: readonly number[] }[] = [
  { term: 'Largo', values: [40, 42, 44, 46, 48, 50, 52, 54, 56, 58] },
  { term: 'Larghetto', values: [60, 63] },
  { term: 'Adagio', values: [66, 69, 72] },
  { term: 'Andante', values: [76, 80, 84, 88, 92, 96, 100, 104] },
  { term: 'Moderato', values: [108, 112, 116, 120] },
  { term: 'Allegro', values: [126, 132, 138, 144, 152, 160, 168] },
  { term: 'Presto', values: [176, 184, 192, 200, 208] },
]

/** 용어 표시를 하는 마지막 값 (이 값 미만까지 Presto). 그 위와 40 미만은 용어를 표시하지 않는다 */
export const TERM_UPPER = 220

/**
 * 화면 숫자가 속한 템포 용어. 각 용어는 그리드 첫 값부터 다음 용어의 첫 값 직전까지.
 * 40 미만, 220 이상은 null
 */
export function tempoTerm(display: number): string | null {
  if (display < TEMPO_GRID[0].values[0] || display >= TERM_UPPER) return null
  let term: string | null = null
  for (const row of TEMPO_GRID) if (display >= row.values[0]) term = row.term
  return term
}
