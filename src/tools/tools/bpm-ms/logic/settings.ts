import {
  BPM_DEFAULT,
  DENOMINATORS,
  inBpmRange,
  PRE_DELAYS,
  round2,
  SAMPLE_RATES,
  UNITS,
  type Meter,
  type PreDelay,
  type SampleRate,
  type Unit,
} from './calc'

export interface BpmMsSettings {
  bpm: number
  meter: Meter
  unit: Unit
  sampleRate: SampleRate
  preDelay: PreDelay
  /** 역산 입력란의 마지막 값 */
  reverseText: string
}

export const DEFAULT_BPM_MS_SETTINGS: BpmMsSettings = {
  bpm: BPM_DEFAULT,
  meter: { num: 4, den: 4 },
  unit: 'ms',
  sampleRate: 48000,
  preDelay: 64,
  reverseText: '',
}

const oneOf = <T>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d)

export function sanitizeBpmMsSettings(raw: unknown): BpmMsSettings {
  const d = DEFAULT_BPM_MS_SETTINGS
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof BpmMsSettings, unknown>>
  const bpm = typeof r.bpm === 'number' && inBpmRange(r.bpm) ? round2(r.bpm) : d.bpm
  const m = (r.meter ?? {}) as Partial<Record<keyof Meter, unknown>>
  const num = typeof m.num === 'number' && Number.isInteger(m.num) && m.num >= 1 && m.num <= 16 ? m.num : d.meter.num
  const den = oneOf<number>(DENOMINATORS, m.den, d.meter.den)
  return {
    bpm,
    meter: { num, den },
    unit: oneOf(UNITS, r.unit, d.unit),
    sampleRate: oneOf(SAMPLE_RATES, r.sampleRate, d.sampleRate),
    preDelay: oneOf(PRE_DELAYS, r.preDelay, d.preDelay),
    reverseText: typeof r.reverseText === 'string' ? r.reverseText.slice(0, 12) : d.reverseText,
  }
}
