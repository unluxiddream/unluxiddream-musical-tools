/** 프레임레이트와 타임코드, 초 단위 시간 변환 */

export interface FrameRate {
  id: string
  /** 타임코드에 쓰는 정수 프레임 수 (23.976 → 24, 29.97 → 30) */
  nominal: number
  /** 실제 초당 프레임 수 */
  rate: number
  /** 드롭 프레임 여부 */
  drop: boolean
}

export const FRAME_RATES = [
  { id: '23.976', nominal: 24, rate: 24000 / 1001, drop: false },
  { id: '24', nominal: 24, rate: 24, drop: false },
  { id: '25', nominal: 25, rate: 25, drop: false },
  { id: '29.97df', nominal: 30, rate: 30000 / 1001, drop: true },
  { id: '29.97', nominal: 30, rate: 30000 / 1001, drop: false },
  { id: '30', nominal: 30, rate: 30, drop: false },
  { id: '50', nominal: 50, rate: 50, drop: false },
  { id: '59.94df', nominal: 60, rate: 60000 / 1001, drop: true },
  { id: '59.94', nominal: 60, rate: 60000 / 1001, drop: false },
  { id: '60', nominal: 60, rate: 60, drop: false },
] as const satisfies readonly FrameRate[]

export type FrameRateId = (typeof FRAME_RATES)[number]['id']
export const FRAME_RATE_IDS: readonly FrameRateId[] = FRAME_RATES.map((f) => f.id)
export const DEFAULT_FRAME_RATE: FrameRateId = '24'

export function getFrameRate(id: FrameRateId): FrameRate {
  return FRAME_RATES.find((f) => f.id === id) ?? FRAME_RATES[1]
}

/** 1분마다 건너뛰는 프레임 번호 수 (10분마다는 건너뛰지 않음) */
const dropCount = (fr: FrameRate) => (fr.drop ? Math.round(fr.nominal / 15) : 0)

export interface Timecode {
  h: number
  m: number
  s: number
  f: number
}

/** 타임코드 → 프레임 번호. 드롭 프레임에서 없는 번호면 null */
export function tcToFrames(tc: Timecode, fr: FrameRate): number | null {
  const { h, m, s, f } = tc
  if (m >= 60 || s >= 60 || f >= fr.nominal) return null
  const d = dropCount(fr)
  if (d && s === 0 && m % 10 !== 0 && f < d) return null
  const minutes = h * 60 + m
  return (h * 3600 + m * 60 + s) * fr.nominal + f - d * (minutes - Math.floor(minutes / 10))
}

/** 프레임 번호 → 타임코드 */
export function framesToTc(frames: number, fr: FrameRate): Timecode {
  let n = Math.max(0, Math.floor(frames))
  const d = dropCount(fr)
  if (d) {
    const per10 = fr.nominal * 600 - d * 9
    const perMin = fr.nominal * 60 - d
    const tens = Math.floor(n / per10)
    let rem = n % per10
    // 10분 묶음의 첫 1분은 건너뛰는 번호가 없다
    if (rem >= d) rem = rem - d
    n = n + d * 9 * tens + d * Math.floor(rem / perMin)
  }
  const fps = fr.nominal
  return {
    h: Math.floor(n / (fps * 3600)),
    m: Math.floor(n / (fps * 60)) % 60,
    s: Math.floor(n / fps) % 60,
    f: n % fps,
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function formatTc(tc: Timecode, fr: FrameRate): string {
  return `${pad(tc.h)}:${pad(tc.m)}:${pad(tc.s)}${fr.drop ? ';' : ':'}${pad(tc.f)}`
}

/** "01:02:03:04", "1:02:03;04", "02:03:04"(시 생략), "03:04"(분까지 생략)를 읽는다 */
export function parseTc(text: string): Timecode | null {
  const parts = text.trim().split(/[:;.]/)
  if (parts.length < 2 || parts.length > 4) return null
  if (!parts.every((p) => /^\d{1,3}$/.test(p))) return null
  const nums = parts.map(Number)
  while (nums.length < 4) nums.unshift(0)
  const [h, m, s, f] = nums
  return { h, m, s, f }
}

export type TimeFormat = 'tc' | 'sec' | 'ms'
export const TIME_FORMATS: readonly TimeFormat[] = ['tc', 'sec', 'ms']

function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

/** 입력 글자 → 초. 읽을 수 없으면 null */
export function parseTime(text: string, format: TimeFormat, fr: FrameRate): number | null {
  if (format === 'tc') {
    const tc = parseTc(text)
    if (!tc) return null
    const frames = tcToFrames(tc, fr)
    return frames === null ? null : frames / fr.rate
  }
  const v = parseDecimal(text)
  if (v === null) return null
  return format === 'ms' ? v / 1000 : v
}

/** 초 → 입력 글자. 타임코드는 가장 가까운 프레임으로 맞춘다 */
export function formatTime(sec: number, format: TimeFormat, fr: FrameRate): string {
  if (format === 'tc') return formatTc(framesToTc(Math.round(sec * fr.rate), fr), fr)
  if (format === 'ms') return String(Math.round(sec * 1000 * 10) / 10)
  return String(Math.round(sec * 1000) / 1000)
}

/** 초 → 타임코드. 프레임 사이 시각은 내림 */
export function secToTc(sec: number, fr: FrameRate): string {
  return formatTc(framesToTc(Math.floor(sec * fr.rate + 1e-6), fr), fr)
}
