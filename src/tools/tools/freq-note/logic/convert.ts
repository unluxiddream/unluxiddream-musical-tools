import { parseNotes } from '../../../../music/notation/parse'
import {
  inputOctave,
  midiOf,
  mod12,
  pitchClass,
  pitchText,
  placeAtMidi,
  type OctaveNaming,
  type PitchName,
} from '../../../../music/pitch'

export const MIDI_MIN = 0
export const MIDI_MAX = 127
export const A4_MIDI = 69
export const A4_PRESETS = [415, 432, 440, 442, 443] as const
export type A4 = (typeof A4_PRESETS)[number]
export const A4_DEFAULT: A4 = 440
export const CENTS_LIMIT = 50
/** 파장 계산용 음속 (m/s, 약 20℃) */
export const SPEED_OF_SOUND = 343

export function midiToHz(midi: number, a4: number, cents = 0): number {
  return a4 * 2 ** ((midi - A4_MIDI + cents / 100) / 12)
}

export interface Nearest {
  midi: number
  cents: number
}

/** 가장 가까운 음과 그 음에서의 cent 오차 */
export function hzToNearest(hz: number, a4: number): Nearest {
  const exact = A4_MIDI + 12 * Math.log2(hz / a4)
  const midi = Math.round(exact)
  return { midi, cents: (exact - midi) * 100 }
}

/** MIDI 0의 -50 cent부터 MIDI 127의 +50 cent까지 */
export function hzRange(a4: number): { min: number; max: number } {
  return { min: midiToHz(MIDI_MIN, a4, -CENTS_LIMIT), max: midiToHz(MIDI_MAX, a4, CENTS_LIMIT) }
}

export function hzInRange(hz: number, a4: number): boolean {
  const r = hzRange(a4)
  return hz >= r.min && hz < r.max
}

export function periodMs(hz: number): number {
  return 1000 / hz
}

export function wavelengthM(hz: number): number {
  return SPEED_OF_SOUND / hz
}

export function round2(v: number): number {
  return Math.round(v * 100) / 100
}

export function formatHz(hz: number): string {
  return hz.toFixed(2)
}

/** +19.6, -3.0, 0.0 */
export function formatCents(c: number): string {
  const r = Math.round(c * 10) / 10
  if (r === 0) return '0.0'
  return `${r > 0 ? '+' : ''}${r.toFixed(1)}`
}

export function formatPeriod(hz: number): string {
  return periodMs(hz).toFixed(3)
}

/** 1m 이상은 m, 그 아래는 cm */
export function formatWavelength(hz: number): { value: string; unit: 'm' | 'cm' } {
  const m = wavelengthM(hz)
  return m >= 1 ? { value: m.toFixed(2), unit: 'm' } : { value: (m * 100).toFixed(1), unit: 'cm' }
}

/** 소수 입력 (부호 허용 여부 선택). 쉼표 소수점도 받는다. */
export function parseDecimal(text: string, signed = false): number | null {
  const t = text.trim().replace(',', '.').replace('−', '-')
  const re = signed ? /^[+-]?(\d+(\.\d*)?|\.\d+)$/ : /^(\d+(\.\d*)?|\.\d+)$/
  if (!re.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

export function parseMidi(text: string): number | null {
  const t = text.trim()
  if (!/^\d{1,3}$/.test(t)) return null
  const v = Number(t)
  return v >= MIDI_MIN && v <= MIDI_MAX ? v : null
}

export type NoteParse =
  | { ok: true; midi: number; name: PitchName }
  | { ok: false; reason: 'unknown' | 'range' | 'multiple' }

/**
 * 음이름 하나를 읽는다. C4, C#-1, 도4, 다4, ド4 등.
 * 옥타브를 생략하면 4. 공용 파서는 88건반 밖과 음수 옥타브를 받지 않으므로 옥타브는 여기서 따로 붙인다.
 */
export function parseNote(text: string, naming: OctaveNaming): NoteParse {
  const t = text.trim().normalize('NFC')
  if (!t) return { ok: false, reason: 'unknown' }
  if (/[\s,，、]/.test(t)) return { ok: false, reason: 'multiple' }
  const m = /^(.*?)(-?\d+)?$/u.exec(t)!
  if (!m[1]) return { ok: false, reason: 'unknown' }
  const r = parseNotes(m[1], { naming: 'scientific', german: false, movableDo: null })
  if (r.errors.length || r.notes.length !== 1) return { ok: false, reason: 'unknown' }
  const { letter, acc } = r.notes[0]
  const name: PitchName = { letter, acc }
  const octave = m[2] !== undefined ? inputOctave(Number(m[2]), naming) : 4
  const midi = midiOf({ ...name, octave })
  if (midi < MIDI_MIN || midi > MIDI_MAX) return { ok: false, reason: 'range' }
  return { ok: true, midi, name }
}

const SHARP: readonly PitchName[] = [
  { letter: 'C', acc: 0 },
  { letter: 'C', acc: 1 },
  { letter: 'D', acc: 0 },
  { letter: 'D', acc: 1 },
  { letter: 'E', acc: 0 },
  { letter: 'F', acc: 0 },
  { letter: 'F', acc: 1 },
  { letter: 'G', acc: 0 },
  { letter: 'G', acc: 1 },
  { letter: 'A', acc: 0 },
  { letter: 'A', acc: 1 },
  { letter: 'B', acc: 0 },
]

const FLAT: readonly PitchName[] = SHARP.map((n, pc) =>
  n.acc === 1 ? { letter: SHARP[(pc + 1) % 12].letter, acc: -1 } : n,
)

export function isBlack(midi: number): boolean {
  return SHARP[mod12(midi)].acc !== 0
}

/** 표시할 이름들. 입력한 철자가 있으면 그것을 먼저, 검은건반은 ♯/♭ 둘 다. */
export function noteNames(midi: number, naming: OctaveNaming, typed: PitchName | null = null): string[] {
  const pc = mod12(midi)
  const base = isBlack(midi) ? [SHARP[pc], FLAT[pc]] : [SHARP[pc]]
  const list = typed && pitchClass(typed) === pc ? [typed, ...base] : base
  const out: string[] = []
  for (const n of list) {
    const text = pitchText(placeAtMidi(n, midi), naming)
    if (!out.includes(text)) out.push(text)
  }
  return out
}

/** 표 머리글용 12음 이름 (C, C#/D♭ …) */
export function pcLabel(pc: number): string {
  const s = SHARP[pc]
  if (!s.acc) return s.letter
  const f = FLAT[pc]
  return `${s.letter}#/${f.letter}♭`
}
