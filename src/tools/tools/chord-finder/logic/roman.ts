import { LETTERS, mod12, nameText, pitchClass, type PitchName } from '../../../../music/pitch'
import { thirdQuality } from './chordTypes'
import type { Candidate } from './detect'
import { diatonicTriad, MAJOR_SEMIS, scaleNames, type Key } from './keys'
import { DEFAULT_STYLE, suffix, type NameStyle } from './naming'
import type { Notation } from './rank'

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

function accText(diff: number): string {
  if (diff === 0) return ''
  return diff > 0 ? '♯'.repeat(diff) : '♭'.repeat(-diff)
}

function degreeOf(root: PitchName, key: Key, reference: 'mode' | 'major'): { degree: number; prefix: string } {
  const degree = (LETTERS.indexOf(root.letter) - LETTERS.indexOf(key.tonic.letter) + 7) % 7
  const refPc =
    reference === 'mode' ? pitchClass(scaleNames(key)[degree]) : mod12(pitchClass(key.tonic) + MAJOR_SEMIS[degree])
  let diff = mod12(pitchClass(root) - refPc)
  if (diff > 6) diff -= 12
  return { degree, prefix: accText(diff) }
}

const CLASSICAL: Record<string, { upper: boolean; mark: string; seventh?: boolean; maj7?: boolean; extra?: string }> = {
  maj: { upper: true, mark: '' },
  min: { upper: false, mark: '' },
  dim: { upper: false, mark: '°' },
  aug: { upper: true, mark: '+' },
  '7': { upper: true, mark: '', seventh: true },
  M7: { upper: true, mark: '', seventh: true, maj7: true },
  m7: { upper: false, mark: '', seventh: true },
  mM7: { upper: false, mark: '', seventh: true, maj7: true },
  dim7: { upper: false, mark: '°', seventh: true },
  m7b5: { upper: false, mark: 'ø', seventh: true },
  aug7: { upper: true, mark: '+', seventh: true },
  augM7: { upper: true, mark: '+', seventh: true, maj7: true },
  '7b5': { upper: true, mark: '', seventh: true, extra: '(♭5)' },
}

const TRIAD_FIG = ['', '6', '6/4']
const SEVENTH_FIG = ['7', '6/5', '4/3', '4/2']

function classicalChord(c: Candidate, numeral: string, prefix: string): string {
  const id = c.type!.id
  const def = CLASSICAL[id]
  if (def) {
    const n = def.upper ? numeral : numeral.toLowerCase()
    const fig = def.seventh ? SEVENTH_FIG[Math.min(c.inversion, 3)] : TRIAD_FIG[Math.min(c.inversion, 2)]
    return `${prefix}${n}${def.mark}${def.maj7 ? 'M' : ''}${fig}${def.extra ?? ''}`
  }
  const minor = thirdQuality(c.type!) === 'min'
  let suf = suffix(id, DEFAULT_STYLE)
  if (minor && suf.startsWith('m')) suf = suf.slice(1)
  if (suf.startsWith('6')) suf = `add${suf}`
  const n = minor ? numeral.toLowerCase() : numeral
  const inv = c.bass.pc !== c.rootPc ? `/${nameText(c.bass.name)}` : ''
  return `${prefix}${n}${suf}${inv}`
}

function jazzChord(c: Candidate, numeral: string, prefix: string, style: NameStyle): string {
  const inv = c.bass.pc !== c.rootPc ? `/${bassDegree(c)}` : ''
  return `${prefix}${numeral}${suffix(c.type!.id, style)}${inv}`
}

function bassDegree(c: Candidate): string {
  const r = c.bass.role
  if (r === 'third') return '3'
  if (r === 'fifth') return '5'
  if (r === 'seventh') return '7'
  return c.bass.deg
}

function targetNumeral(key: Key, degree: number, notation: Notation): string {
  const name = scaleNames(key)[degree]
  if (notation === 'jazz') {
    const { prefix } = degreeOf(name, key, 'major')
    return `${prefix}${NUMERALS[degree]}`
  }
  const q = key.mode === 'minor' && degree === 2 ? 'maj' : diatonicTriad(key.mode, degree)
  return q === 'maj' || q === 'aug' ? NUMERALS[degree] : NUMERALS[degree].toLowerCase()
}

export function romanNumeral(c: Candidate, key: Key, notation: Notation, style: NameStyle): string {
  const f = c.func
  if (f.kind === 'aug6') return `${f.which}+6`
  if (f.kind === 'cad64') return 'V6/4'
  if (f.kind === 'secondary') {
    const fnNumeral = f.fn === 'V' ? 'V' : 'VII'
    const head =
      notation === 'classical'
        ? classicalChord(c, fnNumeral, '')
        : jazzChord({ ...c, bass: { ...c.bass, pc: c.rootPc } }, fnNumeral, '', style)
    const inv = notation === 'jazz' && c.bass.pc !== c.rootPc ? `/${bassDegree(c)}` : ''
    return `${head}/${targetNumeral(key, f.target, notation)}${inv}`
  }
  const { degree, prefix } = degreeOf(c.root, key, notation === 'classical' ? 'mode' : 'major')
  const numeral = NUMERALS[degree]
  return notation === 'classical' ? classicalChord(c, numeral, prefix) : jazzChord(c, numeral, prefix, style)
}

/**
 * 스케일 도수 위에 쌓은 화음의 로마숫자 (스케일·모드 찾기의 다이아토닉 코드용).
 * 클래식: 그 스케일 자체가 기준이므로 ♭/♯ 없이 도수와 화음 종류만. 재즈: 장음계 기준 ♭/♯을 붙인다.
 */
export function degreeRoman(c: Candidate, degree: number, tonic: PitchName, notation: Notation, style: NameStyle): string {
  const numeral = NUMERALS[degree]
  if (notation === 'classical') return classicalChord(c, numeral, '')
  const { prefix } = degreeOf(c.root, { tonic, mode: 'major' }, 'major')
  return jazzChord(c, numeral, prefix, style)
}

export function plainNumeral(degree: number): string {
  return NUMERALS[degree]
}
