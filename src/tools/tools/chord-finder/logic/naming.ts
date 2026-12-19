import { LETTERS, nameText, type SpelledPitch } from '../../../../music/pitch'
import type { Candidate } from './detect'

export interface NameStyle {
  maj7: 'M7' | 'maj7' | '△7'
  minor: 'm' | '-' | 'mi'
  halfDim: 'm7(♭5)' | 'ø'
  dim: 'dim' | '°'
  aug: 'aug' | '+'
  classical?: boolean
}

export const DEFAULT_STYLE: NameStyle = { maj7: 'M7', minor: 'm', halfDim: 'm7(♭5)', dim: 'dim', aug: 'aug' }

export const STYLE_OPTIONS = {
  maj7: ['M7', 'maj7', '△7'],
  minor: ['m', '-', 'mi'],
  halfDim: ['m7(♭5)', 'ø'],
  dim: ['dim', '°'],
  aug: ['aug', '+'],
} as const satisfies { [K in keyof NameStyle]: readonly NameStyle[K][] }

/** 장3화음, maj9 등에 붙는 메이저 표기 (메이저 7 설정을 따른다) */
export function majWord(style: NameStyle): string {
  return style.maj7 === 'M7' ? 'M' : style.maj7 === 'maj7' ? 'maj' : '△'
}

export function suffix(typeId: string, style: NameStyle): string {
  const m = style.minor
  const M = majWord(style)
  switch (typeId) {
    case 'maj':
      return ''
    case 'min':
      return m
    case 'dim':
      return style.dim
    case 'aug':
      return style.aug
    case 'sus2':
    case 'sus4':
    case '5':
    case '6':
    case '6/9':
    case '7':
    case '7sus4':
    case 'add9':
    case '9':
    case '11':
    case '13':
      return typeId
    case 'm6':
      return `${m}6`
    case 'M7':
      return style.maj7
    case 'm7':
      return `${m}7`
    case 'mM7':
      return `${m}${style.maj7}`
    case 'dim7':
      return `${style.dim}7`
    case 'm7b5':
      if (style.classical) return 'ø7'
      return style.halfDim === 'ø' ? 'ø' : `${m}7(♭5)`
    case 'aug7':
      return `${style.aug}7`
    case 'augM7':
      return `${style.aug}${style.maj7}`
    case '7b5':
      return '7(♭5)'
    case 'madd9':
      return `${m}add9`
    case 'M9':
      return `${M}9`
    case 'm9':
      return `${m}9`
    case 'm11':
      return `${m}11`
    case 'M13':
      return `${M}13`
    case 'm13':
      return `${m}13`
    default:
      return typeId
  }
}

const AUG6_NAME = { It: 'It+6', Fr: 'Fr+6', Ger: 'Ger+6' } as const

export function chordName(c: Candidate, style: NameStyle): string {
  if (c.func.kind === 'aug6') return AUG6_NAME[c.func.which]
  const base = `${nameText(c.root)}${suffix(c.type!.id, style)}${c.omitted.map((d) => `(no${d})`).join('')}`
  return c.bass.pc === c.rootPc ? base : `${base}/${nameText(c.bass.name)}`
}

export type IntervalQuality = 'P' | 'M' | 'm' | 'A' | 'd' | 'AA' | 'dd'

export interface IntervalInfo {
  quality: IntervalQuality
  number: number
}

const PERFECT = new Set([1, 4, 5])
const BASE_SEMIS: Record<number, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 }

export function intervalInfo(low: SpelledPitch, high: SpelledPitch): IntervalInfo {
  const steps = LETTERS.indexOf(high.letter) + 7 * high.octave - (LETTERS.indexOf(low.letter) + 7 * low.octave)
  const semis =
    12 * (high.octave - low.octave) +
    ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[high.letter] + high.acc) -
    ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[low.letter] + low.acc)
  const simple = (((steps % 7) + 7) % 7) + 1
  const diff = semis - 12 * Math.floor(steps / 7) - BASE_SEMIS[simple]
  let quality: IntervalQuality
  if (PERFECT.has(simple)) quality = diff === 0 ? 'P' : diff === 1 ? 'A' : diff === -1 ? 'd' : diff > 1 ? 'AA' : 'dd'
  else quality = diff === 0 ? 'M' : diff === -1 ? 'm' : diff === 1 ? 'A' : diff === -2 ? 'd' : diff > 1 ? 'AA' : 'dd'
  return { quality, number: steps + 1 }
}
