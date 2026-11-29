import { SCALE_BY_ID } from '../data/scales'
import { TONIC_IDS, type TonicId } from './tonics'

export const BPM_MIN = 40
export const BPM_MAX = 240

export interface ScaleFinderSettings {
  /** 마지막으로 쓴 모드. 저장만 하고 자동 이동은 하지 않는다 (주소가 모드를 정함) */
  mode: 'find' | 'dictionary'
  /** 찾기 모드의 으뜸음 (null = 지정 없음) */
  findTonic: number | null
  /** 사전 모드의 으뜸음 */
  dictTonic: TonicId
  /** 마지막으로 본 스케일 */
  scaleId: string
  chordSize: 3 | 4
  bpm: number
  repeat: boolean
}

export const DEFAULT_SCALE_SETTINGS: ScaleFinderSettings = {
  mode: 'find',
  findTonic: null,
  dictTonic: 'C',
  scaleId: 'major',
  chordSize: 3,
  bpm: 100,
  repeat: false,
}

export function sanitizeScaleSettings(raw: unknown): ScaleFinderSettings {
  const d = DEFAULT_SCALE_SETTINGS
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof ScaleFinderSettings, unknown>>
  const ft = r.findTonic
  return {
    mode: r.mode === 'dictionary' ? 'dictionary' : 'find',
    findTonic: Number.isInteger(ft) && (ft as number) >= 0 && (ft as number) < 12 ? (ft as number) : null,
    dictTonic: (TONIC_IDS as readonly unknown[]).includes(r.dictTonic) ? (r.dictTonic as TonicId) : d.dictTonic,
    scaleId: typeof r.scaleId === 'string' && SCALE_BY_ID.has(r.scaleId) ? r.scaleId : d.scaleId,
    chordSize: r.chordSize === 4 ? 4 : 3,
    bpm: typeof r.bpm === 'number' && Number.isFinite(r.bpm) ? Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(r.bpm))) : d.bpm,
    repeat: typeof r.repeat === 'boolean' ? r.repeat : d.repeat,
  }
}
