export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'
export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
export const LETTER_PC: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export interface SpelledPitch {
  letter: Letter
  acc: number
  octave: number
}

export type PitchName = Omit<SpelledPitch, 'octave'>

export type OctaveNaming = 'scientific' | 'yamaha'

export const MIDDLE_C = 60
export const PIANO_LOW = 21
export const PIANO_HIGH = 108

export const mod12 = (n: number) => ((n % 12) + 12) % 12

export function pitchClass(p: PitchName): number {
  return mod12(LETTER_PC[p.letter] + p.acc)
}

export function midiOf(p: SpelledPitch): number {
  return 12 * (p.octave + 1) + LETTER_PC[p.letter] + p.acc
}

export function placeAtMidi(name: PitchName, midi: number): SpelledPitch {
  const octave = Math.floor((midi - LETTER_PC[name.letter] - name.acc) / 12) - 1
  return { ...name, octave }
}

export function displayOctave(octave: number, naming: OctaveNaming): number {
  return naming === 'yamaha' ? octave - 1 : octave
}

export function inputOctave(octave: number, naming: OctaveNaming): number {
  return naming === 'yamaha' ? octave + 1 : octave
}

const ACC_TEXT: Record<number, string> = { [-2]: '♭♭', [-1]: '♭', 0: '', 1: '#', 2: '##' }

export function nameText(p: PitchName): string {
  return `${p.letter}${ACC_TEXT[p.acc] ?? ''}`
}

export function pitchText(p: SpelledPitch, naming: OctaveNaming): string {
  return `${nameText(p)}${displayOctave(p.octave, naming)}`
}

export function tonalName(p: PitchName): string {
  return p.letter + (p.acc > 0 ? '#'.repeat(p.acc) : 'b'.repeat(-p.acc))
}

export function fromTonal(name: string): PitchName | null {
  const m = /^([A-G])(#{1,2}|b{1,2})?$/.exec(name)
  if (!m) return null
  const acc = m[2] ? (m[2][0] === '#' ? m[2].length : -m[2].length) : 0
  return { letter: m[1] as Letter, acc }
}

const DEFAULT_NAMES: readonly PitchName[] = [
  { letter: 'C', acc: 0 },
  { letter: 'C', acc: 1 },
  { letter: 'D', acc: 0 },
  { letter: 'E', acc: -1 },
  { letter: 'E', acc: 0 },
  { letter: 'F', acc: 0 },
  { letter: 'F', acc: 1 },
  { letter: 'G', acc: 0 },
  { letter: 'A', acc: -1 },
  { letter: 'A', acc: 0 },
  { letter: 'B', acc: -1 },
  { letter: 'B', acc: 0 },
]

export function defaultName(pc: number): PitchName {
  return DEFAULT_NAMES[mod12(pc)]
}

export function sameName(a: PitchName, b: PitchName): boolean {
  return a.letter === b.letter && a.acc === b.acc
}

export function fifths(p: PitchName): number {
  const base: Record<Letter, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 }
  return base[p.letter] + 7 * p.acc
}
