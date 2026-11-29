export const BPM_MIN = 20
export const BPM_MAX = 999
export const BPM_DEFAULT = 120

/** 1/1 ~ 1/32. 플러그인 표기의 분모 */
export const DIVISIONS = [1, 2, 4, 8, 16, 32] as const
export type Division = (typeof DIVISIONS)[number]

export const FEELS = ['straight', 'dotted', 'triplet'] as const
export type Feel = (typeof FEELS)[number]

const FEEL_FACTOR: Record<Feel, number> = { straight: 1, dotted: 1.5, triplet: 2 / 3 }

export const NUMERATORS = Array.from({ length: 16 }, (_, i) => i + 1)
export const DENOMINATORS = [2, 4, 8, 16] as const

export interface Meter {
  num: number
  den: number
}

export const UNITS = ['ms', 's', 'hz', 'samples'] as const
export type Unit = (typeof UNITS)[number]

export const SAMPLE_RATES = [44100, 48000, 88200, 96000, 192000] as const
export type SampleRate = (typeof SAMPLE_RATES)[number]

/** 리버브 프리딜레이: 1/32, 1/64, 1/128 음표 */
export const PRE_DELAYS = [32, 64, 128] as const
export type PreDelay = (typeof PRE_DELAYS)[number]

export const REVERB_LENGTHS = ['bars2', 'bar', 'half', 'quarter'] as const
export type ReverbLength = (typeof REVERB_LENGTHS)[number]

/** 플러그인 표기: 1/8, 1/8D, 1/8T */
export function noteLabel(div: Division, feel: Feel): string {
  return `1/${div}${feel === 'dotted' ? 'D' : feel === 'triplet' ? 'T' : ''}`
}

/** BPM은 DAW와 같이 4분음표 기준 */
export function quarterMs(bpm: number): number {
  return 60000 / bpm
}

/** 1/div 음표의 길이(4분음표 개수) */
function noteQuarters(div: number, feel: Feel): number {
  return (4 / div) * FEEL_FACTOR[feel]
}

export function noteMs(bpm: number, div: number, feel: Feel): number {
  return quarterMs(bpm) * noteQuarters(div, feel)
}

export function barQuarters(m: Meter): number {
  return (m.num * 4) / m.den
}

export function barMs(bpm: number, m: Meter): number {
  return quarterMs(bpm) * barQuarters(m)
}

/** 주어진 길이(ms)가 이 음표가 되는 템포 */
export function msToBpm(ms: number, quarters: number): number {
  return (60000 * quarters) / ms
}

export function msToBpmForNote(ms: number, div: number, feel: Feel): number {
  return msToBpm(ms, noteQuarters(div, feel))
}

export interface ReverbRow {
  key: ReverbLength
  total: number
  decay: number
}

export function reverbLengthMs(bpm: number, m: Meter, key: ReverbLength): number {
  switch (key) {
    case 'bars2':
      return barMs(bpm, m) * 2
    case 'bar':
      return barMs(bpm, m)
    case 'half':
      return noteMs(bpm, 2, 'straight')
    case 'quarter':
      return noteMs(bpm, 4, 'straight')
  }
}

export function preDelayMs(bpm: number, pre: PreDelay): number {
  return noteMs(bpm, pre, 'straight')
}

/** 디케이 = 전체 길이 - 프리딜레이 */
export function reverbRows(bpm: number, m: Meter, pre: PreDelay): ReverbRow[] {
  const p = preDelayMs(bpm, pre)
  return REVERB_LENGTHS.map((key) => {
    const total = reverbLengthMs(bpm, m, key)
    return { key, total, decay: Math.max(0, total - p) }
  })
}

export function formatValue(ms: number, unit: Unit, sampleRate: number): string {
  switch (unit) {
    case 'ms':
      return ms.toFixed(2)
    case 's':
      return (ms / 1000).toFixed(4)
    case 'hz':
      return (1000 / ms).toFixed(3)
    case 'samples':
      return String(Math.round((ms * sampleRate) / 1000))
  }
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100
}

export interface ClampedBpm {
  value: number
  clamped: boolean
}

export function clampBpm(v: number): ClampedBpm {
  const r = round2(v)
  if (r < BPM_MIN) return { value: BPM_MIN, clamped: true }
  if (r > BPM_MAX) return { value: BPM_MAX, clamped: true }
  return { value: r, clamped: false }
}

export function inBpmRange(v: number): boolean {
  return v >= BPM_MIN && v <= BPM_MAX
}

export function formatBpm(v: number): string {
  return String(round2(v))
}

/** 양수 소수 입력. 쉼표 소수점도 받는다. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

export const TAP_MAX_INTERVALS = 8
export const TAP_RESET_MS = 2000

export type TapState = readonly number[]

export function tap(state: TapState, now: number): { state: TapState; bpm: ClampedBpm | null } {
  const last = state[state.length - 1]
  const base = last !== undefined && now - last <= TAP_RESET_MS && now > last ? state : []
  const next = [...base, now].slice(-(TAP_MAX_INTERVALS + 1))
  if (next.length < 2) return { state: next, bpm: null }
  const avg = (next[next.length - 1] - next[0]) / (next.length - 1)
  return { state: next, bpm: clampBpm(Math.round(60000 / avg)) }
}
