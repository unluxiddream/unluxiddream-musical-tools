import { BPM_LIMIT_MAX, BPM_LIMIT_MIN, GRIDS, type Grid, type Meter } from './search'
import { DEFAULT_FRAME_RATE, FRAME_RATE_IDS, TIME_FORMATS, type FrameRateId, type TimeFormat } from './timecode'

export interface HitRow {
  id: string
  text: string
  note: string
  must: boolean
}

export type TolUnit = 'frames' | 'ms'
export const TOL_UNITS: readonly TolUnit[] = ['frames', 'ms']

export const MAX_HITS = 100
export const NOTE_MAX = 60
export const TEXT_MAX = 16
export const NUMERATORS = Array.from({ length: 16 }, (_, i) => i + 1)
export const DENOMINATORS = [2, 4, 8, 16] as const
export const TOL_LIMIT = { frames: { min: 0.1, max: 12 }, ms: { min: 1, max: 500 } } as const

export interface HitPointSettings {
  format: TimeFormat
  fps: FrameRateId
  /** 음악 시작점. format 형식의 글자 */
  startText: string
  hits: HitRow[]
  bpmMin: number
  bpmMax: number
  integerOnly: boolean
  grid: Grid
  tolUnit: TolUnit
  tolValue: number
  searchOffset: boolean
  meter: Meter
  /** 지금 살펴보는 BPM. null이면 아직 고르지 않음 */
  bpm: number | null
  /** 시작점 이동 (ms) */
  offsetMs: number
}

let seq = 0
export const newId = () => `h${Date.now().toString(36)}${(seq++).toString(36)}`

export const emptyRow = (): HitRow => ({ id: newId(), text: '', note: '', must: false })

export function defaultSettings(): HitPointSettings {
  return {
    format: 'tc',
    fps: DEFAULT_FRAME_RATE,
    startText: '00:00:00:00',
    hits: [emptyRow(), emptyRow(), emptyRow()],
    bpmMin: 60,
    bpmMax: 200,
    integerOnly: false,
    grid: '8',
    tolUnit: 'frames',
    tolValue: 1,
    searchOffset: false,
    meter: { num: 4, den: 4 },
    bpm: null,
    offsetMs: 0,
  }
}

const oneOf = <T>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d)
const str = (v: unknown, max: number, d = '') => (typeof v === 'string' ? v.slice(0, max) : d)
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d)

export function sanitizeSettings(raw: unknown): HitPointSettings {
  const d = defaultSettings()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof HitPointSettings, unknown>>
  const hits = Array.isArray(r.hits)
    ? r.hits.slice(0, MAX_HITS).flatMap((h): HitRow[] => {
        if (!h || typeof h !== 'object') return []
        const o = h as Partial<Record<keyof HitRow, unknown>>
        return [{ id: newId(), text: str(o.text, TEXT_MAX), note: str(o.note, NOTE_MAX), must: o.must === true }]
      })
    : d.hits
  const m = (r.meter ?? {}) as Partial<Record<keyof Meter, unknown>>
  const tolUnit = oneOf(TOL_UNITS, r.tolUnit, d.tolUnit)
  const lim = TOL_LIMIT[tolUnit]
  return {
    format: oneOf(TIME_FORMATS, r.format, d.format),
    fps: oneOf(FRAME_RATE_IDS, r.fps, d.fps),
    startText: str(r.startText, TEXT_MAX, d.startText),
    hits: hits.length ? hits : [emptyRow()],
    bpmMin: num(r.bpmMin, BPM_LIMIT_MIN, BPM_LIMIT_MAX, d.bpmMin),
    bpmMax: num(r.bpmMax, BPM_LIMIT_MIN, BPM_LIMIT_MAX, d.bpmMax),
    integerOnly: r.integerOnly === true,
    grid: oneOf(GRIDS, r.grid, d.grid),
    tolUnit,
    tolValue: num(r.tolValue, lim.min, lim.max, tolUnit === 'frames' ? 1 : 40),
    searchOffset: r.searchOffset === true,
    meter: {
      num: oneOf(NUMERATORS, m.num, d.meter.num),
      den: oneOf<number>(DENOMINATORS, m.den, d.meter.den),
    },
    bpm: r.bpm === null ? null : num(r.bpm, BPM_LIMIT_MIN, BPM_LIMIT_MAX, NaN) || null,
    offsetMs: num(r.offsetMs, -10000, 10000, 0),
  }
}

/**
 * 여러 줄 붙여넣기. 줄마다 "시간 [메모]". 시간과 메모는 공백, 탭, 쉼표로 나눈다.
 * 줄 앞에 *를 붙이면 꼭 맞아야 하는 히트. 빈 줄은 건너뛴다.
 */
export function parsePaste(text: string): HitRow[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const must = line.startsWith('*')
      const body = must ? line.slice(1).trim() : line
      const m = /^(\S+?)(?:[\s,]+(.*))?$/.exec(body)
      const time = m?.[1] ?? body
      const note = (m?.[2] ?? '').trim()
      return { id: newId(), text: time.replace(/,$/, '').slice(0, TEXT_MAX), note: note.slice(0, NOTE_MAX), must }
    })
}

/** 표 내보내기. sep이 탭이면 붙여넣기용, 쉼표면 CSV */
export function toDelimited(header: readonly string[], rows: readonly (readonly string[])[], sep: '\t' | ','): string {
  const cell = (v: string) => {
    if (sep === '\t') return v.replace(/[\t\r\n]+/g, ' ')
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  }
  return [header, ...rows].map((r) => r.map(cell).join(sep)).join(sep === ',' ? '\r\n' : '\n')
}
