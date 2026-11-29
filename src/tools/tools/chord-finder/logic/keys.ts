import { transpose } from '@tonaljs/note'
import { fifths, fromTonal, LETTER_PC, LETTERS, mod12, pitchClass, tonalName, type PitchName } from '../../../../music/pitch'

export type Mode = 'major' | 'minor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'aeolian' | 'locrian'

export const MODES: readonly Mode[] = ['major', 'minor', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian']

export const MODE_INTERVALS: Record<Mode, readonly string[]> = {
  major: ['1P', '2M', '3M', '4P', '5P', '6M', '7M'],
  minor: ['1P', '2M', '3m', '4P', '5P', '6m', '7M'],
  dorian: ['1P', '2M', '3m', '4P', '5P', '6M', '7m'],
  phrygian: ['1P', '2m', '3m', '4P', '5P', '6m', '7m'],
  lydian: ['1P', '2M', '3M', '4A', '5P', '6M', '7M'],
  mixolydian: ['1P', '2M', '3M', '4P', '5P', '6M', '7m'],
  aeolian: ['1P', '2M', '3m', '4P', '5P', '6m', '7m'],
  locrian: ['1P', '2m', '3m', '4P', '5d', '6m', '7m'],
}

const SEMI: Record<string, number> = { '1P': 0, '2m': 1, '2M': 2, '3m': 3, '3M': 4, '4P': 5, '4A': 6, '5d': 6, '5P': 7, '6m': 8, '6M': 9, '7m': 10, '7M': 11 }

const PARENT_OFFSET: Record<Mode, string> = {
  major: '1P',
  minor: '3m',
  aeolian: '3m',
  dorian: '7m',
  phrygian: '6m',
  lydian: '5P',
  mixolydian: '4P',
  locrian: '2m',
}

export interface Key {
  tonic: PitchName
  mode: Mode
}

export function scaleSemis(mode: Mode): number[] {
  return MODE_INTERVALS[mode].map((iv) => SEMI[iv])
}

export function scalePcs(key: Key): Set<number> {
  const t = pitchClass(key.tonic)
  return new Set(scaleSemis(key.mode).map((s) => mod12(t + s)))
}

export function scaleNames(key: Key): PitchName[] {
  return MODE_INTERVALS[key.mode].map((iv) => fromTonal(transpose(tonalName(key.tonic), iv)) ?? key.tonic)
}

export function parentMajor(key: Key): PitchName {
  return fromTonal(transpose(tonalName(key.tonic), PARENT_OFFSET[key.mode])) ?? key.tonic
}

export function signatureFifths(key: Key): number {
  return fifths(parentMajor(key))
}

export function tonicSpelling(pc: number, mode: Mode): PitchName {
  const options: PitchName[] = []
  for (const letter of LETTERS) {
    for (const acc of [0, 1, -1]) if (mod12(LETTER_PC[letter] + acc) === mod12(pc)) options.push({ letter, acc })
  }
  const natural = options.find((o) => o.acc === 0)
  if (natural) return natural
  return options
    .map((o) => ({ o, f: signatureFifths({ tonic: o, mode }) }))
    .sort((a, b) => Math.abs(a.f) - Math.abs(b.f) || b.f - a.f)[0].o
}

export type TriadQuality = 'maj' | 'min' | 'dim' | 'aug'

export function diatonicTriad(mode: Mode, degree: number): TriadQuality {
  const s = scaleSemis(mode)
  const third = mod12(s[(degree + 2) % 7] - s[degree])
  const fifth = mod12(s[(degree + 4) % 7] - s[degree])
  if (third === 4) return fifth === 8 ? 'aug' : 'maj'
  return fifth === 6 ? 'dim' : 'min'
}

export function secondaryTargets(key: Key): number[] {
  const out: number[] = []
  for (let d = 1; d < 7; d++) {
    const q = key.mode === 'minor' && d === 2 ? 'maj' : diatonicTriad(key.mode, d)
    if (q === 'maj' || q === 'min') out.push(d)
  }
  return out
}

export const MAJOR_SEMIS: readonly number[] = [0, 2, 4, 5, 7, 9, 11]

export const BORROW_ORDER: readonly Mode[] = ['aeolian', 'major', 'dorian', 'mixolydian', 'minor', 'phrygian', 'lydian', 'locrian']

export const COMMON_BORROW: ReadonlySet<Mode> = new Set<Mode>(['aeolian', 'major', 'dorian', 'mixolydian', 'minor'])
