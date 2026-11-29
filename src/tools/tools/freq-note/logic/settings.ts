import type { Letter, PitchName } from '../../../../music/pitch'
import { A4_DEFAULT, A4_PRESETS, hzInRange, type A4 } from './convert'

export interface FreqNoteSettings {
  a4: A4
  // 옥타브 표기는 사이트 공통 설정(lib/notation)으로 옮김
  /** 현재 값. 다른 표시는 모두 여기서 계산한다 */
  hz: number
  /** 음이름으로 입력했을 때의 철자 (D♭4로 넣었으면 D♭ 우선 표시) */
  spelling: PitchName | null
  /** 기준음을 바꿀 때 유지할 쪽. 마지막으로 Hz를 입력했으면 Hz, 음을 골랐으면 음과 cent */
  anchor: 'hz' | 'note'
}

export const DEFAULT_FREQ_NOTE_SETTINGS: FreqNoteSettings = {
  a4: A4_DEFAULT,
  hz: 440,
  spelling: null,
  anchor: 'note',
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

function sanitizeSpelling(v: unknown): PitchName | null {
  if (!v || typeof v !== 'object') return null
  const r = v as { letter?: unknown; acc?: unknown }
  if (typeof r.letter !== 'string' || !LETTERS.includes(r.letter)) return null
  if (typeof r.acc !== 'number' || !Number.isInteger(r.acc) || Math.abs(r.acc) > 2) return null
  return { letter: r.letter as Letter, acc: r.acc }
}

export function sanitizeFreqNoteSettings(raw: unknown): FreqNoteSettings {
  const d = DEFAULT_FREQ_NOTE_SETTINGS
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<Record<keyof FreqNoteSettings, unknown>>
  const a4 = A4_PRESETS.includes(r.a4 as A4) ? (r.a4 as A4) : d.a4
  return {
    a4,
    hz: typeof r.hz === 'number' && hzInRange(r.hz, a4) ? r.hz : d.hz,
    spelling: sanitizeSpelling(r.spelling),
    anchor: r.anchor === 'hz' ? 'hz' : 'note',
  }
}
